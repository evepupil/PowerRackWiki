import Link from "next/link";
import {
  formatBrandProductName,
  getDefaultUnitSystem,
  type Locale,
  type RackVariant,
  type UnitSystem,
} from "@powerrack/catalog";

import {
  BrandAvatar,
  getCatalogCopy,
  hasRealProductImage,
  ProductCard,
  resolveBrandMarks,
  resolveProductImage,
} from "@/components/catalog";
import { getModelsByBrand, getSeriesByBrand, getVariantsByModel, type CountrySummary } from "@/lib/data";
import { formatHeightDimension, formatHoleSize, formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface CountryDetailViewProps {
  readonly locale: Locale;
  readonly summary: CountrySummary;
}

const COUNTRY_TITLE_PREFIX: Record<Locale, (country: string) => string> = {
  en: (country) => `Power racks from ${country}`,
  de: (country) => `Power Racks aus ${country}`,
  fr: (country) => `Power racks — ${country}`,
  es: (country) => `Power racks de ${country}`,
  ja: (country) => `${country}のパワーラック`,
  zh: (country) => `${country}深蹲架品牌与型号`,
};

const COMPARE_LABEL: Record<Locale, string> = {
  en: "Compare",
  de: "Vergleichen",
  fr: "Comparer",
  es: "Comparar",
  ja: "比較",
  zh: "对比",
};

function formatRackHeights(variants: readonly RackVariant[], unitSystem: UnitSystem): string | undefined {
  if (variants.length === 0) return undefined;
  const uniqueHeights = [...new Set(variants.map((v) => v.height_mm))].sort((a, b) => a - b);
  if (uniqueHeights.length === 1) {
    return formatHeightDimension(uniqueHeights[0]!, unitSystem, { compact: true });
  }
  return `${formatHeightDimension(uniqueHeights[0]!, unitSystem, { compact: true })} / ${formatHeightDimension(uniqueHeights[uniqueHeights.length - 1]!, unitSystem, { compact: true })}`;
}

export function CountryDetailView({ locale, summary }: CountryDetailViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const unitSystem = getDefaultUnitSystem(locale);
  const countryName = copy.countriesMap[summary.code] ?? summary.code;

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.brands, routePath: "/brands/" },
    { name: countryName, routePath: `/countries/${summary.code.toLowerCase()}/` },
  ];

  const allCountryModels = summary.brands
    .flatMap((brand) => {
      const seriesById = new Map(getSeriesByBrand(brand.slug).map((s) => [s.id, s]));
      return getModelsByBrand(brand.slug).map((model) => ({
        brand,
        model,
        series: seriesById.get(model.series_id),
        variants: getVariantsByModel(model.slug),
      }));
    })
    .sort(
      (a, b) =>
        (hasRealProductImage(b.model) ? 1 : 0) - (hasRealProductImage(a.model) ? 1 : 0) ||
        a.model.name.localeCompare(b.model.name),
    );

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      {/* Header + Brand Avatar Pills (wiki-tpl country page layout) */}
      <div className="space-y-5 border-b border-border pb-6">
        <div>
          <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
          <header className="space-y-1.5">
            <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
              {COUNTRY_TITLE_PREFIX[locale](countryName)}
            </h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              {String(summary.brandCount)} {copy.common.brandsCount} · {String(summary.modelCount)}{" "}
              {copy.common.modelsCount} · {String(summary.attachmentCount)} {copy.common.attachmentsCount} ·{" "}
              {summary.dominantUnitSystem === "metric" ? copy.common.metric : copy.common.imperial}
            </p>
          </header>
        </div>

        {/* Country Brand Pills with 32px BrandAvatar */}
        <div className="flex flex-wrap gap-2.5">
          {summary.brands.map((brand) => {
            const { iconMark } = resolveBrandMarks(brand);
            return (
              <Link
                key={brand.slug}
                href={translator.path(`/brands/${brand.slug}/`)}
                className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card py-1.5 pr-4 pl-1.5 text-sm font-medium text-foreground transition-colors hover:border-foreground/50 hover:bg-secondary/45"
              >
                <BrandAvatar name={brand.name} icon={iconMark} size="sm" />
                <span className="whitespace-nowrap">{brand.name}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Real-Photo ProductCard Grid */}
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-semibold text-foreground md:text-[22px] tabular-nums">
          {String(allCountryModels.length)} {copy.common.racks}
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {allCountryModels.map(({ brand, model, series, variants }, idx) => {
            const price = formatMsrpRange(variants, locale);
            const heightFallback = formatRackHeights(variants, unitSystem);
            const tubeSpec = series
              ? `${String(series.tube_front_mm)} mm · ${formatHoleSize(series.hole_diameter_mm, unitSystem)}`
              : undefined;
            const badge = series
              ? Math.abs(series.tube_front_mm - 76.2) <= 0.4
                ? 'True 3×3"'
                : Math.abs(series.tube_front_mm - 75) <= 0.6
                  ? "75 mm"
                  : `${String(series.tube_front_mm)} mm`
              : undefined;

            return (
              <ProductCard
                key={model.slug}
                href={translator.path(`/racks/${model.slug}/`)}
                title={model.name}
                ariaLabel={formatBrandProductName(brand.name, model.name)}
                headlineSpec={tubeSpec}
                subtitle={`${brand.name} · ${copy.structureTypes[model.structure_type]}`}
                emphasis={price ?? heightFallback}
                image={resolveProductImage(model)}
                fallbackKind="rack"
                fallbackStructureType={model.structure_type}
                badge={badge}
                compareHref={translator.path(`/compare/?items=${encodeURIComponent(model.slug)}`)}
                compareLabel={`${COMPARE_LABEL[locale]} ${model.name}`}
                priority={idx < 10}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
