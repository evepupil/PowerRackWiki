import type {
  Attachment,
  AttachmentCategory,
  Brand,
  CatalogCoreBundle,
  CompatibilityOverride,
  CountryCode,
  CuratedVsEntry,
  GenerationDiff,
  GlossaryEntry,
  GuideEntry,
  I18nBundle,
  Locale,
  ModelPercentiles,
  RackModel,
  RackSeries,
  RackVariant,
  Region,
  RetailerEntry,
  SiteConfig,
  SourceEntityType,
  SourceRecord,
  UnitSystem,
} from "@powerrack/catalog";

import rawCatalogCore from "../data/catalog-core.json";
import rawSiteContent from "../data/site-content.json";
import rawI18nDe from "../data/i18n-de.json";
import rawI18nEn from "../data/i18n-en.json";
import rawI18nEs from "../data/i18n-es.json";
import rawI18nFr from "../data/i18n-fr.json";
import rawI18nJa from "../data/i18n-ja.json";
import rawI18nZh from "../data/i18n-zh.json";

export interface SiteContentBundle {
  readonly schema_version: 1;
  readonly generated_at: string;
  readonly site: SiteConfig;
  readonly retailers: readonly RetailerEntry[];
  readonly curated_vs: readonly CuratedVsEntry[];
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
}

interface RawSiteContentLike {
  readonly schema_version?: 1 | undefined;
  readonly generated_at?: string | undefined;
  readonly site: SiteConfig;
  readonly retailers: readonly RetailerEntry[];
  readonly curated_vs?: readonly CuratedVsEntry[] | undefined;
  readonly curatedVs?: readonly CuratedVsEntry[] | undefined;
  readonly guides: readonly GuideEntry[];
  readonly glossary: readonly GlossaryEntry[];
}

export interface CountrySummary {
  readonly code: CountryCode;
  readonly brands: readonly Brand[];
  readonly brandCount: number;
  readonly seriesCount: number;
  readonly modelCount: number;
  readonly attachmentCount: number;
  readonly metricBrandCount: number;
  readonly imperialBrandCount: number;
  readonly dominantUnitSystem: UnitSystem;
}

const catalogCore = rawCatalogCore as unknown as CatalogCoreBundle;

const rawSiteContentTyped = rawSiteContent as unknown as RawSiteContentLike;
const siteContent: SiteContentBundle = {
  schema_version: rawSiteContentTyped.schema_version ?? 1,
  generated_at: rawSiteContentTyped.generated_at ?? catalogCore.generated_at,
  site: rawSiteContentTyped.site,
  retailers: rawSiteContentTyped.retailers,
  curated_vs: rawSiteContentTyped.curated_vs ?? rawSiteContentTyped.curatedVs ?? [],
  guides: rawSiteContentTyped.guides,
  glossary: rawSiteContentTyped.glossary,
};

const i18nBundles: Record<Locale, I18nBundle> = {
  en: rawI18nEn as unknown as I18nBundle,
  de: rawI18nDe as unknown as I18nBundle,
  fr: rawI18nFr as unknown as I18nBundle,
  es: rawI18nEs as unknown as I18nBundle,
  ja: rawI18nJa as unknown as I18nBundle,
  zh: rawI18nZh as unknown as I18nBundle,
};

/* 模块加载期预建内存索引，保证页面与筛选查询 O(1) */
const brandBySlugMap = new Map<string, Brand>(catalogCore.brands.map((b) => [b.slug, b]));
const seriesByIdMap = new Map<string, RackSeries>(catalogCore.rack_series.map((s) => [s.id, s]));
const modelBySlugMap = new Map<string, RackModel>(catalogCore.rack_models.map((m) => [m.slug, m]));
const attachmentBySlugMap = new Map<string, Attachment>(catalogCore.attachments.map((a) => [a.slug, a]));
const guideBySlugMap = new Map<string, GuideEntry>(siteContent.guides.map((g) => [g.slug, g]));
const glossaryByTermIdMap = new Map<string, GlossaryEntry>(siteContent.glossary.map((g) => [g.term_id, g]));
const curatedVsBySlugMap = new Map<string, CuratedVsEntry>(siteContent.curated_vs.map((v) => [v.pair_slug, v]));

const seriesByBrandMap = new Map<string, RackSeries[]>();
for (const series of catalogCore.rack_series) {
  const list = seriesByBrandMap.get(series.brand_slug);
  if (list !== undefined) {
    list.push(series);
  } else {
    seriesByBrandMap.set(series.brand_slug, [series]);
  }
}

