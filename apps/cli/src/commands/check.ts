import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  BrandsSourcesConfigSchema,
  CompatibilityOverrideSchema,
  CuratedVsConfigSchema,
  GlossaryConfigSchema,
  GuidesConfigSchema,
  InboxCatalogSubmissionSchema,
  LOCALES,
  RetailersConfigSchema,
  SiteConfigSchema,
  auditAllLocales,
  type CompatibilityOverride,
  type InboxCatalogSubmission,
  type Locale,
  type MessageDictionary,
} from "@powerrack/catalog";
import { createSampleCatalogSeed } from "@powerrack/storage";
import {
  CONTENT_DIR,
  DEFAULT_INBOX_DIR,
  I18N_DIR,
  SEED_FILE_PATH,
  getBooleanFlag,
  getStringFlag,
  type ParsedCliArgs,
} from "../paths.js";

export interface CheckSubmissionResult {
  readonly label: string;
  readonly submission: InboxCatalogSubmission;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

/**
 * 校验单份入库交稿包的跨实体外键一致性（品牌 -> 系列 -> 架型 -> 变体 / 配件 / 覆写）。
 */
export function validateSubmissionReferentialIntegrity(submission: InboxCatalogSubmission): string[] {
  const errors: string[] = [];
  const brandSlugs = new Set(submission.brands.map((brand) => brand.slug));
  const seriesById = new Map(submission.rack_series.map((series) => [series.id, series]));
  const modelSlugs = new Set(submission.rack_models.map((model) => model.slug));
  const attachmentSlugs = new Set(submission.attachments.map((attachment) => attachment.slug));

  for (const series of submission.rack_series) {
    if (!brandSlugs.has(series.brand_slug)) {
      errors.push(`rack_series "${series.id}" references unknown brand_slug "${series.brand_slug}"`);
    }
    if (
      series.predecessor_series_id !== undefined &&
      series.predecessor_series_id !== null &&
      !seriesById.has(series.predecessor_series_id)
    ) {
      errors.push(
        `rack_series "${series.id}" references unknown predecessor_series_id "${series.predecessor_series_id}"`,
      );
    }
  }

  for (const model of submission.rack_models) {
    if (!brandSlugs.has(model.brand_slug)) {
      errors.push(`rack_model "${model.slug}" references unknown brand_slug "${model.brand_slug}"`);
    }
    const series = seriesById.get(model.series_id);
    if (series === undefined) {
      errors.push(`rack_model "${model.slug}" references unknown series_id "${model.series_id}"`);
    } else if (series.brand_slug !== model.brand_slug) {
      errors.push(
        `rack_model "${model.slug}" brand_slug "${model.brand_slug}" mismatches series "${series.id}" brand_slug "${series.brand_slug}"`,
      );
    }
  }

  for (const variant of submission.rack_variants) {
    if (!modelSlugs.has(variant.model_slug)) {
      errors.push(`rack_variant "${variant.id}" references unknown model_slug "${variant.model_slug}"`);
    }
  }

  for (const attachment of submission.attachments) {
    if (!brandSlugs.has(attachment.brand_slug)) {
      errors.push(`attachment "${attachment.slug}" references unknown brand_slug "${attachment.brand_slug}"`);
    }
  }

  for (const override of submission.compatibility_overrides) {
    if (!seriesById.has(override.rack_series_id)) {
      errors.push(
        `compatibility_override "${override.id}" references unknown rack_series_id "${override.rack_series_id}"`,
      );
    }
    if (override.rack_model_slug !== null && !modelSlugs.has(override.rack_model_slug)) {
      errors.push(
        `compatibility_override "${override.id}" references unknown rack_model_slug "${override.rack_model_slug}"`,
      );
    }
    if (!attachmentSlugs.has(override.attachment_slug)) {
      errors.push(
        `compatibility_override "${override.id}" references unknown attachment_slug "${override.attachment_slug}"`,
      );
    }
  }

  return errors;
}

export async function validateContentConfigs(contentDir = CONTENT_DIR): Promise<{
  readonly errors: readonly string[];
  readonly summary: string;
}> {
  const errors: string[] = [];

  const readJson = async (filename: string): Promise<unknown> => {
    const raw = await readFile(resolve(contentDir, filename), "utf8");
    return JSON.parse(raw) as unknown;
  };

  try {
    SiteConfigSchema.parse(await readJson("site.json"));
  } catch (error) {
    errors.push(`content/site.json: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    BrandsSourcesConfigSchema.parse(await readJson("brands-sources.json"));
  } catch (error) {
    errors.push(`content/brands-sources.json: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    RetailersConfigSchema.parse(await readJson("retailers.json"));
  } catch (error) {
    errors.push(`content/retailers.json: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    CuratedVsConfigSchema.parse(await readJson("curated-vs.json"));
  } catch (error) {
    errors.push(`content/curated-vs.json: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    GuidesConfigSchema.parse(await readJson("guides.json"));
  } catch (error) {
    errors.push(`content/guides.json: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    GlossaryConfigSchema.parse(await readJson("glossary.json"));
  } catch (error) {
    errors.push(`content/glossary.json: ${error instanceof Error ? error.message : String(error)}`);
  }

  const dictionaries = {} as Record<Locale, MessageDictionary>;
  for (const locale of LOCALES) {
    try {
      const raw = await readFile(resolve(contentDir, "i18n", `${locale}.json`), "utf8");
      dictionaries[locale] = JSON.parse(raw) as MessageDictionary;
    } catch (error) {
      errors.push(`content/i18n/${locale}.json: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (Object.keys(dictionaries).length === LOCALES.length) {
    const reports = auditAllLocales(dictionaries);
    for (const report of reports) {
      if (!report.isComplete) {
        errors.push(
          `i18n/${report.locale}.json incomplete: missing=${String(report.missingKeys.length)}, empty=${String(report.emptyKeys.length)}, forbidden=${String(report.forbiddenTermHits.length)}`,
        );
      }
    }
  }

  return {
    errors,
    summary: `Validated site/brands-sources/retailers/curated-vs/guides/glossary and ${String(LOCALES.length)} i18n dictionaries.`,
  };
}

/**
 * 发现并加载待检交稿文件：支持显式 --input、--seed，或扫描 inbox/<brand>/submission.json（若无则回落至内置样板种子）。
 */
export async function loadCatalogSubmissions(options: {
  readonly inputPath?: string;
  readonly useSeed?: boolean;
  readonly inboxDir?: string;
}): Promise<CheckSubmissionResult[]> {
  if (options.useSeed === true) {
    const seed = createSampleCatalogSeed();
    return [
      {
        label: "built-in 4-brand sample seed",
        submission: seed,
        errors: validateSubmissionReferentialIntegrity(seed),
        warnings: [],
      },
    ];
  }

  const candidateFiles: { readonly filePath: string; readonly requireEvidence: boolean }[] = [];

  if (options.inputPath !== undefined) {
    const resolved = resolve(options.inputPath);
    const info = await stat(resolved);
    if (info.isFile()) {
      candidateFiles.push({ filePath: resolved, requireEvidence: false });
    } else if (info.isDirectory()) {
      const entries = await readdir(resolved, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith(".json") && entry.name !== "draft-catalog.json") {
          candidateFiles.push({ filePath: join(resolved, entry.name), requireEvidence: false });
        } else if (entry.isDirectory()) {
          const subFile = join(resolved, entry.name, "submission.json");
          if (existsSync(subFile)) {
            candidateFiles.push({ filePath: subFile, requireEvidence: true });
          }
        }
      }
    }
  } else {
    const inboxDir = options.inboxDir ?? DEFAULT_INBOX_DIR;
    if (existsSync(inboxDir)) {
      const entries = await readdir(inboxDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const subFile = join(inboxDir, entry.name, "submission.json");
          if (existsSync(subFile)) {
            candidateFiles.push({ filePath: subFile, requireEvidence: true });
          }
        }
      }
    }
    if (candidateFiles.length === 0) {
      if (existsSync(SEED_FILE_PATH)) {
        candidateFiles.push({ filePath: SEED_FILE_PATH, requireEvidence: false });
      } else {
        const seed = createSampleCatalogSeed();
        return [
          {
            label: "built-in 4-brand sample seed",
            submission: seed,
            errors: validateSubmissionReferentialIntegrity(seed),
            warnings: [],
          },
        ];
      }
    }
  }

  const results: CheckSubmissionResult[] = [];
  for (const candidate of candidateFiles) {
    const raw = await readFile(candidate.filePath, "utf8");
    const parsedJson = JSON.parse(raw) as unknown;
    const parsed = InboxCatalogSubmissionSchema.safeParse(parsedJson);
    const errors: string[] = [];
    const warnings: string[] = [];

    if (candidate.requireEvidence) {
      const evidenceDir = join(dirname(candidate.filePath), "evidence");
      if (!existsSync(evidenceDir)) {
        errors.push(`Missing required evidence/ directory alongside ${candidate.filePath}`);
      } else {
        const evidenceEntries = await readdir(evidenceDir);
        if (evidenceEntries.length === 0) {
          errors.push(`evidence/ directory is empty for ${candidate.filePath}`);
        }
      }
    }

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${issue.path.join(".")}: ${issue.message}`);
      }
      results.push({
        label: candidate.filePath,
        submission: {
          brands: [],
          rack_series: [],
          rack_models: [],
          rack_variants: [],
          attachments: [],
          compatibility_overrides: [],
          sources: [],
        },
        errors,
        warnings,
      });
    } else {
      errors.push(...validateSubmissionReferentialIntegrity(parsed.data));
      results.push({
        label: candidate.filePath,
        submission: parsed.data,
        errors,
        warnings,
      });
    }
  }

  return results;
}

export interface CrossBrandOverridesResult {
  readonly filePath: string;
  readonly overrides: readonly CompatibilityOverride[];
  readonly errors: readonly string[];
}

export async function loadCrossBrandOverrides(
  inboxDir: string,
  submissions: readonly InboxCatalogSubmission[],
): Promise<CrossBrandOverridesResult | null> {
  const filePath = join(inboxDir, "cross-brand-overrides", "overrides.json");
  if (!existsSync(filePath)) {
    return null;
  }

  const errors: string[] = [];
  const evidenceDir = join(dirname(filePath), "evidence");
  if (!existsSync(evidenceDir)) {
    errors.push(`Missing required evidence/ directory alongside ${filePath}`);
  } else {
    const entries = await readdir(evidenceDir);
    if (entries.length === 0) {
      errors.push(`evidence/ directory is empty for ${filePath}`);
    }
  }

  const raw = await readFile(filePath, "utf8");
  const parsedJson = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsedJson)) {
    errors.push(`${filePath}: expected a JSON array of CompatibilityOverride objects`);
    return { filePath, overrides: [], errors };
  }

  const overrides: CompatibilityOverride[] = [];
  for (let i = 0; i < parsedJson.length; i += 1) {
    const itemResult = CompatibilityOverrideSchema.safeParse(parsedJson[i]);
    if (!itemResult.success) {
      for (const issue of itemResult.error.issues) {
        errors.push(`[${String(i)}].${issue.path.join(".")}: ${issue.message}`);
      }
    } else {
      overrides.push(itemResult.data);
    }
  }

  const seriesIds = new Set(submissions.flatMap((s) => s.rack_series.map((item) => item.id)));
  const modelSlugs = new Set(submissions.flatMap((s) => s.rack_models.map((item) => item.slug)));
  const attachmentSlugs = new Set(submissions.flatMap((s) => s.attachments.map((item) => item.slug)));

  for (const override of overrides) {
    if (!seriesIds.has(override.rack_series_id)) {
      errors.push(
        `cross-brand override "${override.id}" references unknown rack_series_id "${override.rack_series_id}"`,
      );
    }
    if (override.rack_model_slug !== null && !modelSlugs.has(override.rack_model_slug)) {
      errors.push(
        `cross-brand override "${override.id}" references unknown rack_model_slug "${override.rack_model_slug}"`,
      );
    }
    if (!attachmentSlugs.has(override.attachment_slug)) {
      errors.push(
        `cross-brand override "${override.id}" references unknown attachment_slug "${override.attachment_slug}"`,
      );
    }
  }

  return { filePath, overrides, errors };
}

export async function runCheckCommand(args: ParsedCliArgs): Promise<void> {
  const inputPath = getStringFlag(args, "input");
  const useSeed = getBooleanFlag(args, "seed");
  const skipContent = getBooleanFlag(args, "skip-content");

  let hasError = false;

  if (!skipContent) {
    const contentCheck = await validateContentConfigs(CONTENT_DIR);
    if (contentCheck.errors.length > 0) {
      hasError = true;
      console.error("[check] content/ config errors:");
      for (const err of contentCheck.errors) {
        console.error(`  - ${err}`);
      }
    } else {
      console.log(`[check] OK: ${contentCheck.summary}`);
    }
  }

  const results = await loadCatalogSubmissions({
    ...(inputPath !== undefined ? { inputPath } : {}),
    useSeed,
  });

  for (const result of results) {
    const s = result.submission;
    if (result.errors.length > 0) {
      hasError = true;
      console.error(`[check] FAIL: ${result.label}`);
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
    } else {
      console.log(
        `[check] OK: ${result.label} (${String(s.brands.length)} brands, ${String(s.rack_series.length)} series, ${String(s.rack_models.length)} models, ${String(s.rack_variants.length)} variants, ${String(s.attachments.length)} attachments, ${String(s.compatibility_overrides.length)} overrides, ${String(s.sources.length)} sources)`,
      );
    }
  }

  if (inputPath === undefined && !useSeed) {
    const crossOverrides = await loadCrossBrandOverrides(
      DEFAULT_INBOX_DIR,
      results.map((item) => item.submission),
    );
    if (crossOverrides !== null) {
      if (crossOverrides.errors.length > 0) {
        hasError = true;
        console.error(`[check] FAIL: ${crossOverrides.filePath}`);
        for (const err of crossOverrides.errors) {
          console.error(`  - ${err}`);
        }
      } else {
        console.log(
          `[check] OK: ${crossOverrides.filePath} (${String(crossOverrides.overrides.length)} cross-brand overrides)`,
        );
      }
    }
  }

  if (hasError) {
    process.exitCode = 1;
  }
}

export { I18N_DIR };
