import { createHash } from "node:crypto";
import { IntlMessageFormat } from "intl-messageformat";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "./locales.js";

export type MessageValues = Record<string, string | number | boolean | Date | null | undefined>;
export type MessageDictionary = Record<string, string>;

export interface MessageFormatter {
  readonly locale: Locale;
  readonly format: (key: string, values?: MessageValues) => string;
  readonly hasKey: (key: string) => boolean;
}

export interface TranslationAuditReport {
  readonly locale: Locale;
  readonly missingKeys: readonly string[];
  readonly extraKeys: readonly string[];
  readonly emptyKeys: readonly string[];
  readonly staleSourceKeys: readonly string[];
  readonly forbiddenTermHits: readonly { readonly key: string; readonly term: string }[];
  readonly isComplete: boolean;
}

const FORBIDDEN_COPY_PATTERNS: readonly { readonly label: string; readonly regex: RegExp }[] = [
  { label: "App", regex: /\bApp\b/ },
];

export function hashSourceMessage(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 12);
}

/**
 * 创建带编译缓存的 ICU 消息格式化器；缺键时可安全回退到 fallback 词典或原 key。
 */
export function createMessageFormatter(
  locale: Locale,
  messages: MessageDictionary,
  fallbackMessages?: MessageDictionary,
): MessageFormatter {
  const cache = new Map<string, IntlMessageFormat>();

  const getCompiled = (key: string, template: string): IntlMessageFormat => {
    const cacheKey = `${locale}::${key}::${template}`;
    const cached = cache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }
    const compiled = new IntlMessageFormat(template, locale);
    cache.set(cacheKey, compiled);
    return compiled;
  };

  return {
    locale,
    hasKey: (key: string): boolean => Object.prototype.hasOwnProperty.call(messages, key),
    format: (key: string, values?: MessageValues): string => {
      const template = messages[key] ?? fallbackMessages?.[key];
      if (template === undefined) {
        return key;
      }
      const compiled = getCompiled(key, template);
      const formatted = compiled.format(values);
      if (typeof formatted === "string") {
        return formatted;
      }
      if (Array.isArray(formatted)) {
        return formatted.map((part) => String(part)).join("");
      }
      return String(formatted);
    },
  };
}

/**
 * 校验目标语种词典相对英语基准词典的缺失键、多余键、空值、源文变更键及禁用词（如 "App"）。
 */
export function auditTranslations(
  baseMessages: MessageDictionary,
  targetLocale: Locale,
  targetMessages: MessageDictionary,
  targetSourceHashes?: Record<string, string>,
): TranslationAuditReport {
  const baseKeys = Object.keys(baseMessages).sort();
  const baseKeySet = new Set(baseKeys);
  const targetKeys = Object.keys(targetMessages).sort();
  const targetKeySet = new Set(targetKeys);

  const missingKeys: string[] = [];
  const extraKeys: string[] = [];
  const emptyKeys: string[] = [];
  const staleSourceKeys: string[] = [];
  const forbiddenTermHits: { readonly key: string; readonly term: string }[] = [];

  for (const key of baseKeys) {
    if (!targetKeySet.has(key)) {
      missingKeys.push(key);
      continue;
    }
    const targetValue = targetMessages[key];
    if (targetValue === undefined || targetValue.trim().length === 0) {
      emptyKeys.push(key);
    }
    if (targetLocale !== DEFAULT_LOCALE && targetSourceHashes !== undefined) {
      const recordedHash = targetSourceHashes[key];
      const baseValue = baseMessages[key] ?? "";
      if (recordedHash !== undefined && recordedHash !== hashSourceMessage(baseValue)) {
        staleSourceKeys.push(key);
      }
    }
  }

  for (const key of targetKeys) {
    if (!baseKeySet.has(key)) {
      extraKeys.push(key);
    }
    const value = targetMessages[key];
    if (value !== undefined) {
      for (const pattern of FORBIDDEN_COPY_PATTERNS) {
        if (pattern.regex.test(value)) {
          forbiddenTermHits.push({ key, term: pattern.label });
        }
      }
    }
  }

  return {
    locale: targetLocale,
    missingKeys,
    extraKeys,
    emptyKeys,
    staleSourceKeys,
    forbiddenTermHits,
    isComplete:
      missingKeys.length === 0 &&
      emptyKeys.length === 0 &&
      staleSourceKeys.length === 0 &&
      forbiddenTermHits.length === 0,
  };
}

export function auditAllLocales(
  dictionaries: Record<Locale, MessageDictionary>,
  sourceHashesByLocale?: Partial<Record<Locale, Record<string, string>>>,
): TranslationAuditReport[] {
  const base = dictionaries[DEFAULT_LOCALE];
  return LOCALES.map((locale) => auditTranslations(base, locale, dictionaries[locale], sourceHashesByLocale?.[locale]));
}
