import type { Brand, CuratedVsEntry, GlossaryEntry, GuideEntry, Locale, SiteConfig } from "@powerrack/catalog";

import rawContentDe from "../data/content-de.json";
import rawContentEs from "../data/content-es.json";
import rawContentFr from "../data/content-fr.json";
import rawContentJa from "../data/content-ja.json";
import rawContentZh from "../data/content-zh.json";
import rawSiteContent from "../data/site-content.json";

import { getCatalogCore } from "./catalog-data";
import { getI18nBundle, getI18nMessages } from "./i18n";
import { getRetailers } from "./retailers-data";

export * from "./catalog-data";
export { getI18nBundle, getI18nMessages, getRetailers };

export interface SiteContentBundle {
  readonly schema_version: 1;
  readonly generated_at: string;
  readonly site: SiteConfig;
  readonly curated_vs: readonly CuratedVsEntry[];
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
}

export interface LocalizedContentBundle {
  readonly schema_version: 1;
  readonly locale: Exclude<Locale, "en">;
  readonly generated_at: string;
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
  readonly brand_summaries: Readonly<Record<string, string>>;
}

interface RawSiteContentLike {
  readonly schema_version?: 1 | undefined;
  readonly generated_at?: string | undefined;
  readonly site: SiteConfig;
  readonly curated_vs?: readonly CuratedVsEntry[] | undefined;
  readonly curatedVs?: readonly CuratedVsEntry[] | undefined;
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
}

const rawSiteContentTyped = rawSiteContent as unknown as RawSiteContentLike;
const siteContent: SiteContentBundle = {
  schema_version: rawSiteContentTyped.schema_version ?? 1,
  generated_at: rawSiteContentTyped.generated_at ?? getCatalogCore().generated_at,
  site: rawSiteContentTyped.site,
  curated_vs: rawSiteContentTyped.curated_vs ?? rawSiteContentTyped.curatedVs ?? [],
  guides: rawSiteContentTyped.guides,
  glossary: rawSiteContentTyped.glossary,
};

const localizedContentByLocale: Readonly<Record<Exclude<Locale, "en">, LocalizedContentBundle>> = {
  de: rawContentDe as unknown as LocalizedContentBundle,
  fr: rawContentFr as unknown as LocalizedContentBundle,
  es: rawContentEs as unknown as LocalizedContentBundle,
  ja: rawContentJa as unknown as LocalizedContentBundle,
  zh: rawContentZh as unknown as LocalizedContentBundle,
};

const curatedVsBySlugMap = new Map<string, CuratedVsEntry>(siteContent.curated_vs.map((v) => [v.pair_slug, v]));

const guideBySlugByLocale = new Map<Locale, Map<string, GuideEntry>>();
const glossaryByTermIdByLocale = new Map<Locale, Map<string, GlossaryEntry>>();

function getGuideMap(locale: Locale): Map<string, GuideEntry> {
  const existing = guideBySlugByLocale.get(locale);
  if (existing !== undefined) return existing;
  const list = locale === "en" ? siteContent.guides : localizedContentByLocale[locale].guides;
  const map = new Map<string, GuideEntry>(list.map((g) => [g.slug, g]));
  guideBySlugByLocale.set(locale, map);
  return map;
}

function getGlossaryMap(locale: Locale): Map<string, GlossaryEntry> {
  const existing = glossaryByTermIdByLocale.get(locale);
  if (existing !== undefined) return existing;
  const list = locale === "en" ? siteContent.glossary : localizedContentByLocale[locale].glossary;
  const map = new Map<string, GlossaryEntry>(list.map((g) => [g.term_id, g]));
  glossaryByTermIdByLocale.set(locale, map);
  return map;
}

export function getSiteContent(): SiteContentBundle {
  return siteContent;
}

export function getSiteConfig(): SiteConfig {
  return siteContent.site;
}

export function getCuratedVsEntries(): readonly CuratedVsEntry[] {
  return siteContent.curated_vs;
}

export function getCuratedVsByPairSlug(pairSlug: string): CuratedVsEntry | undefined {
  return curatedVsBySlugMap.get(pairSlug);
}

/**
 * 读取指定语种的专题指南列表（服务端消费，缺失时自动回退英文基线）。
 */
export function getGuides(locale: Locale = "en"): readonly GuideEntry[] {
  if (locale === "en") {
    return siteContent.guides;
  }
  return localizedContentByLocale[locale].guides;
}

export function getGuideBySlug(slug: string, locale: Locale = "en"): GuideEntry | undefined {
  return getGuideMap(locale).get(slug) ?? getGuideMap("en").get(slug);
}

/**
 * 读取指定语种的工程术语表（服务端消费，缺失时自动回退英文基线）。
 */
export function getGlossaryEntries(locale: Locale = "en"): readonly GlossaryEntry[] {
  if (locale === "en") {
    return siteContent.glossary;
  }
  return localizedContentByLocale[locale].glossary;
}

export function getGlossaryByTermId(termId: string, locale: Locale = "en"): GlossaryEntry | undefined {
  return getGlossaryMap(locale).get(termId) ?? getGlossaryMap("en").get(termId);
}

/**
 * 读取指定语种的品牌简介（若该语种存在翻译则返回译文，否则优雅回退至品牌默认英文简介）。
 */
export function getLocalizedBrandSummary(brand: Brand, locale: Locale): string | undefined {
  if (locale !== "en") {
    const translated = localizedContentByLocale[locale].brand_summaries[brand.slug];
    if (translated !== undefined && translated.trim().length > 0) {
      return translated;
    }
  }
  return brand.summary;
}
