import { parseCliArgs } from "./paths.js";
import { runBackupCommand } from "./commands/backup.js";
import { runCheckCommand } from "./commands/check.js";
import { runDeployCommand } from "./commands/deploy.js";
import { runExportCommand } from "./commands/export.js";
import { runIngestCommand } from "./commands/ingest.js";
import { runShopifyFetchCommand } from "./commands/shopify-fetch.js";
import { runSourceAgeCommand } from "./commands/source-age.js";
import { runStatusCommand } from "./commands/status.js";
import { runTranslateCommand } from "./commands/translate.js";

function printHelp(): void {
  console.log(`PowerRackWiki CLI (pnpm wiki <command>)

Commands:
  shopify-fetch [--brand <slug>] [--max-pages <n>]  Politely fetch whitelisted Shopify /products.json drafts
  check [--input <path>] [--seed]                   Validate content configs and inbox/seed catalog submissions
  ingest [--input <path>] [--seed] [--db <path>]    Transactionally ingest validated catalog data into SQLite
  status [--db <path>]                              Print SQLite master catalog counts and brand breakdown
  source-age [--days <n>] [--db <path>]             List specs/prices older than freshness threshold
  backup [--db <path>] [--out <path>]               Create verified online SQLite backup
  translate [--dir <path>] [--strict]               Audit 6-language i18n dictionaries for gaps or forbidden terms
  export [--seed] [--db <path>]                     Export static bundles, WebP images, open data & 6-locale sitemap
  deploy [--dry-run] [--skip-build] [--preview]     Run export -> next build -> verify-out -> wrangler deploy
`);
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  if (command === undefined || command === "--help" || command === "-h" || command === "help") {
    printHelp();
    return;
  }

  const parsed = parseCliArgs(rest);

  switch (command) {
    case "shopify-fetch":
      await runShopifyFetchCommand(parsed);
      return;
    case "check":
      await runCheckCommand(parsed);
      return;
    case "ingest":
      await runIngestCommand(parsed);
      return;
    case "status":
      runStatusCommand(parsed);
      return;
    case "source-age":
      await runSourceAgeCommand(parsed);
      return;
    case "backup":
      await runBackupCommand(parsed);
      return;
    case "translate":
      await runTranslateCommand(parsed);
      return;
    case "export":
      await runExportCommand(parsed);
      return;
    case "deploy":
      await runDeployCommand(parsed);
      return;
    default:
      console.error(`Unknown command: ${command}`);
      printHelp();
      process.exitCode = 1;
  }
}

await main();
