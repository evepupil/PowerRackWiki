import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { SiteConfigSchema } from "@powerrack/catalog";
import { exportCatalogBundles, type ExportCatalogResult } from "./export-catalog.js";
import {
  exportBrandMarks,
  exportCatalogImages,
  type ExportBrandMarksResult,
  type ExportImagesResult,
} from "./export-images.js";
import {
  exportOpenDataAssets,
  isValidIndexNowKey,
  resolveIndexNowKey,
  type ExportOpenDataResult,
} from "./export-open-data.js";
import {
  evaluateIndexNowPlan,
  fetchSitemapEntries,
  readLocalSitemapEntries,
  submitIndexNowUrls,
  type IndexNowDiffPlan,
  type SitemapEntry,
  type SubmitIndexNowResult,
} from "./indexnow.js";
import { resolveDefaultSitemapPath, writeSitemapXml, type WriteSitemapResult } from "./sitemap.js";
import { verifyStaticExportDir, type VerifyStaticExportOptions, type VerifyStaticExportReport } from "./verify-out.js";

export const DEFAULT_WORKERS_COMPATIBILITY_DATE = "2026-09-30";
export const DEFAULT_CUSTOM_DOMAIN = "powerrackwiki.com";

export interface WranglerCustomDomainRoute {
  readonly pattern: string;
  readonly custom_domain: true;
}

export interface WranglerStaticAssetsConfig {
  readonly $schema: string;
  readonly name: string;
  readonly compatibility_date: string;
  readonly assets: {
    readonly directory: string;
    readonly not_found_handling: "404-page";
    readonly html_handling: "auto-trailing-slash";
  };
  readonly routes: readonly WranglerCustomDomainRoute[];
  readonly workers_dev: boolean;
  readonly preview_urls: boolean;
}

export interface ExportAllStaticAssetsOptions {
  readonly projectRoot?: string;
  readonly dbPath?: string;
  readonly seedPath?: string;
  readonly contentDir?: string;
  readonly outDataDir?: string;
  readonly outPublicDir?: string;
  readonly localImagesDir?: string;
  readonly useSeed?: boolean;
  readonly allowSeedFallback?: boolean;
  readonly strictI18n?: boolean;
  readonly enforceImageCoverage?: boolean;
  readonly previewMode?: boolean;
  readonly indexNowKey?: string;
  readonly generatedAt?: string;
}

export interface ExportAllStaticAssetsResult {
  readonly catalog: ExportCatalogResult;
  readonly images: ExportImagesResult;
  readonly brandMarks: ExportBrandMarksResult;
  readonly openData: ExportOpenDataResult;
  readonly sitemap: WriteSitemapResult;
}

export interface DeployPipelineOptions {
  readonly projectRoot?: string;
  readonly dbPath?: string;
  readonly seedPath?: string;
  readonly contentDir?: string;
  readonly outDataDir?: string;
  readonly outPublicDir?: string;
  readonly outSiteDir?: string;
  readonly wranglerConfigPath?: string;
  readonly useSeed?: boolean;
  readonly dryRun?: boolean;
  readonly skipExport?: boolean;
  readonly skipBuild?: boolean;
  readonly preview?: boolean;
  readonly indexNowKey?: string;
  readonly indexNowNewOnly?: boolean;
  readonly allowBulkIndexNow?: boolean;
  readonly verifyOptions?: VerifyStaticExportOptions;
  readonly runBuild?: (projectRoot: string) => Promise<void> | void;
  readonly runWranglerDeploy?: (args: {
    readonly projectRoot: string;
    readonly configPath: string;
    readonly preview: boolean;
  }) => Promise<void> | void;
  readonly fetchImpl?: typeof fetch;
  readonly log?: (line: string) => void;
}

export interface DeployPipelineResult {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly deployed: boolean;
  readonly exportResult?: ExportAllStaticAssetsResult;
  readonly verifyReport: VerifyStaticExportReport;
  readonly indexNowPlan?: IndexNowDiffPlan;
  readonly indexNowResult?: SubmitIndexNowResult;
}

