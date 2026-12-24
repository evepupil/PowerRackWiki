import { z } from "zod";

export const LOCALES = ["en", "de", "fr", "es", "ja", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const LocaleSchema = z.enum(LOCALES);

export const DEFAULT_LOCALE: Locale = "en";

export const UNIT_SYSTEMS = ["imperial", "metric"] as const;
export type UnitSystem = (typeof UNIT_SYSTEMS)[number];
export const UnitSystemSchema = z.enum(UNIT_SYSTEMS);

export const REGIONS = ["NA", "EU", "UK", "JP"] as const;
export type Region = (typeof REGIONS)[number];
export const RegionSchema = z.enum(REGIONS);

export interface LocaleConfig {
  readonly code: Locale;
  readonly htmlLang: string;
  readonly hreflang: string;
  readonly nativeLabel: string;
  readonly englishLabel: string;
  readonly defaultUnitSystem: UnitSystem;
  readonly defaultRegion: Region;
  readonly routePrefix: string;
}

export const LOCALE_REGISTRY: Record<Locale, LocaleConfig> = {
  en: {
    code: "en",
    htmlLang: "en",
    hreflang: "en",
    nativeLabel: "English",
    englishLabel: "English",
    defaultUnitSystem: "imperial",
    defaultRegion: "NA",
    routePrefix: "",
  },
  de: {
    code: "de",
    htmlLang: "de",
    hreflang: "de",
    nativeLabel: "Deutsch",
    englishLabel: "German",
    defaultUnitSystem: "metric",
    defaultRegion: "EU",
    routePrefix: "/de",
  },
  fr: {
    code: "fr",
    htmlLang: "fr",
    hreflang: "fr",
    nativeLabel: "Français",
    englishLabel: "French",
    defaultUnitSystem: "metric",
    defaultRegion: "EU",
    routePrefix: "/fr",
  },
  es: {
    code: "es",
    htmlLang: "es",
    hreflang: "es",
    nativeLabel: "Español",
    englishLabel: "Spanish",
    defaultUnitSystem: "metric",
    defaultRegion: "EU",
    routePrefix: "/es",
  },
  ja: {
    code: "ja",
    htmlLang: "ja",
    hreflang: "ja",
    nativeLabel: "日本語",
    englishLabel: "Japanese",
    defaultUnitSystem: "metric",
    defaultRegion: "JP",
    routePrefix: "/ja",
  },
  zh: {
    code: "zh",
    htmlLang: "zh-Hans",
    hreflang: "zh",
    nativeLabel: "简体中文",
    englishLabel: "Simplified Chinese",
    defaultUnitSystem: "metric",
    defaultRegion: "NA",
    routePrefix: "/zh",
  },
};

export function isSupportedLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function getDefaultUnitSystem(locale: Locale): UnitSystem {
  return LOCALE_REGISTRY[locale].defaultUnitSystem;
}

export function getDefaultRegion(locale: Locale): Region {
  return LOCALE_REGISTRY[locale].defaultRegion;
}

/**
 * 规范化站内路径：确保以 `/` 开头且以 `/` 结尾（根路径返回 `/`）。
 */
export function normalizeRoutePath(routePath: string): string {
  const trimmed = routePath.trim();
  if (trimmed === "" || trimmed === "/") {
    return "/";
  }
  const withoutEdgeSlashes = trimmed.replace(/^\/+|\/+$/g, "");
  return `/${withoutEdgeSlashes}/`;
}

/**
 * 构造本地化站内路径：`en` 无前缀，五外语带 `/<locale>/`，均保留尾斜杠。
 */
export function buildLocalizedPath(locale: Locale, routePath: string): string {
  const normalized = normalizeRoutePath(routePath);
  const prefix = LOCALE_REGISTRY[locale].routePrefix;
  if (prefix === "") {
    return normalized;
  }
  return normalized === "/" ? `${prefix}/` : `${prefix}${normalized}`;
}

/**
 * 构造完整规范 URL（带域名与尾斜杠）。
 */
export function buildCanonicalUrl(siteUrl: string, locale: Locale, routePath: string): string {
  const cleanSiteUrl = siteUrl.replace(/\/+$/g, "");
  return `${cleanSiteUrl}${buildLocalizedPath(locale, routePath)}`;
}

export interface HreflangEntry {
  readonly hreflang: Locale | "x-default";
  readonly href: string;
}

/**
 * 为任意页面生成 6 语言 + x-default 完整 hreflang 映射列表。
 */
export function buildHreflangLinks(siteUrl: string, routePath: string): HreflangEntry[] {
  const entries: HreflangEntry[] = LOCALES.map((locale) => ({
    hreflang: locale,
    href: buildCanonicalUrl(siteUrl, locale, routePath),
  }));
  entries.push({
    hreflang: "x-default",
    href: buildCanonicalUrl(siteUrl, DEFAULT_LOCALE, routePath),
  });
  return entries;
}
