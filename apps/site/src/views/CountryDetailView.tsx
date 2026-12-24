import Link from "next/link";
import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy, RackVisualPlaceholder } from "@/components/catalog";
import { Badge, Card, CardContent } from "@/components/ui";
import { getModelsByBrand, getSeriesByBrand, getVariantsByModel, type CountrySummary } from "@/lib/data";
import { formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface CountryDetailViewProps {
  readonly locale: Locale;
  readonly summary: CountrySummary;
}

export function CountryDetailView({ locale, summary }: CountryDetailViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const countryName = copy.countriesMap[summary.code] ?? summary.code;
  const metricPct = summary.brandCount > 0 ? Math.round((summary.metricBrandCount / summary.brandCount) * 100) : 0;

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.countries, routePath: "/countries/" },
    { name: countryName, routePath: `/countries/${summary.code.toLowerCase()}/` },
  ];

  const allCountryModels = summary.brands.flatMap((brand) => {
    const seriesById = new Map(getSeriesByBrand(brand.slug).map((s) => [s.id, s]));
    return getModelsByBrand(brand.slug).map((model) => ({
      brand,
      model,
      series: seriesById.get(model.series_id),
      variants: getVariantsByModel(model.slug),
    }));
  });

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <Card className="py-5">
          <CardContent className="space-y-4 px-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-xs text-muted-foreground">{summary.code}</p>
                <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{countryName}</h1>
              </div>
              <Badge variant={summary.dominantUnitSystem === "metric" ? "dimension" : "secondary"}>
                {summary.dominantUnitSystem === "metric" ? copy.common.metric : copy.common.imperial}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-secondary/25 p-3">
                <p className="text-xs text-muted-foreground">{copy.common.brands}</p>
                <p className="mt-1 text-xl font-bold text-foreground tabular-nums">{String(summary.brandCount)}</p>
              </div>
              <div className="rounded-lg border border-border bg-secondary/25 p-3">
                <p className="text-xs text-muted-foreground">{copy.common.racks}</p>
                <p className="mt-1 text-xl font-bold text-foreground tabular-nums">{String(summary.modelCount)}</p>
              </div>
              <div className="rounded-lg border border-border bg-secondary/25 p-3">
                <p className="text-xs text-muted-foreground">{copy.common.attachments}</p>
                <p className="mt-1 text-xl font-bold text-foreground tabular-nums">{String(summary.attachmentCount)}</p>
              </div>
              <div className="rounded-lg border border-border bg-secondary/25 p-3">
                <p className="text-xs text-muted-foreground">mm / in</p>
                <p className="mt-1 text-sm font-bold text-foreground tabular-nums">
                  {String(summary.metricBrandCount)} mm · {String(summary.imperialBrandCount)} in
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full bg-dimension-stroke" style={{ width: `${String(metricPct)}%` }} />
                <div className="h-full bg-brand" style={{ width: `${String(100 - metricPct)}%` }} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Brands in country */}
      <section className="space-y-3.5">
        <h2 className="text-[22px] leading-7 font-bold text-foreground">
          {countryName} · {copy.common.brands}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summary.brands.map((brand) => (
            <Link key={brand.slug} href={translator.path(`/brands/${brand.slug}/`)} className="group block">
              <Card className="h-full py-4 transition-colors group-hover:border-foreground">
                <CardContent className="space-y-2 px-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-foreground group-hover:underline">{brand.name}</h3>
                    <Badge variant={brand.default_unit_system === "metric" ? "dimension" : "secondary"}>
                      {brand.default_unit_system === "metric" ? "mm" : "in"}
                    </Badge>
                  </div>
                  {brand.summary !== undefined ? (
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{brand.summary}</p>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Models in country */}
      <section className="space-y-3.5">
        <h2 className="text-[22px] leading-7 font-bold text-foreground">
          {countryName} · {copy.common.racks} ({String(allCountryModels.length)})
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {allCountryModels.map(({ brand, model, series, variants }) => (
            <Link key={model.slug} href={translator.path(`/racks/${model.slug}/`)} className="group block">
              <Card className="h-full overflow-hidden py-0 transition-colors group-hover:border-foreground">
                <div className="p-4">
                  <RackVisualPlaceholder
                    kind="rack"
                    structureType={model.structure_type}
                    imagePublicPath={model.image_public_path}
                    imageAlt={`${brand.name} ${model.name}`}
                    dimensionTag={
                      series !== undefined
                        ? `${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm`
                        : undefined
                    }
                  />
                  <p className="mt-3 text-xs text-muted-foreground">{brand.name}</p>
                  <h3 className="mt-0.5 line-clamp-2 text-[15px] leading-[22px] font-semibold text-foreground group-hover:underline">
                    {model.name}
                  </h3>
                  <p className="mt-1.5 text-sm font-bold text-foreground tabular-nums">
                    {formatMsrpRange(variants, locale) ?? copy.variants.msrpNotListed}
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
