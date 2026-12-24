import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { getCatalogStatus, openCatalogDatabase } from "@powerrack/storage";
import { DEFAULT_DB_PATH, getStringFlag, type ParsedCliArgs } from "../paths.js";

export function runStatusCommand(args: ParsedCliArgs): void {
  const dbPath = resolve(getStringFlag(args, "db") ?? DEFAULT_DB_PATH);
  if (!existsSync(dbPath)) {
    console.error(`[status] Database does not exist yet: ${dbPath}. Run "pnpm wiki ingest" first.`);
    process.exitCode = 1;
    return;
  }

  const db = openCatalogDatabase(dbPath, { readonly: true, migrate: false });
  try {
    const status = getCatalogStatus(db);
    console.log(`PowerRackWiki SQLite Status (${dbPath})`);
    console.log(
      `Totals: brands=${String(status.totals.brands)}, series=${String(status.totals.rack_series)}, models=${String(status.totals.rack_models)}, variants=${String(status.totals.rack_variants)}, attachments=${String(status.totals.attachments)}, overrides=${String(status.totals.compatibility_overrides)}, sources=${String(status.totals.sources)}, images=${String(status.totals.images)} (models_with_images=${String(status.totals.models_with_images)}/${String(status.totals.rack_models)}, attachments_with_images=${String(status.totals.attachments_with_images)}/${String(status.totals.attachments)})`,
    );
    console.log("Per-brand breakdown:");
    for (const row of status.by_brand) {
      console.log(
        `  - ${row.slug} (${row.name}, ${row.country_code}, ${row.ingest_mode}): series=${String(row.series_count)}, models=${String(row.model_count)}, variants=${String(row.variant_count)}, attachments=${String(row.attachment_count)}, overrides=${String(row.override_count)}`,
      );
    }
  } finally {
    db.close();
  }
}
