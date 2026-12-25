import { DEFAULT_LOCALE, type I18nBundle, type Locale, type MessageDictionary } from "@powerrack/catalog";

import rawI18nDe from "../data/i18n-de.json";
import rawI18nEn from "../data/i18n-en.json";
import rawI18nEs from "../data/i18n-es.json";
import rawI18nFr from "../data/i18n-fr.json";
import rawI18nJa from "../data/i18n-ja.json";
import rawI18nZh from "../data/i18n-zh.json";

import {
  buildLocalizedPath,
  createSiteTranslator,
  detectLocaleFromPathname,
  getShellCopy,
  isSupportedLocale,
  LOCALE_REGISTRY,
  LOCALES,
  stripLocalePrefix,
  switchLocalePath,
  type LocaleConfig,
  type ShellCopy,
  type SiteTranslator,
} from "./i18n-shared";

const i18nBundles: Record<Locale, I18nBundle> = {
  en: rawI18nEn as unknown as I18nBundle,
  de: rawI18nDe as unknown as I18nBundle,
  fr: rawI18nFr as unknown as I18nBundle,
  es: rawI18nEs as unknown as I18nBundle,
  ja: rawI18nJa as unknown as I18nBundle,
  zh: rawI18nZh as unknown as I18nBundle,
};

const translatorCache = new Map<Locale, SiteTranslator>();

export function getI18nBundle(locale: Locale): I18nBundle {
  return i18nBundles[locale];
}

export function getI18nMessages(locale: Locale): MessageDictionary {
  return i18nBundles[locale].messages;
}

/**
 * 服务端/构建期六语言翻译器（仅导入轻量 i18n-*.json，严禁反向导入 data.ts / site-content.json / catalog-core.json）。
 * 客户端组件请优先使用 `@/lib/i18n-context` 的 `useTranslator()`，避免将 6 语词典打入客户端公共包。
 */
export function getTranslator(locale: Locale): SiteTranslator {
  const cached = translatorCache.get(locale);
  if (cached !== undefined) {
    return cached;
  }

  const messages = i18nBundles[locale].messages;
  const fallbackMessages = locale === DEFAULT_LOCALE ? undefined : i18nBundles[DEFAULT_LOCALE].messages;
  const translator = createSiteTranslator(locale, messages, fallbackMessages);
  translatorCache.set(locale, translator);
  return translator;
}

export {
  buildLocalizedPath,
  createSiteTranslator,
  DEFAULT_LOCALE,
  detectLocaleFromPathname,
  getShellCopy,
  isSupportedLocale,
  LOCALE_REGISTRY,
  LOCALES,
  stripLocalePrefix,
  switchLocalePath,
};
export type { Locale, LocaleConfig, ShellCopy, SiteTranslator };
