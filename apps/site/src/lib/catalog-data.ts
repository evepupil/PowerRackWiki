import type {
  Attachment,
  AttachmentCategory,
  Brand,
  CatalogCoreBundle,
  CompatibilityOverride,
  CountryCode,
  GenerationDiff,
  ModelPercentiles,
  RackModel,
  RackSeries,
  RackVariant,
  SourceEntityType,
  SourceRecord,
  UnitSystem,
} from "@powerrack/catalog";

import rawCatalogCore from "../data/catalog-core.json";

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

/* 模块加载期预建物理目录只读内存索引，零 site-content / retailers / guides / glossary / i18n 依赖 */
const brandBySlugMap = new Map<string, Brand>(catalogCore.brands.map((b) => [b.slug, b]));
const seriesByIdMap = new Map<string, RackSeries>(catalogCore.rack_series.map((s) => [s.id, s]));
const modelBySlugMap = new Map<string, RackModel>(catalogCore.rack_models.map((m) => [m.slug, m]));
const attachmentBySlugMap = new Map<string, Attachment>(catalogCore.attachments.map((a) => [a.slug, a]));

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