const modelsByBrandMap = new Map<string, RackModel[]>();
const modelsBySeriesMap = new Map<string, RackModel[]>();
for (const model of catalogCore.rack_models) {
  const brandList = modelsByBrandMap.get(model.brand_slug);
  if (brandList !== undefined) {
    brandList.push(model);
  } else {
    modelsByBrandMap.set(model.brand_slug, [model]);
  }
  const seriesList = modelsBySeriesMap.get(model.series_id);
  if (seriesList !== undefined) {
    seriesList.push(model);
  } else {
    modelsBySeriesMap.set(model.series_id, [model]);
  }
}

const variantsByModelMap = new Map<string, RackVariant[]>();
for (const variant of catalogCore.rack_variants) {
  const list = variantsByModelMap.get(variant.model_slug);
  if (list !== undefined) {
    list.push(variant);
  } else {
    variantsByModelMap.set(variant.model_slug, [variant]);
  }
}

const attachmentsByBrandMap = new Map<string, Attachment[]>();
const attachmentsByCategoryMap = new Map<AttachmentCategory, Attachment[]>();
for (const attachment of catalogCore.attachments) {
  const brandList = attachmentsByBrandMap.get(attachment.brand_slug);
  if (brandList !== undefined) {
    brandList.push(attachment);
  } else {
    attachmentsByBrandMap.set(attachment.brand_slug, [attachment]);
  }
  const catList = attachmentsByCategoryMap.get(attachment.category);
  if (catList !== undefined) {
    catList.push(attachment);
  } else {
    attachmentsByCategoryMap.set(attachment.category, [attachment]);
  }
}

const overridesBySeriesMap = new Map<string, CompatibilityOverride[]>();
const overridesByAttachmentMap = new Map<string, CompatibilityOverride[]>();
for (const override of catalogCore.compatibility_overrides) {
  const seriesList = overridesBySeriesMap.get(override.rack_series_id);
  if (seriesList !== undefined) {
    seriesList.push(override);
  } else {
    overridesBySeriesMap.set(override.rack_series_id, [override]);
  }
  const attList = overridesByAttachmentMap.get(override.attachment_slug);
  if (attList !== undefined) {
    attList.push(override);
  } else {
    overridesByAttachmentMap.set(override.attachment_slug, [override]);
  }
}

const sourcesByEntityKeyMap = new Map<string, SourceRecord[]>();
for (const source of catalogCore.sources) {
  const key = `${source.entity_type}::${source.entity_id}`;
  const list = sourcesByEntityKeyMap.get(key);
  if (list !== undefined) {
    list.push(source);
  } else {
    sourcesByEntityKeyMap.set(key, [source]);
  }
}

const countriesSummaryList: readonly CountrySummary[] = (() => {
  const brandsByCountry = new Map<CountryCode, Brand[]>();
  for (const brand of catalogCore.brands) {
    const existing = brandsByCountry.get(brand.country_code);
    if (existing !== undefined) {
      existing.push(brand);
    } else {
      brandsByCountry.set(brand.country_code, [brand]);
    }
  }

  const summaries: CountrySummary[] = [];
  for (const [code, brands] of brandsByCountry.entries()) {
    let seriesCount = 0;
    let modelCount = 0;
    let attachmentCount = 0;
    let metricBrandCount = 0;
    let imperialBrandCount = 0;

    for (const brand of brands) {
      seriesCount += seriesByBrandMap.get(brand.slug)?.length ?? 0;
      modelCount += modelsByBrandMap.get(brand.slug)?.length ?? 0;
      attachmentCount += attachmentsByBrandMap.get(brand.slug)?.length ?? 0;
      if (brand.default_unit_system === "metric") {
        metricBrandCount += 1;
      } else {
        imperialBrandCount += 1;
      }
    }

    summaries.push({
      code,
      brands,
      brandCount: brands.length,
      seriesCount,
      modelCount,
      attachmentCount,
      metricBrandCount,
      imperialBrandCount,
      dominantUnitSystem: metricBrandCount >= imperialBrandCount ? "metric" : "imperial",
    });
  }

  summaries.sort((a, b) => b.modelCount - a.modelCount || b.brandCount - a.brandCount || a.code.localeCompare(b.code));
  return summaries;
})();

const countrySummaryByCodeMap = new Map<CountryCode, CountrySummary>(
  countriesSummaryList.map((summary) => [summary.code, summary]),
);

const EMPTY_SERIES: readonly RackSeries[] = [];
const EMPTY_MODELS: readonly RackModel[] = [];
const EMPTY_VARIANTS: readonly RackVariant[] = [];
const EMPTY_ATTACHMENTS: readonly Attachment[] = [];
const EMPTY_OVERRIDES: readonly CompatibilityOverride[] = [];
const EMPTY_SOURCES: readonly SourceRecord[] = [];

export function getCatalogCore(): CatalogCoreBundle {
  return catalogCore;
}

export function getSiteContent(): SiteContentBundle {
  return siteContent;
}

