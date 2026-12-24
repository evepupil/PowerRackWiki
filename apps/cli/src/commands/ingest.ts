import { resolve } from "node:path";
import { ingestCatalogSubmission, openCatalogDatabase } from "@powerrack/storage";
import { DEFAULT_DB_PATH, DEFAULT_INBOX_DIR, getBooleanFlag, getStringFlag, type ParsedCliArgs } from "../paths.js";
import { loadCatalogSubmissions, loadCrossBrandOverrides } from "./check.js";

export async function runIngestCommand(args: ParsedCliArgs): Promise<void> {
  const dbPath = resolve(getStringFlag(args, "db") ?? DEFAULT_DB_PATH);
  const inputPath = getStringFlag(args, "input");
  const useSeed = getBooleanFlag(args, "seed");

  const results = await loadCatalogSubmissions({
    ...(inputPath !== undefined ? { inputPath } : {}),
    useSeed,
  });

  const failed = results.filter((result) => result.errors.length > 0);
  if (failed.length > 0) {
    console.error("[ingest] Aborted: validation failed before opening database.");
    for (const item of failed) {
      console.error(`  ${item.label}:`);
      for (const err of item.errors) {
        console.error(`    - ${err}`);
      }
    }
    process.exitCode = 1;
    return;
  }

  const crossOverrides =
    inputPath === undefined && !useSeed
      ? await loadCrossBrandOverrides(
          DEFAULT_INBOX_DIR,
          results.map((item) => item.submission),
        )
      : null;

  if (crossOverrides !== null && crossOverrides.errors.length > 0) {
    console.error(`[ingest] Aborted: cross-brand override validation failed (${crossOverrides.filePath}):`);
    for (const err of crossOverrides.errors) {
      console.error(`    - ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  const db = openCatalogDatabase(dbPath);
  try {
    for (const item of results) {
      const summary = ingestCatalogSubmission(db, item.submission);
      console.log(
        `[ingest] OK -> ${dbPath} from ${item.label}: ${String(summary.brands)} brands, ${String(summary.rack_series)} series, ${String(summary.rack_models)} models, ${String(summary.rack_variants)} variants, ${String(summary.attachments)} attachments, ${String(summary.compatibility_overrides)} overrides, ${String(summary.sources)} sources`,
      );
    }
    if (crossOverrides !== null && crossOverrides.overrides.length > 0) {
      const summary = ingestCatalogSubmission(db, {
        brands: [],
        rack_series: [],
        rack_models: [],
        rack_variants: [],
        attachments: [],
        compatibility_overrides: [...crossOverrides.overrides],
        sources: [],
      });
      console.log(
        `[ingest] OK -> ${dbPath} from ${crossOverrides.filePath}: ${String(summary.compatibility_overrides)} cross-brand overrides`,
      );
    }
  } finally {
    db.close();
  }
}