export function buildWranglerStaticAssetsConfig(options: {
  readonly workerName: string;
  readonly assetsDirectory?: string;
  readonly compatibilityDate?: string;
  readonly customDomains?: readonly string[];
}): WranglerStaticAssetsConfig {
  const domains = options.customDomains ?? [DEFAULT_CUSTOM_DOMAIN];
  return {
    $schema: "node_modules/wrangler/config-schema.json",
    name: options.workerName,
    compatibility_date: options.compatibilityDate ?? DEFAULT_WORKERS_COMPATIBILITY_DATE,
    assets: {
      directory: options.assetsDirectory ?? "./apps/site/out",
      not_found_handling: "404-page",
      html_handling: "auto-trailing-slash",
    },
    routes: domains.map((pattern) => ({
      pattern,
      custom_domain: true,
    })),
    workers_dev: true,
    preview_urls: true,
  };
}

/**
 * 一键执行 L4 全套静态导出：
 * 1. Sharp 按 SHA-256 压缩 WebP 产品主图/缩略图（`apps/site/public/catalog-images/`）与品牌标志（`apps/site/public/brand-marks/`）
 * 2. `catalog-core.json`（含 `image_meta`、`logo_mark`、`icon_mark` 与覆盖率门禁）+ 6 份 `i18n-<locale>.json` + `site-content.json`（`apps/site/src/data/`）
 * 3. GEO 与开放数据资产（`llms.txt`, `llms-full.txt`, `md/**`, `data/**`, `robots.txt`, `_headers`）
 * 4. 按 6 语种分片的 `sitemap.xml`（`<sitemapindex>`）与 `sitemap-{locale}.xml`（含 `xhtml:link` 与 `x-default`）
 */
export async function exportAllStaticAssets(
  options: ExportAllStaticAssetsOptions = {},
): Promise<ExportAllStaticAssetsResult> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const outDataDir = resolve(options.outDataDir ?? join(projectRoot, "apps", "site", "src", "data"));
  const outPublicDir = resolve(options.outPublicDir ?? join(projectRoot, "apps", "site", "public"));
  const skipDb = options.useSeed === true;

  const [images, brandMarks] = await Promise.all([
    exportCatalogImages({
      projectRoot,
      ...(options.dbPath !== undefined ? { dbPath: options.dbPath } : {}),
      ...(options.localImagesDir !== undefined ? { localImagesDir: options.localImagesDir } : {}),
      outImagesDir: join(outPublicDir, "catalog-images"),
      skipDb,
    }),
    exportBrandMarks({
      projectRoot,
      ...(options.dbPath !== undefined ? { dbPath: options.dbPath } : {}),
      outBrandMarksDir: join(outPublicDir, "brand-marks"),
      skipDb,
    }),
  ]);

  const catalog = await exportCatalogBundles({
    projectRoot,
    ...(options.dbPath !== undefined ? { dbPath: options.dbPath } : {}),
    ...(options.seedPath !== undefined ? { seedPath: options.seedPath } : {}),
    ...(options.contentDir !== undefined ? { contentDir: options.contentDir } : {}),
    outDataDir,
    ...(options.useSeed !== undefined ? { useSeed: options.useSeed } : {}),
    ...(options.allowSeedFallback !== undefined ? { allowSeedFallback: options.allowSeedFallback } : {}),
    ...(options.strictI18n !== undefined ? { strictI18n: options.strictI18n } : {}),
    ...(options.generatedAt !== undefined ? { generatedAt: options.generatedAt } : {}),
    imageMetaBySha256: images.metaBySha256,
    brandMarksByBrand: brandMarks.marksByBrand,
    ...(options.enforceImageCoverage !== undefined ? { enforceImageCoverage: options.enforceImageCoverage } : {}),
  });

  const openData = await exportOpenDataAssets({
    bundle: catalog.bundle,
    siteContent: catalog.siteContent,
    outPublicDir,
    ...(options.previewMode !== undefined ? { previewMode: options.previewMode } : {}),
    ...(options.indexNowKey !== undefined ? { indexNowKey: options.indexNowKey } : {}),
  });

  const sitemap = await writeSitemapXml({
    bundle: catalog.bundle,
    siteContent: catalog.siteContent,
    outFilePath: resolveDefaultSitemapPath(outPublicDir),
  });

  return { catalog, images, brandMarks, openData, sitemap };
}

