import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  CatalogCoreBundleSchema,
  CuratedVsConfigSchema,
  GlossaryConfigSchema,
  GuidesConfigSchema,
  I18nBundleSchema,
  InboxCatalogSubmissionSchema,
  LOCALES,
  RetailersConfigSchema,
  SiteConfigSchema,
  auditAllLocales,
  computeAllGenerationDiffs,
  computeAllModelPercentiles,
  hashSourceMessage,
  type CatalogCoreBundle,
  type CuratedVsEntry,
  type GlossaryEntry,
  type GuideEntry,
  type I18nBundle,
  type InboxCatalogSubmission,
  type Locale,
  type MessageDictionary,
  type RetailerEntry,
  type SiteConfig,
} from "@powerrack/catalog";
import { createSampleCatalogSeed, openCatalogDatabase, readFullCatalog } from "@powerrack/storage";

export interface SiteContentBundle {
  readonly schema_version: 1;
  readonly generated_at: string;
  readonly site: SiteConfig;
  readonly retailers: readonly RetailerEntry[];
  readonly curated_vs: readonly CuratedVsEntry[];
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
}

export interface ExportCatalogOptions {
  readonly projectRoot?: string;
  readonly dbPath?: string;
  readonly seedPath?: string;
  readonly contentDir?: string;
  readonly outDataDir?: string;
  readonly useSeed?: boolean;
  readonly allowSeedFallback?: boolean;
  readonly strictI18n?: boolean;
  readonly generatedAt?: string;
}

export interface ExportCatalogResult {
  readonly bundle: CatalogCoreBundle;
  readonly siteContent: SiteContentBundle;
  readonly i18nBundles: Readonly<Record<Locale, I18nBundle>>;
  readonly usedSeedFallback: boolean;
  readonly sourceLabel: string;
  readonly outDataDir: string;
  readonly writtenFiles: readonly string[];
}

async function readJsonFile(filePath: string): Promise<unknown> {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw) as unknown;
}

async function loadSeedSubmission(seedPath: string): Promise<{
  readonly submission: InboxCatalogSubmission;
  readonly label: string;
}> {
  if (existsSync(seedPath)) {
    const raw = await readJsonFile(seedPath);
    return {
      submission: InboxCatalogSubmissionSchema.parse(raw),
      label: seedPath,
    };
  }
  return {
    submission: createSampleCatalogSeed(),
    label: "built-in 4-brand sample seed",
  };
}

/**
 * 读取并校验 `content/{site,retailers,curated-vs,guides,glossary}.json`，汇总生成可供静态前端零 fs 导入的 `site-content.json`。
 */
export async function loadAndValidateSiteContent(contentDir: string, generatedAt: string): Promise<SiteContentBundle> {
  const [rawSite, rawRetailers, rawCuratedVs, rawGuides, rawGlossary] = await Promise.all([
    readJsonFile(join(contentDir, "site.json")),
    readJsonFile(join(contentDir, "retailers.json")),
    readJsonFile(join(contentDir, "curated-vs.json")),
    readJsonFile(join(contentDir, "guides.json")),
    readJsonFile(join(contentDir, "glossary.json")),
  ]);

  return {
    schema_version: 1,
    generated_at: generatedAt,
    site: SiteConfigSchema.parse(rawSite),
    retailers: RetailersConfigSchema.parse(rawRetailers),
    curated_vs: CuratedVsConfigSchema.parse(rawCuratedVs),
    guides: GuidesConfigSchema.parse(rawGuides),
    glossary: GlossaryConfigSchema.parse(rawGlossary),
  };
}

/**
 * 读取并审计 6 语词典（检查缺键、空值及禁用词 "App"），返回按语种拆分的 `I18nBundle` 映射。
 */
