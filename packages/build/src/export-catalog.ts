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
  formatBrandProductName,
  hashSourceMessage,
  type Brand,
  type BrandMarkMeta,
  type CatalogCoreBundle,
  type CuratedVsEntry,
  type GlossaryEntry,
  type GuideEntry,
  type I18nBundle,
  type InboxCatalogSubmission,
  type Locale,
  type MessageDictionary,
  type ProductImageMeta,
  type RetailerEntry,
  type SiteConfig,
} from "@powerrack/catalog";
import { createSampleCatalogSeed, openCatalogDatabase, readFullCatalog } from "@powerrack/storage";
import type { BrandMarkPair, ExportedProductImageMeta } from "./export-images.js";

export const MIN_CURRENT_RACK_IMAGE_COVERAGE = 0.9;
export const MIN_CURRENT_ATTACHMENT_IMAGE_COVERAGE = 0.85;

export interface SiteContentBundle {
  readonly schema_version: 1;
  readonly generated_at: string;
  readonly site: SiteConfig;
  readonly retailers: readonly RetailerEntry[];
  readonly curated_vs: readonly CuratedVsEntry[];
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
}

export interface LocalizedContentBundle {
  readonly schema_version: 1;
  readonly locale: Exclude<Locale, "en">;
  readonly generated_at: string;
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
  readonly brand_summaries: Readonly<Record<string, string>>;
}

export interface ImageCoverageReport {
  readonly ok: boolean;
  readonly currentRacksTotal: number;
  readonly currentRacksWithImage: number;
  readonly currentRackCoverage: number;
  readonly currentAttachmentsTotal: number;
  readonly currentAttachmentsWithImage: number;
  readonly currentAttachmentCoverage: number;
  readonly missingShopifyRackSlugs: Readonly<Record<string, readonly string[]>>;
  readonly missingShopifyAttachmentSlugs: Readonly<Record<string, readonly string[]>>;
  readonly brandsMissingMarks: readonly string[];
  readonly errors: readonly string[];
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
  readonly imageMetaBySha256?: ReadonlyMap<string, ExportedProductImageMeta>;
  readonly brandMarksByBrand?: ReadonlyMap<string, BrandMarkPair>;
  readonly enforceImageCoverage?: boolean;
  readonly affiliateEnv?: Readonly<Record<string, string | undefined>>;
}