function defaultRunNextBuild(projectRoot: string, outSiteDir: string): void {
  const buildResult = spawnSync("pnpm --filter @powerrack/site run build", {
    cwd: projectRoot,
    stdio: "inherit",
    shell: true,
    env: { ...process.env, WIKI_RELEASE: "1" },
  });
  if (buildResult.status !== 0) {
    throw new Error(`Next.js static build failed with exit code ${String(buildResult.status ?? 1)}`);
  }

  const fixSegmentsScript = join(projectRoot, "scripts", "fix-export-segments.mjs");
  if (existsSync(fixSegmentsScript)) {
    const fixResult = spawnSync(process.execPath, [fixSegmentsScript, outSiteDir], {
      cwd: projectRoot,
      stdio: "inherit",
    });
    if (fixResult.status !== 0) {
      throw new Error(`fix-export-segments failed with exit code ${String(fixResult.status ?? 1)}`);
    }
  }
}

function defaultRunWranglerDeploy(args: {
  readonly projectRoot: string;
  readonly configPath: string;
  readonly preview: boolean;
}): void {
  const command = args.preview
    ? `pnpm --filter @powerrack/cli exec wrangler versions upload --config "${args.configPath}" --preview-alias preview`
    : `pnpm --filter @powerrack/cli exec wrangler deploy --config "${args.configPath}"`;

  const result = spawnSync(command, {
    cwd: args.projectRoot,
    stdio: "inherit",
    shell: true,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
  });
  if (result.status !== 0) {
    throw new Error(`wrangler deploy failed with exit code ${String(result.status ?? 1)}`);
  }
}

/**
 * 编排发布主链：`export -> next build -> verify-out -> wrangler deploy (+ IndexNow)`，完整支持 `--dry-run`。
 */
