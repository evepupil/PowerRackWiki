import { resolve } from "node:path";

export const WORKSPACE_ROOT = resolve(import.meta.dirname, "../../..");
export const CONTENT_DIR = resolve(WORKSPACE_ROOT, "content");
export const I18N_DIR = resolve(CONTENT_DIR, "i18n");
export const WORKSPACE_DATA_DIR = resolve(WORKSPACE_ROOT, "workspace-data");
export const DEFAULT_DB_PATH = resolve(WORKSPACE_DATA_DIR, "powerrack.sqlite");
export const DEFAULT_BACKUP_DIR = resolve(WORKSPACE_DATA_DIR, "backups");
export const DEFAULT_INBOX_DIR = resolve(WORKSPACE_DATA_DIR, "inbox");
export const SEED_FILE_PATH = resolve(CONTENT_DIR, "seed", "sample-catalog.json");

export interface ParsedCliArgs {
  readonly flags: ReadonlyMap<string, string | boolean>;
  readonly positionals: readonly string[];
}

export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  const flags = new Map<string, string | boolean>();
  const positionals: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === undefined) {
      continue;
    }
    if (token.startsWith("--")) {
      const stripped = token.slice(2);
      const eqIndex = stripped.indexOf("=");
      if (eqIndex !== -1) {
        const key = stripped.slice(0, eqIndex);
        const value = stripped.slice(eqIndex + 1);
        flags.set(key, value);
      } else {
        const next = argv[index + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags.set(stripped, next);
          index += 1;
        } else {
          flags.set(stripped, true);
        }
      }
    } else {
      positionals.push(token);
    }
  }

  return { flags, positionals };
}

export function getStringFlag(args: ParsedCliArgs, key: string): string | undefined {
  const value = args.flags.get(key);
  return typeof value === "string" ? value : undefined;
}

export function getBooleanFlag(args: ParsedCliArgs, key: string): boolean {
  return args.flags.get(key) === true;
}
