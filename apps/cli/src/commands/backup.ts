import { existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { backupCatalogDatabase, createTimestampedBackupPath, openCatalogDatabase } from "@powerrack/storage";
import { DEFAULT_BACKUP_DIR, DEFAULT_DB_PATH, getStringFlag, type ParsedCliArgs } from "../paths.js";

export async function runBackupCommand(args: ParsedCliArgs): Promise<void> {
  const dbPath = resolve(getStringFlag(args, "db") ?? DEFAULT_DB_PATH);
  if (!existsSync(dbPath)) {
    console.error(`[backup] Database does not exist yet: ${dbPath}. Run "pnpm wiki ingest" first.`);
    process.exitCode = 1;
    return;
  }

  const outFlag = getStringFlag(args, "out");
  const destPath = outFlag !== undefined ? resolve(outFlag) : createTimestampedBackupPath(DEFAULT_BACKUP_DIR);

  const db = openCatalogDatabase(dbPath, { readonly: true, migrate: false });
  try {
    const writtenPath = await backupCatalogDatabase(db, destPath, dbPath);
    const info = await stat(writtenPath);
    console.log(`[backup] OK: verified SQLite backup written to ${writtenPath} (${String(info.size)} bytes)`);
  } finally {
    db.close();
  }
}