export async function runDeployPipeline(options: DeployPipelineOptions = {}): Promise<DeployPipelineResult> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const outSiteDir = resolve(options.outSiteDir ?? join(projectRoot, "apps", "site", "out"));
  const wranglerConfigPath = resolve(options.wranglerConfigPath ?? join(projectRoot, "wrangler.jsonc"));
  const dryRun = options.dryRun === true;
  const preview = options.preview === true;
  const log =
    options.log ??
    ((line: string) => {
      console.log(line);
    });

  let exportResult: ExportAllStaticAssetsResult | undefined;
  let siteUrl = options.verifyOptions?.siteUrl;

  if (options.skipExport !== true) {
    log("[1/4] Exporting catalog bundles, images, open datasets, and 6-language sitemap...");
    exportResult = await exportAllStaticAssets({
      projectRoot,
      ...(options.dbPath !== undefined ? { dbPath: options.dbPath } : {}),
      ...(options.seedPath !== undefined ? { seedPath: options.seedPath } : {}),
      ...(options.contentDir !== undefined ? { contentDir: options.contentDir } : {}),
      ...(options.outDataDir !== undefined ? { outDataDir: options.outDataDir } : {}),
      ...(options.outPublicDir !== undefined ? { outPublicDir: options.outPublicDir } : {}),
      ...(options.useSeed !== undefined ? { useSeed: options.useSeed } : {}),
      previewMode: preview,
      ...(options.indexNowKey !== undefined ? { indexNowKey: options.indexNowKey } : {}),
    });
    siteUrl = siteUrl ?? exportResult.catalog.siteContent.site.siteUrl;
    log(
      `      Exported ${String(exportResult.catalog.bundle.rack_models.length)} models, ${String(exportResult.catalog.bundle.attachments.length)} attachments, ${String(exportResult.images.exportedCount)} new WebP images, ${String(exportResult.brandMarks.exportedCount)} brand marks, ${String(exportResult.sitemap.urls.length)} sitemap URLs across ${String(exportResult.sitemap.writtenFiles.length)} sitemap files.`,
    );
  } else {
    log("[1/4] Skipping export step (--skip-export).");
    if (siteUrl === undefined) {
      const contentDir = resolve(options.contentDir ?? join(projectRoot, "content"));
      const siteJsonPath = join(contentDir, "site.json");
      if (existsSync(siteJsonPath)) {
        const parsedSite = SiteConfigSchema.parse(JSON.parse(await readFile(siteJsonPath, "utf8")) as unknown);
        siteUrl = parsedSite.siteUrl;
      }
    }
  }

  if (options.skipBuild !== true) {
    log("[2/4] Building Next.js static export...");
    if (options.runBuild !== undefined) {
      await options.runBuild(projectRoot);
    } else {
      defaultRunNextBuild(projectRoot, outSiteDir);
    }
  } else {
    log("[2/4] Skipping Next.js build step (--skip-build).");
  }

  log(`[3/4] Running release gate verification on ${outSiteDir}...`);
  const verifyReport = await verifyStaticExportDir(outSiteDir, {
    ...(exportResult !== undefined
      ? {
          catalogCorePath: join(exportResult.catalog.outDataDir, "catalog-core.json"),
          checkImageCoverage: !exportResult.catalog.usedSeedFallback,
        }
      : {}),
    ...options.verifyOptions,
    ...(siteUrl !== undefined ? { siteUrl } : {}),
  });

  const maxMib = (verifyReport.maxFileBytesObserved / (1024 * 1024)).toFixed(2);
  log(
    `      Verify: ok=${String(verifyReport.ok)}, files=${String(verifyReport.totalFiles)}, html=${String(verifyReport.htmlFilesCount)}, hreflangPages=${String(verifyReport.checkedHreflangPages)}, toolPages=${String(verifyReport.checkedToolPages)}, links=${String(verifyReport.checkedInternalLinks)}, broken=${String(verifyReport.brokenLinks.length)}, orphans=${String(verifyReport.orphanPagesCount)}, maxDepth=${String(verifyReport.maxCrawlDepthObserved)}, nonCanonicalSlash=${String(verifyReport.nonCanonicalTrailingSlashCount)}, dupTitles=${String(verifyReport.duplicateTitlesCount)}, dupDescs=${String(verifyReport.duplicateDescriptionsCount)}, rackSimAvg=${verifyReport.templateSimilaritySummary.racks.averageJaccard.toFixed(3)}, attSimAvg=${verifyReport.templateSimilaritySummary.attachments.averageJaccard.toFixed(3)}, maxFile=${maxMib} MiB`,
  );

  for (const warning of verifyReport.warnings) {
    log(`      [WARN:${warning.code}] ${warning.filePath}: ${warning.message}`);
  }

  if (!verifyReport.ok) {
    for (const err of verifyReport.errors) {
      log(`      [ERROR:${err.code}] ${err.filePath}: ${err.message}`);
    }
    return {
      ok: false,
      dryRun,
      deployed: false,
      ...(exportResult !== undefined ? { exportResult } : {}),
      verifyReport,
    };
  }

  // Optional IndexNow incremental diff (fetch live sitemap before uploading)
  const validIndexNowKey =
    siteUrl !== undefined
      ? resolveIndexNowKey(siteUrl, options.indexNowKey)
      : isValidIndexNowKey(options.indexNowKey)
        ? options.indexNowKey.trim()
        : undefined;

  let currentSitemapEntries: readonly SitemapEntry[] | undefined = exportResult?.sitemap.entries;
  if (currentSitemapEntries === undefined) {
    const outSitemapPath = join(outSiteDir, "sitemap.xml");
    if (existsSync(outSitemapPath)) {
      currentSitemapEntries = await readLocalSitemapEntries(outSitemapPath);
    }
  }

  const indexNowContext =
    !preview &&
    validIndexNowKey !== undefined &&
    siteUrl !== undefined &&
    currentSitemapEntries !== undefined &&
    (!dryRun || options.indexNowKey !== undefined || options.fetchImpl !== undefined)
      ? {
          siteUrl,
          indexNowKey: validIndexNowKey,
          currentSitemapEntries,
        }
      : undefined;

  let liveSitemapEntries: SitemapEntry[] | null = null;
  if (indexNowContext !== undefined) {
    liveSitemapEntries = await fetchSitemapEntries(`${indexNowContext.siteUrl.replace(/\/+$/, "")}/sitemap.xml`, {
      ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
    });
  }

  let indexNowPlan: IndexNowDiffPlan | undefined;
  let indexNowResult: SubmitIndexNowResult | undefined;

  if (dryRun) {
    if (indexNowContext !== undefined) {
      indexNowPlan = evaluateIndexNowPlan(liveSitemapEntries ?? [], indexNowContext.currentSitemapEntries, {
        ...(options.indexNowNewOnly !== undefined ? { newOnly: options.indexNowNewOnly } : {}),
        ...(options.allowBulkIndexNow !== undefined ? { allowBulkUpdate: options.allowBulkIndexNow } : {}),
      });
      indexNowResult = await submitIndexNowUrls({
        siteUrl: indexNowContext.siteUrl,
        indexNowKey: indexNowContext.indexNowKey,
        urls: indexNowPlan.urlsToSubmit,
        dryRun: true,
        ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
      });
      log(`[4/4] [dry-run] IndexNow preview: ${indexNowPlan.blockedReason ?? indexNowResult.message}`);
    } else {
      log("[4/4] Dry-run verification passed. Skipping wrangler deploy (--dry-run).");
    }

    return {
      ok: true,
      dryRun: true,
      deployed: false,
      ...(exportResult !== undefined ? { exportResult } : {}),
      verifyReport,
      ...(indexNowPlan !== undefined ? { indexNowPlan } : {}),
      ...(indexNowResult !== undefined ? { indexNowResult } : {}),
    };
  }

  if (!existsSync(wranglerConfigPath)) {
    throw new Error(`Wrangler config not found: ${wranglerConfigPath}`);
  }

  log(`[4/4] Deploying static assets via Wrangler (${preview ? "preview" : "production"})...`);
  if (options.runWranglerDeploy !== undefined) {
    await options.runWranglerDeploy({ projectRoot, configPath: wranglerConfigPath, preview });
  } else {
    defaultRunWranglerDeploy({ projectRoot, configPath: wranglerConfigPath, preview });
  }

  if (indexNowContext !== undefined) {
    indexNowPlan = evaluateIndexNowPlan(liveSitemapEntries ?? [], indexNowContext.currentSitemapEntries, {
      ...(options.indexNowNewOnly !== undefined ? { newOnly: options.indexNowNewOnly } : {}),
      ...(options.allowBulkIndexNow !== undefined ? { allowBulkUpdate: options.allowBulkIndexNow } : {}),
    });

    if (indexNowPlan.blockedReason !== undefined) {
      log(`[IndexNow] ${indexNowPlan.blockedReason}`);
    } else {
      indexNowResult = await submitIndexNowUrls({
        siteUrl: indexNowContext.siteUrl,
        indexNowKey: indexNowContext.indexNowKey,
        urls: indexNowPlan.urlsToSubmit,
        dryRun: false,
        ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
      });
      log(`[IndexNow] ${indexNowResult.message}`);
    }
  }

  return {
    ok: true,
    dryRun: false,
    deployed: true,
    ...(exportResult !== undefined ? { exportResult } : {}),
    verifyReport,
    ...(indexNowPlan !== undefined ? { indexNowPlan } : {}),
    ...(indexNowResult !== undefined ? { indexNowResult } : {}),
  };
}
