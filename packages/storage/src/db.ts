import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import type DatabaseConstructor from "better-sqlite3";

export type SqliteDatabase = DatabaseConstructor.Database;

export const SCHEMA_VERSION = 2;
export const APPLICATION_ID = 1_347_900_247; // "PRWK"

const REQUIRED_TABLES = [
  "schema_metadata",
  "brands",
  "rack_series",
  "rack_models",
  "rack_variants",
  "attachments",
  "compatibility_overrides",
  "sources",
  "images",
  "brand_marks",
] as const;

export interface OpenDatabaseOptions {
  readonly readonly?: boolean;
  readonly migrate?: boolean;
}

/**
 * 开启 WAL 日志模式（非只读模式）与强制外键约束。
 */
export function applyDatabasePragmas(db: SqliteDatabase, options?: { readonly readonly?: boolean }): void {
  const readonlyMode = options?.readonly === true;
  if (!readonlyMode) {
    db.pragma("journal_mode = WAL");
  }
  db.pragma("foreign_keys = ON");
  if (readonlyMode) {
    db.pragma("query_only = ON");
  }

  const fkRow = db.prepare("PRAGMA foreign_keys").get() as { readonly foreign_keys: number } | undefined;
  if (fkRow?.foreign_keys !== 1) {
    throw new Error("Failed to enable SQLite foreign_keys enforcement");
  }
}

/**
 * 打开（并按需迁移）本机 SQLite 主库。
 */
export function openCatalogDatabase(dbPath: string, options?: OpenDatabaseOptions): SqliteDatabase {
  const readonlyMode = options?.readonly === true;
  const shouldMigrate = options?.migrate ?? !readonlyMode;

  if (dbPath !== ":memory:" && !readonlyMode) {
    mkdirSync(dirname(resolve(dbPath)), { recursive: true });
  }

  const db = new Database(dbPath, {
    readonly: readonlyMode,
    fileMustExist: readonlyMode,
  });

  try {
    applyDatabasePragmas(db, { readonly: readonlyMode });
    if (shouldMigrate && !readonlyMode) {
      migrateDatabase(db);
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

/**
 * 读取并执行 001_init_schema.sql 与 002_brand_marks.sql 建表迁移。
 */
export function migrateDatabase(db: SqliteDatabase): void {
  const currentVersionRow = db.prepare("PRAGMA user_version").get() as { readonly user_version: number } | undefined;
  const currentVersion = currentVersionRow?.user_version ?? 0;

  if (currentVersion > SCHEMA_VERSION) {
    throw new Error(
      `Database user_version (${String(currentVersion)}) is newer than supported version (${String(SCHEMA_VERSION)})`,
    );
  }

  const migration001Sql = readFileSync(new URL("./migrations/001_init_schema.sql", import.meta.url), "utf8");
  const migration002Sql = readFileSync(new URL("./migrations/002_brand_marks.sql", import.meta.url), "utf8");

  const runMigration = db.transaction(() => {
    db.exec(migration001Sql);
    db.exec(migration002Sql);
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO schema_metadata (singleton, schema_version, updated_at)
       VALUES (1, ?, ?)
       ON CONFLICT(singleton) DO UPDATE SET
         schema_version = excluded.schema_version,
         updated_at = excluded.updated_at`,
    ).run(SCHEMA_VERSION, nowIso);
    db.pragma(`application_id = ${String(APPLICATION_ID)}`);
    db.pragma(`user_version = ${String(SCHEMA_VERSION)}`);
  });

  runMigration();
  verifyDatabaseIntegrity(db);
}

/**
 * 核验数据库 application_id、必选表结构、integrity_check 与 foreign_key_check。
 */
export function verifyDatabaseIntegrity(db: SqliteDatabase): void {
  const appIdRow = db.prepare("PRAGMA application_id").get() as { readonly application_id: number } | undefined;
  if (appIdRow?.application_id !== APPLICATION_ID) {
    throw new Error("Database has an unexpected SQLite application_id");
  }

  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").all() as {
    readonly name: string;
  }[];
  const existingNames = new Set(tables.map((row) => row.name));
  for (const table of REQUIRED_TABLES) {
    if (!existingNames.has(table)) {
      throw new Error(`Database is missing required table: ${table}`);
    }
  }

  const integrityRows = db.prepare("PRAGMA integrity_check").all() as {
    readonly integrity_check: string;
  }[];
  if (integrityRows.length !== 1 || integrityRows[0]?.integrity_check !== "ok") {
    throw new Error("SQLite database failed integrity_check");
  }

  const fkViolations = db.prepare("PRAGMA foreign_key_check").all();
  if (fkViolations.length > 0) {
    throw new Error(`SQLite database contains ${String(fkViolations.length)} foreign key violation(s)`);
  }
}
