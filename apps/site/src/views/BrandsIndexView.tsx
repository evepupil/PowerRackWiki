import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import { Badge, Card, CardContent } from "@/components/ui";
import { getAllBrands, getAttachmentsByBrand, getModelsByBrand, getSeriesByBrand } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface BrandsIndexViewProps {
  readonly locale: Locale;
}

const INTRO_BY_LOCALE: Record<Locale, string> = {
  en: "Every tracked power rack manufacturer, including upright millimeter standard, country of origin, native unit ecosystem, and full series/attachment coverage.",
  de: "Alle erfassten Power-Rack-Hersteller mit Pfosten-Millimeterstandard, Herkunftsland, Einheitensystem sowie Serien- und Zubehörabdeckung.",
  fr: "Tous les fabricants suivis avec leur standard de montant en millimètres, pays d'origine, système d'unités et gamme complète.",
  es: "Todos los fabricantes registrados con su estándar de poste en milímetros, país de origen, sistema de unidades y catálogo completo.",
  ja: "収録している全パワーラックメーカーの支柱ミリ規格・原産国・標準単位系・シリーズおよびアタッチメント収録数の一覧です。",
  zh: "汇总全站收录的所有深蹲架品牌，展示各品牌产地国、原生公英制体系、立柱系列数量与配件生态覆盖。",
};

export function BrandsIndexView({ locale }: BrandsIndexViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const brands = getAllBrands();

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.brands, routePath: "/brands/" },
  ];

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <header className="mb-6 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{copy.common.brands}</h1>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {String(brands.length)} {copy.common.brandsCount}
          </span>
        </div>
        <p className="max-w-3xl text-[15px] leading-[22px] text-muted-foreground">{INTRO_BY_LOCALE[locale]}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brands.map((brand) => {
          const series = getSeriesByBrand(brand.slug);
          const models = getModelsByBrand(brand.slug);
          const attachments = getAttachmentsByBrand(brand.slug);
          const countryName = copy.countriesMap[brand.country_code] ?? brand.country_code;

          return (
            <Link key={brand.slug} href={translator.path(`/brands/${brand.slug}/`)} className="group block">
              <Card className="flex h-full flex-col justify-between py-4 transition-colors group-hover:border-foreground">
                <CardContent className="space-y-3 px-4 sm:px-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg leading-6 font-bold text-foreground group-hover:underline">
                        {brand.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {countryName} ({brand.country_code})
                      </p>
                    </div>
                    <Badge variant={brand.default_unit_system === "metric" ? "dimension" : "secondary"}>
                      {brand.default_unit_system === "metric" ? "mm / kg" : "in / lb"}
                    </Badge>
                  </div>

                  {brand.summary !== undefined ? (
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{brand.summary}</p>
                  ) : null}

                  <div className="flex flex-wrap gap-1.5">
                    {brand.regions.map((region) => (
                      <Badge key={region} variant="outline" className="text-[11px]">
                        {region}
                      </Badge>
                    ))}
                  </div>
                </CardContent>

                <div className="mt-4 flex items-center justify-between border-t border-border px-4 pt-3 text-xs text-muted-foreground tabular-nums sm:px-5">
                  <span>
                    {String(series.length)} {copy.common.seriesCount} · {String(models.length)}{" "}
                    {copy.common.modelsCount} · {String(attachments.length)} {copy.common.attachmentsCount}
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