export function getSiteConfig(): SiteConfig {
  return siteContent.site;
}

export function getRetailers(region?: Region): readonly RetailerEntry[] {
  if (region === undefined) {
    return siteContent.retailers;
  }
  return siteContent.retailers.filter((retailer) => retailer.regions.includes(region));
}

export function getCuratedVsEntries(): readonly CuratedVsEntry[] {
  return siteContent.curated_vs;
}

export function getCuratedVsByPairSlug(pairSlug: string): CuratedVsEntry | undefined {
  return curatedVsBySlugMap.get(pairSlug);
}

export function getGuides(): readonly GuideEntry[] {
  return siteContent.guides;
}

export function getGuideBySlug(slug: string): GuideEntry | undefined {
  return guideBySlugMap.get(slug);
}

export function getGlossaryEntries(): readonly GlossaryEntry[] {
  return siteContent.glossary;
}

export function getGlossaryByTermId(termId: string): GlossaryEntry | undefined {
  return glossaryByTermIdMap.get(termId);
}

export function getAllBrands(): readonly Brand[] {
  return catalogCore.brands;
}

export function getBrandBySlug(slug: string): Brand | undefined {
  return brandBySlugMap.get(slug);
}

export function getAllSeries(): readonly RackSeries[] {
  return catalogCore.rack_series;
}

export function getSeriesById(id: string): RackSeries | undefined {
  return seriesByIdMap.get(id);
}

export function getSeriesByBrand(brandSlug: string): readonly RackSeries[] {
  return seriesByBrandMap.get(brandSlug) ?? EMPTY_SERIES;
}

export function getAllModels(): readonly RackModel[] {
  return catalogCore.rack_models;
}

export function getModelBySlug(slug: string): RackModel | undefined {
  return modelBySlugMap.get(slug);
}

export function getModelsByBrand(brandSlug: string): readonly RackModel[] {
  return modelsByBrandMap.get(brandSlug) ?? EMPTY_MODELS;
}

export function getModelsBySeries(seriesId: string): readonly RackModel[] {
  return modelsBySeriesMap.get(seriesId) ?? EMPTY_MODELS;
}

export function getModelPercentiles(modelSlug: string): ModelPercentiles | undefined {
  return catalogCore.derived.model_percentiles[modelSlug];
}

export function getGenerationDiffs(): readonly GenerationDiff[] {
  return catalogCore.derived.generation_diffs;
}

export function getGenerationDiffsByBrand(brandSlug: string): readonly GenerationDiff[] {
  return catalogCore.derived.generation_diffs.filter((diff) => diff.brand_slug === brandSlug);
}

export function getAllVariants(): readonly RackVariant[] {
  return catalogCore.rack_variants;
}

export function getVariantsByModel(modelSlug: string): readonly RackVariant[] {
  return variantsByModelMap.get(modelSlug) ?? EMPTY_VARIANTS;
}

export function getAllAttachments(): readonly Attachment[] {
  return catalogCore.attachments;
}

export function getAttachmentBySlug(slug: string): Attachment | undefined {
  return attachmentBySlugMap.get(slug);
}

export function getAttachmentsByBrand(brandSlug: string): readonly Attachment[] {
  return attachmentsByBrandMap.get(brandSlug) ?? EMPTY_ATTACHMENTS;
}

export function getAttachmentsByCategory(category: AttachmentCategory): readonly Attachment[] {
  return attachmentsByCategoryMap.get(category) ?? EMPTY_ATTACHMENTS;
}

export function getAllCompatibilityOverrides(): readonly CompatibilityOverride[] {
  return catalogCore.compatibility_overrides;
}

export function getOverridesForSeries(seriesId: string): readonly CompatibilityOverride[] {
  return overridesBySeriesMap.get(seriesId) ?? EMPTY_OVERRIDES;
}

export function getOverridesForAttachment(attachmentSlug: string): readonly CompatibilityOverride[] {
  return overridesByAttachmentMap.get(attachmentSlug) ?? EMPTY_OVERRIDES;
}

export function getAllSources(): readonly SourceRecord[] {
  return catalogCore.sources;
}

export function getSourcesForEntity(entityType: SourceEntityType, entityId: string): readonly SourceRecord[] {
  return sourcesByEntityKeyMap.get(`${entityType}::${entityId}`) ?? EMPTY_SOURCES;
}

export function getCountriesSummary(): readonly CountrySummary[] {
  return countriesSummaryList;
}

export function getCountrySummaryByCode(code: CountryCode): CountrySummary | undefined {
  return countrySummaryByCodeMap.get(code);
}

export function getI18nBundle(locale: Locale): I18nBundle {
  return i18nBundles[locale];
}

export function getI18nMessages(locale: Locale): Record<string, string> {
  return i18nBundles[locale].messages;
}
