import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { LOCALES, auditAllLocales, type Locale, type MessageDictionary } from "@powerrack/catalog";
import { I18N_DIR, getBooleanFlag, getStringFlag, type ParsedCliArgs } from "../paths.js";

export async function runTranslateCommand(args: ParsedCliArgs): Promise<void> {
  const i18nDir = resolve(getStringFlag(args, "dir") ?? I18N_DIR);
  const strict = getBooleanFlag(args, "strict");

  const dictionaries = {} as Record<Locale, MessageDictionary>;
  for (const locale of LOCALES) {
    const raw = await readFile(resolve(i18nDir, `${locale}.json`), "utf8");
    dictionaries[locale] = JSON.parse(raw) as MessageDictionary;
  }

  const reports = auditAllLocales(dictionaries);
  let incompleteCount = 0;

  for (const report of reports) {
    if (report.isComplete && report.extraKeys.length === 0) {
      console.log(`[translate] ${report.locale}: OK (${String(Object.keys(dictionaries[report.locale]).length)} keys)`);
    } else {
      if (!report.isComplete) {
        incompleteCount += 1;
      }
      console.log(
        `[translate] ${report.locale}: missing=${String(report.missingKeys.length)}, empty=${String(report.emptyKeys.length)}, extra=${String(report.extraKeys.length)}, stale=${String(report.staleSourceKeys.length)}, forbidden=${String(report.forbiddenTermHits.length)}`,
      );
      if (report.missingKeys.length > 0) {
        console.log(`    missing: ${report.missingKeys.join(", ")}`);
      }
      if (report.forbiddenTermHits.length > 0) {
        console.log(`    forbidden: ${report.forbiddenTermHits.map((hit) => `${hit.key}(${hit.term})`).join(", ")}`);
      }
    }
  }

  if (strict && incompleteCount > 0) {
    process.exitCode = 1;
  }
}