export interface ExportCatalogResult {
  readonly bundle: CatalogCoreBundle;
  readonly siteContent: SiteContentBundle;
  readonly localizedContent: Readonly<Partial<Record<Exclude<Locale, "en">, LocalizedContentBundle>>>;
  readonly i18nBundles: Readonly<Record<Locale, I18nBundle>>;
  readonly usedSeedFallback: boolean;
  readonly sourceLabel: string;
  readonly outDataDir: string;
  readonly writtenFiles: readonly string[];
  readonly imageCoverage: ImageCoverageReport;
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

function applyAffiliateTagEnvOverrides(
  retailers: readonly RetailerEntry[],
  env: Readonly<Record<string, string | undefined>>,
): RetailerEntry[] {
  const jsonOverrides = new Map<string, string>();
  const rawJson = env["POWERRACK_AFFILIATE_TAGS_JSON"]?.trim();
  if (rawJson !== undefined && rawJson.length > 0) {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        for (const [id, tag] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof tag === "string" && tag.trim().length > 0) {
            jsonOverrides.set(id.trim(), tag.trim());
          }
        }
      }
    } catch {
      // Malformed env JSON falls back gracefully to clean links
    }
  }

  return retailers.map((retailer) => {
    const envKey = `AFFILIATE_TAG_${retailer.id.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
    const directEnvTag = env[envKey]?.trim();
    const resolvedTag =
      directEnvTag !== undefined && directEnvTag.length > 0
        ? directEnvTag
        : (jsonOverrides.get(retailer.id) ?? retailer.affiliate_tag);
    if (resolvedTag === retailer.affiliate_tag) {
      return retailer;
    }
    return {
      ...retailer,
      affiliate_tag: resolvedTag,
    };
  });
}

function parseLocalizedBrandSummaries(raw: unknown): Record<string, string> {
  const summaries: Record<string, string> = {};
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "object" && item !== null) {
        const rec = item as Record<string, unknown>;
        const slug = typeof rec["slug"] === "string" ? rec["slug"].trim() : "";
        const summary = typeof rec["summary"] === "string" ? rec["summary"].trim() : "";
        if (slug.length > 0 && summary.length > 0) {
          summaries[slug] = summary;
        }
      }
    }
    return summaries;
  }
  if (typeof raw === "object" && raw !== null) {
    for (const [slug, val] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof val === "string" && val.trim().length > 0) {
        summaries[slug] = val.trim();
      } else if (typeof val === "object" && val !== null) {
        const nested = (val as Record<string, unknown>)["summary"];
        if (typeof nested === "string" && nested.trim().length > 0) {
          summaries[slug] = nested.trim();
        }
      }
    }
  }
  return summaries;
}

/**
 * 读取可选的 `content/locales/<locale>/{guides,glossary,brands}.json`（de/fr/es/ja/zh）。
 * 若某语种文件存在则读取并校验，缺失条目或文件不存在时优雅回退至英文基线不崩。
 */
export async function loadLocalizedContentBundles(
  contentDir: string,
  baseSiteContent: SiteContentBundle,
  generatedAt: string,
): Promise<Record<Exclude<Locale, "en">, LocalizedContentBundle>> {
  const nonEnLocales = LOCALES.filter((l): l is Exclude<Locale, "en"> => l !== "en");
  const result = {} as Record<Exclude<Locale, "en">, LocalizedContentBundle>;

  for (const locale of nonEnLocales) {
    const localeDir = join(contentDir, "locales", locale);
    const guidesPath = join(localeDir, "guides.json");
    const glossaryPath = join(localeDir, "glossary.json");
    const brandsPath = join(localeDir, "brands.json");

    let guides: readonly GuideEntry[] = baseSiteContent.guides;
    if (existsSync(guidesPath)) {
      const parsedGuides = GuidesConfigSchema.parse(await readJsonFile(guidesPath));
      const bySlug = new Map(parsedGuides.map((g) => [g.slug, g]));
      guides = baseSiteContent.guides.map((baseGuide) => bySlug.get(baseGuide.slug) ?? baseGuide);
    }

    let glossary: readonly GlossaryEntry[] = baseSiteContent.glossary;
    if (existsSync(glossaryPath)) {
      const parsedGlossary = GlossaryConfigSchema.parse(await readJsonFile(glossaryPath));
      const byTermId = new Map(parsedGlossary.map((g) => [g.term_id, g]));
      glossary = baseSiteContent.glossary.map((baseTerm) => byTermId.get(baseTerm.term_id) ?? baseTerm);
    }

    let brandSummaries: Record<string, string> = {};
    if (existsSync(brandsPath)) {
      brandSummaries = parseLocalizedBrandSummaries(await readJsonFile(brandsPath));
    }

    result[locale] = {
      schema_version: 1,
      locale,
      generated_at: generatedAt,
      guides,
      glossary,
      brand_summaries: brandSummaries,
    };
  }

  return result;
}

/**
 * 读取并校验 `content/{site,retailers,curated-vs,guides,glossary}.json`，汇总生成可供静态前端零 fs 导入的 `site-content.json`。
 */
export async function loadAndValidateSiteContent(
  contentDir: string,
  generatedAt: string,
  affiliateEnv: Readonly<Record<string, string | undefined>> = process.env,
): Promise<SiteContentBundle> {
  const [rawSite, rawRetailers, rawCuratedVs, rawGuides, rawGlossary] = await Promise.all([
    readJsonFile(join(contentDir, "site.json")),
    readJsonFile(join(contentDir, "retailers.json")),
    readJsonFile(join(contentDir, "curated-vs.json")),
    readJsonFile(join(contentDir, "guides.json")),
    readJsonFile(join(contentDir, "glossary.json")),
  ]);

  const parsedRetailers = RetailersConfigSchema.parse(rawRetailers);

  return {
    schema_version: 1,
    generated_at: generatedAt,
    site: SiteConfigSchema.parse(rawSite),
    retailers: applyAffiliateTagEnvOverrides(parsedRetailers, affiliateEnv),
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

function hasExportedRealWebpImage(meta: ProductImageMeta | null | undefined): boolean {
  return meta?.src.toLowerCase().endsWith(".webp") === true;
}

function hasExportedBrandMark(mark: BrandMarkMeta | null | undefined): boolean {
  return mark?.src.startsWith("/brand-marks/") === true && mark.src.toLowerCase().endsWith(".webp");
}

function isShopifyBrand(brand: Brand): boolean {
  return brand.ingest_mode === "shopify_json" || brand.ingest_mode === "shopify_plus_page";
}

/**
 * 核验真实图片与品牌标志覆盖率硬门禁：
 * 1. 在售深蹲架实拍/官方 WebP 图片覆盖率 ≥ 90%
 * 2. 在售配件 WebP 图片覆盖率 ≥ 85%
 * 3. 所有 Shopify 品牌（shopify_json / shopify_plus_page）在售深蹲架与配件必须 100% 有图
 * 4. 所有品牌至少具备导出后的 `icon_mark` 或 `logo_mark`（`/brand-marks/*.webp`）
 */
export function evaluateImageCoverageGate(bundle: CatalogCoreBundle): ImageCoverageReport {
  const errors: string[] = [];

  const currentRacks = bundle.rack_models.filter((m) => m.availability === "current");
  const currentRacksWithImage = currentRacks.filter((m) => hasExportedRealWebpImage(m.image_meta)).length;
  const currentRackCoverage = currentRacks.length === 0 ? 1 : currentRacksWithImage / currentRacks.length;

  const currentAttachments = bundle.attachments.filter((a) => a.availability === "current");
  const currentAttachmentsWithImage = currentAttachments.filter((a) => hasExportedRealWebpImage(a.image_meta)).length;
  const currentAttachmentCoverage =
    currentAttachments.length === 0 ? 1 : currentAttachmentsWithImage / currentAttachments.length;

  if (currentRackCoverage < MIN_CURRENT_RACK_IMAGE_COVERAGE) {
    errors.push(
      `Current rack real-image coverage is ${(currentRackCoverage * 100).toFixed(1)}% (${String(currentRacksWithImage)}/${String(currentRacks.length)}), below required ${(MIN_CURRENT_RACK_IMAGE_COVERAGE * 100).toFixed(0)}% threshold`,
    );
  }

  if (currentAttachmentCoverage < MIN_CURRENT_ATTACHMENT_IMAGE_COVERAGE) {
    errors.push(
      `Current attachment real-image coverage is ${(currentAttachmentCoverage * 100).toFixed(1)}% (${String(currentAttachmentsWithImage)}/${String(currentAttachments.length)}), below required ${(MIN_CURRENT_ATTACHMENT_IMAGE_COVERAGE * 100).toFixed(0)}% threshold`,
    );
  }

  const missingShopifyRackSlugs: Record<string, string[]> = {};
  const missingShopifyAttachmentSlugs: Record<string, string[]> = {};
  const brandsMissingMarks: string[] = [];

  for (const brand of bundle.brands) {
    if (!hasExportedBrandMark(brand.logo_mark) && !hasExportedBrandMark(brand.icon_mark)) {
      brandsMissingMarks.push(brand.slug);
    }

    if (isShopifyBrand(brand)) {
      const missingRacks = currentRacks
        .filter((m) => m.brand_slug === brand.slug && !hasExportedRealWebpImage(m.image_meta))
        .map((m) => m.slug);
      if (missingRacks.length > 0) {
        missingShopifyRackSlugs[brand.slug] = missingRacks;
        errors.push(
          `Shopify brand "${brand.slug}" (${brand.ingest_mode}) requires 100% current rack images; missing (${String(missingRacks.length)}): ${missingRacks.join(", ")}`,
        );
      }

      const missingAttachments = currentAttachments
        .filter((a) => a.brand_slug === brand.slug && !hasExportedRealWebpImage(a.image_meta))
        .map((a) => a.slug);
      if (missingAttachments.length > 0) {
        missingShopifyAttachmentSlugs[brand.slug] = missingAttachments;
        errors.push(
          `Shopify brand "${brand.slug}" (${brand.ingest_mode}) requires 100% current attachment images; missing (${String(missingAttachments.length)}): ${missingAttachments.join(", ")}`,
        );
      }
    }
  }

  if (brandsMissingMarks.length > 0) {
    errors.push(
      `Brand(s) missing exported brand mark (logo_mark or icon_mark in /brand-marks/): ${brandsMissingMarks.join(", ")}`,
    );
  }

  return {
    ok: errors.length === 0,
    currentRacksTotal: currentRacks.length,
    currentRacksWithImage,
    currentRackCoverage,
    currentAttachmentsTotal: currentAttachments.length,
    currentAttachmentsWithImage,
    currentAttachmentCoverage,
    missingShopifyRackSlugs,
    missingShopifyAttachmentSlugs,
    brandsMissingMarks,
    errors,
  };
}

export function assertImageCoverageGate(bundle: CatalogCoreBundle): ImageCoverageReport {
  const report = evaluateImageCoverageGate(bundle);
  if (!report.ok) {
    throw new Error(`Real-image coverage gate failed:\n  - ${report.errors.join("\n  - ")}`);
  }
  return report;
}

/**
 * 从本机 SQLite 主库（或 `--seed` 样板种子）导出：
 * 1. 语言无关物理主包 `apps/site/src/data/catalog-core.json`（含同类百分位、跨代差异、真实图片元数据与品牌标志）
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

  const brandNameBySlug = new Map(submission.brands.map((b) => [b.slug, b.name]));

  const enrichedBrands = submission.brands.map((brand) => {
    const marks = options.brandMarksByBrand?.get(brand.slug);
    const logoMark = marks?.logo ?? brand.logo_mark ?? null;
    const iconMark = marks?.icon ?? brand.icon_mark ?? null;
    return {
      ...brand,
      logo_mark: logoMark,
      icon_mark: iconMark,
    };
  });

  const enrichedModels = submission.rack_models.map((model) => {
    const exportedMeta =
      model.image_sha256 !== null && model.image_sha256 !== undefined
        ? options.imageMetaBySha256?.get(model.image_sha256)
        : undefined;
    if (exportedMeta === undefined) {
      return model;
    }
    const brandName = brandNameBySlug.get(model.brand_slug) ?? model.brand_slug;
    const alt = model.image_alt ?? formatBrandProductName(brandName, model.name);
    return {
      ...model,
      image_public_path: model.image_public_path ?? exportedMeta.mainPublicPath,
      image_alt: alt,
      image_meta: {
        src: exportedMeta.mainPublicPath,
        thumb_src: exportedMeta.thumbPublicPath,
        width: exportedMeta.width,
        height: exportedMeta.height,
        alt,
        opaque: exportedMeta.opaque,
        background: exportedMeta.background,
      },
    };
  });

  const enrichedAttachments = submission.attachments.map((attachment) => {
    const exportedMeta =
      attachment.image_sha256 !== null && attachment.image_sha256 !== undefined
        ? options.imageMetaBySha256?.get(attachment.image_sha256)
        : undefined;
    if (exportedMeta === undefined) {
      return attachment;
    }
    const brandName = brandNameBySlug.get(attachment.brand_slug) ?? attachment.brand_slug;
    const alt = attachment.image_alt ?? formatBrandProductName(brandName, attachment.name);
    return {
      ...attachment,
      image_public_path: attachment.image_public_path ?? exportedMeta.mainPublicPath,
      image_alt: alt,
      image_meta: {
        src: exportedMeta.mainPublicPath,
        thumb_src: exportedMeta.thumbPublicPath,
        width: exportedMeta.width,
        height: exportedMeta.height,
        alt,
        opaque: exportedMeta.opaque,
        background: exportedMeta.background,
      },
    };
  });

  const modelPercentiles = computeAllModelPercentiles(enrichedModels, submission.rack_variants);
  const generationDiffs = computeAllGenerationDiffs(submission.rack_series);

  const bundle = CatalogCoreBundleSchema.parse({
    schema_version: 1,
    generated_at: generatedAt,
    brands: enrichedBrands,
    rack_series: submission.rack_series,
    rack_models: enrichedModels,
    rack_variants: submission.rack_variants,
    attachments: enrichedAttachments,
    compatibility_overrides: submission.compatibility_overrides,
    sources: submission.sources,
    derived: {
      model_percentiles: modelPercentiles,
      generation_diffs: generationDiffs,
    },
  });

  const shouldEnforceImageCoverage = options.enforceImageCoverage ?? (options.useSeed !== true && !usedSeedFallback);
  const imageCoverage = shouldEnforceImageCoverage
    ? assertImageCoverageGate(bundle)
    : evaluateImageCoverageGate(bundle);

  const [siteContent, i18nBundles] = await Promise.all([
    loadAndValidateSiteContent(contentDir, generatedAt, options.affiliateEnv ?? process.env),
    loadAndValidateI18nBundles(join(contentDir, "i18n"), { strict: options.strictI18n ?? true }),
  ]);

  const localizedContent = await loadLocalizedContentBundles(contentDir, siteContent, generatedAt);

  await mkdir(outDataDir, { recursive: true });
  const writtenFiles: string[] = [];

  const writeJson = async (filename: string, payload: unknown): Promise<void> => {
    const fullPath = join(outDataDir, filename);
    await writeFile(fullPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    writtenFiles.push(filename);
  };

  await writeJson("catalog-core.json", bundle);
  await writeJson("site-content.json", siteContent);
  await writeJson("retailers.json", siteContent.retailers);
  for (const locale of LOCALES) {
    await writeJson(`i18n-${locale}.json`, i18nBundles[locale]);
  }
  for (const [locale, contentBundle] of Object.entries(localizedContent)) {
    await writeJson(`content-${locale}.json`, contentBundle);
  }

  return {
    bundle,
    siteContent,
    localizedContent,
    i18nBundles,
    usedSeedFallback,
    sourceLabel,
    outDataDir,
    writtenFiles,
    imageCoverage,
  };
}
