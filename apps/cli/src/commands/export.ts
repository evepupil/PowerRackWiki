import { resolve } from "node:path";
import { exportAllStaticAssets } from "@powerrack/build";
import {
  CONTENT_DIR,
  DEFAULT_DB_PATH,
  SEED_FILE_PATH,
  WORKSPACE_ROOT,
  getBooleanFlag,
  getStringFlag,
  type ParsedCliArgs,
} from "../paths.js";

/**
 * `pnpm wiki export [--seed] [--db <path>] [--out-data <dir>] [--out-public <dir>] [--preview]`
 * 导出前端内存主包 `catalog-core.json`、6 份 `i18n-<locale>.json`、`site-content.json`、
 * Sharp 压缩 WebP 图片、GEO/开放数据包与按 6 语种分片的 `sitemap.xml` + `sitemap-{locale}.xml`。
 */
export async function runExportCommand(args: ParsedCliArgs): Promise<void> {
  const useSeed = getBooleanFlag(args, "seed");
  const previewMode = getBooleanFlag(args, "preview");
  const dbFlag = getStringFlag(args, "db");
  const outDataFlag = getStringFlag(args, "out-data");
  const outPublicFlag = getStringFlag(args, "out-public");
  const indexNowKey = process.env["INDEXNOW_KEY"]?.trim();

  const result = await exportAllStaticAssets({
    projectRoot: WORKSPACE_ROOT,
    dbPath: dbFlag !== undefined ? resolve(dbFlag) : DEFAULT_DB_PATH,
    seedPath: SEED_FILE_PATH,
    contentDir: CONTENT_DIR,
    ...(outDataFlag !== undefined ? { outDataDir: resolve(outDataFlag) } : {}),
    ...(outPublicFlag !== undefined ? { outPublicDir: resolve(outPublicFlag) } : {}),
    useSeed,
    previewMode,
    ...(indexNowKey !== undefined && indexNowKey !== "" ? { indexNowKey } : {}),
  });

  const { bundle, imageCoverage } = result.catalog;
  console.log(`[export] Source: ${result.catalog.sourceLabel}`);
  console.log(
    `[export] Data (${result.catalog.outDataDir}): ${String(result.catalog.writtenFiles.length)} file(s) — ${String(bundle.brands.length)} brands, ${String(bundle.rack_series.length)} series, ${String(bundle.rack_models.length)} models, ${String(bundle.rack_variants.length)} variants, ${String(bundle.attachments.length)} attachments, ${String(bundle.compatibility_overrides.length)} overrides`,
  );
  console.log(
    `[export] Images (${result.images.outImagesDir}): total=${String(result.images.totalImages)}, exported=${String(result.images.exportedCount)}, skipped=${String(result.images.skippedCount)} — coverage: racks ${String(imageCoverage.currentRacksWithImage)}/${String(imageCoverage.currentRacksTotal)} (${(imageCoverage.currentRackCoverage * 100).toFixed(1)}%), attachments ${String(imageCoverage.currentAttachmentsWithImage)}/${String(imageCoverage.currentAttachmentsTotal)} (${(imageCoverage.currentAttachmentCoverage * 100).toFixed(1)}%)`,
  );
  console.log(
    `[export] Brand Marks (${result.brandMarks.outBrandMarksDir}): total=${String(result.brandMarks.totalMarks)}, exported=${String(result.brandMarks.exportedCount)}, brandsCovered=${String(result.brandMarks.marksByBrand.size)}/${String(bundle.brands.length)}`,
  );
  console.log(
    `[export] Open Data & GEO (${result.openData.outPublicDir}): ${String(result.openData.writtenFiles.length)} file(s), sitemap=${String(result.sitemap.writtenFiles.length)} file(s) (${String(result.sitemap.urls.length)} localized URLs across ${String(result.sitemap.routeSpecs.length)} canonical routes)`,
  );
}
