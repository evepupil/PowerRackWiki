import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { SiteConfigSchema } from "@powerrack/catalog";
import { findStaleSources, openCatalogDatabase } from "@powerrack/storage";
import { CONTENT_DIR, DEFAULT_DB_PATH, getStringFlag, type ParsedCliArgs } from "../paths.js";

export async function runSourceAgeCommand(args: ParsedCliArgs): Promise<void> {
  const dbPath = resolve(getStringFlag(args, "db") ?? DEFAULT_DB_PATH);
  if (!existsSync(dbPath)) {
    console.error(`[source-age] Database does not exist yet: ${dbPath}. Run "pnpm wiki ingest" first.`);
    process.exitCode = 1;
    return;
  }

  const rawSite = await readFile(resolve(CONTENT_DIR, "site.json"), "utf8");
  const siteConfig = SiteConfigSchema.parse(JSON.parse(rawSite));
  const daysFlag = getStringFlag(args, "days");
  const maxAgeDays = daysFlag !== undefined ? Number(daysFlag) : siteConfig.stalePriceThresholdDays;

  if (!Number.isFinite(maxAgeDays) || maxAgeDays < 0) {
    console.error(`[source-age] Invalid --days value: ${String(daysFlag)}`);
    process.exitCode = 1;
    return;
  }

  const db = openCatalogDatabase(dbPath, { readonly: true, migrate: false });
  try {
    const stale = findStaleSources(db, { maxAgeDays });
    if (stale.length === 0) {
      console.log(`[source-age] OK: 0 records older than ${String(maxAgeDays)} days.`);
      return;
    }
    console.log(`[source-age] Found ${String(stale.length)} record(s) older than ${String(maxAgeDays)} days:`);
    for (const entry of stale.slice(0, 50)) {
      console.log(
        `  - ${entry.entity_type}/${entry.entity_id}.${entry.field_name}: checked ${entry.checked_at} (${String(entry.age_days)}d) ${entry.source_url}`,
      );
    }
  } finally {
    db.close();
  }
}
