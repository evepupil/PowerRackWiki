// Ensures `apps/site/src/data/catalog-core.json`, `site-content.json`, and all 6 `i18n-<locale>.json`
// files exist before running Next.js dev, typecheck, lint, or build.
// Because `apps/site/src/data/` is gitignored, a fresh clone automatically runs a seed/SQLite export.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "apps", "site", "src", "data");
const requiredFiles = [
  "catalog-core.json",
  "site-content.json",
  "i18n-en.json",
  "i18n-de.json",
  "i18n-fr.json",
  "i18n-es.json",
  "i18n-ja.json",
  "i18n-zh.json",
];

const missing = requiredFiles.filter((file) => !existsSync(join(dataDir, file)));

if (missing.length > 0) {
  const dbPath = join(root, "workspace-data", "powerrack.sqlite");
  const command = existsSync(dbPath) ? "pnpm --silent wiki export" : "pnpm --silent wiki export --seed";
  console.log(`Missing site data file(s) (${missing.join(", ")}); running \`${command}\`...`);
  const result = spawnSync(command, {
    cwd: root,
    stdio: "inherit",
    shell: true,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
