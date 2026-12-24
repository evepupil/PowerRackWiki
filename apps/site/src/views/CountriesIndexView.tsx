import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import { Badge, Card, CardContent } from "@/components/ui";
import { getCountriesSummary } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface CountriesIndexViewProps {
  readonly locale: Locale;
}

const INTRO_BY_LOCALE: Record<Locale, string> = {
  en: "Explore power rack brands grouped by country of origin alongside each nation's metric versus imperial upright ecosystem.",
  de: "Entdecke Power-Rack-Marken nach Herkunftsland samt metrischem vs. imperialem Pfosten-Ökosystem.",
  fr: "Explorez les marques de power racks par pays d'origine et la répartition métrique / impérial de chaque écosystème.",
  es: "Explora marcas de power racks por país de origen junto con su ecosistema métrico frente a imperial.",
  ja: "ブランド原産国別にパワーラックメーカーを整理し、各国のメートル法・インチ規格の分布を比較できます。",
  zh: "按品牌产地国汇总深蹲架厂商、收录架型与配件规模，并直观查看各国公制与英制管材生态分布。",
};

export function CountriesIndexView({ locale }: CountriesIndexViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const countries = getCountriesSummary();

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.countries, routePath: "/countries/" },
  ];

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <header className="mb-6 space-y-2">
        <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{copy.common.countries}</h1>
        <p className="max-w-3xl text-[15px] leading-[22px] text-muted-foreground">{INTRO_BY_LOCALE[locale]}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {countries.map((summary) => {
          const countryName = copy.countriesMap[summary.code] ?? summary.code;
          const metricPct =
            summary.brandCount > 0 ? Math.round((summary.metricBrandCount / summary.brandCount) * 100) : 0;

          return (
            <Link
              key={summary.code}
              href={translator.path(`/countries/${summary.code.toLowerCase()}/`)}
              className="group block"
            >
              <Card className="flex h-full flex-col justify-between py-4 transition-colors group-hover:border-foreground">
                <CardContent className="space-y-3 px-4 sm:px-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg leading-6 font-bold text-foreground group-hover:underline">
                        {countryName}
                      </h2>
                      <p className="font-mono text-xs text-muted-foreground">{summary.code}</p>
                    </div>
                    <Badge variant={summary.dominantUnitSystem === "metric" ? "dimension" : "secondary"}>
                      {summary.dominantUnitSystem === "metric" ? copy.common.metric : copy.common.imperial}
                    </Badge>
                  </div>

                  {/* Metric vs Imperial split bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                      <span>mm/kg: {String(summary.metricBrandCount)}</span>
                      <span>in/lb: {String(summary.imperialBrandCount)}</span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full bg-dimension-stroke" style={{ width: `${String(metricPct)}%` }} />
                      <div className="h-full bg-brand" style={{ width: `${String(100 - metricPct)}%` }} />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {summary.brands.map((brand) => (
                      <Badge key={brand.slug} variant="outline" className="text-[11px]">
                        {brand.name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>

                <div className="mt-4 flex items-center justify-between border-t border-border px-4 pt-3 text-xs text-muted-foreground tabular-nums sm:px-5">
                  <span>
                    {String(summary.brandCount)} {copy.common.brandsCount} · {String(summary.modelCount)}{" "}
                    {copy.common.modelsCount} · {String(summary.attachmentCount)} {copy.common.attachmentsCount}
                  </span>
                  <ArrowRightIcon className="size-3.5 text-foreground" aria-hidden="true" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
