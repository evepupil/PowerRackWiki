import { resolve } from "node:path";
import { runDeployPipeline } from "@powerrack/build";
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
 * `pnpm wiki deploy [--dry-run] [--skip-build] [--skip-export] [--seed] [--db <path>] [--preview]`
 * 编排 export -> next build -> verify-out 门禁 -> wrangler deploy（支持 --dry-run 演练与 IndexNow 增量推送）。
 */
export async function runDeployCommand(args: ParsedCliArgs): Promise<void> {
  const dryRun = getBooleanFlag(args, "dry-run");
  const skipBuild = getBooleanFlag(args, "skip-build");
  const skipExport = getBooleanFlag(args, "skip-export");
  const useSeed = getBooleanFlag(args, "seed");
  const preview = getBooleanFlag(args, "preview");
  const indexNowNewOnly = getBooleanFlag(args, "indexnow-new-only");
  const allowBulkIndexNow = getBooleanFlag(args, "allow-bulk-indexnow");
  const dbFlag = getStringFlag(args, "db");
  const outSiteFlag = getStringFlag(args, "out");
  const indexNowKey = process.env["INDEXNOW_KEY"]?.trim();

  const result = await runDeployPipeline({
    projectRoot: WORKSPACE_ROOT,
    dbPath: dbFlag !== undefined ? resolve(dbFlag) : DEFAULT_DB_PATH,
    seedPath: SEED_FILE_PATH,
    contentDir: CONTENT_DIR,
    ...(outSiteFlag !== undefined ? { outSiteDir: resolve(outSiteFlag) } : {}),
    useSeed,
    dryRun,
    skipBuild,
    skipExport,
    preview,
    indexNowNewOnly,
    allowBulkIndexNow,
    ...(indexNowKey !== undefined && indexNowKey !== "" ? { indexNowKey } : {}),
  });

  if (!result.ok) {
    console.error(`[deploy] Blocked by verify-out gate (${String(result.verifyReport.errors.length)} error(s)).`);
    process.exitCode = 1;
    return;
  }

  console.log(
    result.dryRun
      ? "[deploy] OK (dry-run): verification gate passed without uploading."
      : "[deploy] OK: static site deployed to Cloudflare Workers.",
  );
}