export async function loadAndValidateI18nBundles(
  i18nDir: string,
  options?: { readonly strict?: boolean },
): Promise<Record<Locale, I18nBundle>> {
  const strict = options?.strict ?? true;
  const dictionaries = {} as Record<Locale, MessageDictionary>;

  for (const locale of LOCALES) {
    const filePath = join(i18nDir, `${locale}.json`);
    const parsed = await readJsonFile(filePath);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error(`Invalid i18n dictionary format in ${filePath}: expected JSON object`);
    }
    const entries: MessageDictionary = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value !== "string") {
        throw new Error(`Invalid i18n message value for key "${key}" in ${filePath}: expected string`);
      }
      entries[key] = value;
    }
    dictionaries[locale] = entries;
  }

  const reports = auditAllLocales(dictionaries);
  const failures: string[] = [];
  for (const report of reports) {
    if (!report.isComplete) {
      const details: string[] = [];
      if (report.missingKeys.length > 0) {
        details.push(`missingKeys=[${report.missingKeys.join(", ")}]`);
      }
      if (report.emptyKeys.length > 0) {
        details.push(`emptyKeys=[${report.emptyKeys.join(", ")}]`);
      }
      if (report.forbiddenTermHits.length > 0) {
        details.push(`forbiddenTerms=[${report.forbiddenTermHits.map((hit) => `${hit.key}:${hit.term}`).join(", ")}]`);
      }
      failures.push(`${report.locale}: ${details.join("; ")}`);
    }
  }

  if (strict && failures.length > 0) {
    throw new Error(`i18n dictionary validation failed:\n  - ${failures.join("\n  - ")}`);
  }

  const baseMessages = dictionaries.en;
  const sourceHashes: Record<string, string> = {};
  for (const [key, value] of Object.entries(baseMessages)) {
    sourceHashes[key] = hashSourceMessage(value);
  }

  const bundles = {} as Record<Locale, I18nBundle>;
  for (const locale of LOCALES) {
    bundles[locale] = I18nBundleSchema.parse({
      locale,
      messages: dictionaries[locale],
      ...(locale !== "en" ? { source_hashes: sourceHashes } : {}),
    });
  }

  return bundles;
}

/**
 * 从本机 SQLite 主库（或 `--seed` 样板种子）导出：
 * 1. 语言无关物理主包 `apps/site/src/data/catalog-core.json`（含同类百分位与跨代差异）
 * 2. 6 份轻量多语文案包 `apps/site/src/data/i18n-<locale>.json`
 * 3. 汇总站点配置与专题内容 `apps/site/src/data/site-content.json`
 */
export async function exportCatalogBundles(options: ExportCatalogOptions = {}): Promise<ExportCatalogResult> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const dbPath = resolve(options.dbPath ?? join(projectRoot, "workspace-data", "powerrack.sqlite"));
  const seedPath = resolve(options.seedPath ?? join(projectRoot, "content", "seed", "sample-catalog.json"));
  const contentDir = resolve(options.contentDir ?? join(projectRoot, "content"));
  const outDataDir = resolve(options.outDataDir ?? join(projectRoot, "apps", "site", "src", "data"));
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const allowSeedFallback = options.allowSeedFallback ?? true;

  let submission: InboxCatalogSubmission;
  let usedSeedFallback = false;
  let sourceLabel: string;

  if (options.useSeed === true) {
    const seed = await loadSeedSubmission(seedPath);
    submission = seed.submission;
    usedSeedFallback = true;
    sourceLabel = seed.label;
  } else if (existsSync(dbPath)) {
    const db = openCatalogDatabase(dbPath, { readonly: true });
    try {
      submission = readFullCatalog(db);
    } finally {
      db.close();
    }
    sourceLabel = dbPath;
  } else if (allowSeedFallback) {
    const seed = await loadSeedSubmission(seedPath);
    submission = seed.submission;
    usedSeedFallback = true;
    sourceLabel = `${seed.label} (fallback: database not found)`;
  } else {
    throw new Error(`SQLite master database not found: ${dbPath}`);
  }

  const modelPercentiles = computeAllModelPercentiles(submission.rack_models, submission.rack_variants);
  const generationDiffs = computeAllGenerationDiffs(submission.rack_series);

  const bundle = CatalogCoreBundleSchema.parse({
    schema_version: 1,
    generated_at: generatedAt,
    brands: submission.brands,
    rack_series: submission.rack_series,
    rack_models: submission.rack_models,
    rack_variants: submission.rack_variants,
    attachments: submission.attachments,
    compatibility_overrides: submission.compatibility_overrides,
    sources: submission.sources,
    derived: {
      model_percentiles: modelPercentiles,
      generation_diffs: generationDiffs,
    },
  });

  const [siteContent, i18nBundles] = await Promise.all([
    loadAndValidateSiteContent(contentDir, generatedAt),
    loadAndValidateI18nBundles(join(contentDir, "i18n"), { strict: options.strictI18n ?? true }),
  ]);

  await mkdir(outDataDir, { recursive: true });
  const writtenFiles: string[] = [];

  const writeJson = async (filename: string, payload: unknown): Promise<void> => {
    const fullPath = join(outDataDir, filename);
    await writeFile(fullPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    writtenFiles.push(filename);
  };

  await writeJson("catalog-core.json", bundle);
  await writeJson("site-content.json", siteContent);
  for (const locale of LOCALES) {
    await writeJson(`i18n-${locale}.json`, i18nBundles[locale]);
  }

  return {
    bundle,
    siteContent,
    i18nBundles,
    usedSeedFallback,
    sourceLabel,
    outDataDir,
    writtenFiles,
  };
}
