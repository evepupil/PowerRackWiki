import type { Brand, Locale, RackModel } from "@powerrack/catalog";

import {
  CountryCard,
  getCatalogCopy,
  hasRealProductImage,
  resolveProductImage,
  type ImageStripItem,
} from "@/components/catalog";
import { getCountriesSummary, getModelsByBrand } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface CountriesIndexViewProps {
  readonly locale: Locale;
}

const RACKS_UNIT: Record<Locale, string> = {
  en: "racks",
  de: "Racks",
  fr: "racks",
  es: "racks",
  ja: "ラック",
  zh: "款架子",
};

function selectCountryShowcase(brands: readonly Brand[]): ImageStripItem[] {
  const chosen: RackModel[] = [];
  const usedSlugs = new Set<string>();

  for (const brand of brands) {
    if (chosen.length >= 3) break;
    const models = [...getModelsByBrand(brand.slug)].sort(
      (a, b) => (hasRealProductImage(b) ? 1 : 0) - (hasRealProductImage(a) ? 1 : 0),
    );
    const candidate = models.find((m) => !usedSlugs.has(m.slug));
    if (candidate !== undefined) {
      chosen.push(candidate);
      usedSlugs.add(candidate.slug);
    }
  }

  if (chosen.length < 3) {
    const pool = brands
      .flatMap((brand) => getModelsByBrand(brand.slug).filter((m) => !usedSlugs.has(m.slug)))
      .sort((a, b) => (hasRealProductImage(b) ? 1 : 0) - (hasRealProductImage(a) ? 1 : 0));
    for (const model of pool) {
      if (chosen.length >= 3) break;
      chosen.push(model);
      usedSlugs.add(model.slug);
    }
  }

  return chosen.map((model) => ({
    key: model.slug,
    image: resolveProductImage(model),
    fallbackKind: "rack" as const,
    fallbackStructureType: model.structure_type,
  }));
}

export function CountriesIndexView({ locale }: CountriesIndexViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const countries = getCountriesSummary();

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.countries, routePath: "/countries/" },
  ];

  return (
    <div className="space-y-6">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header>
          <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
            {copy.common.countries}
          </h1>
        </header>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
        {countries.map((summary) => {
          const countryName = copy.countriesMap[summary.code] ?? summary.code;
          const brandList = summary.brands.map((b) => b.name).join(", ");
          const showcase = selectCountryShowcase(summary.brands);
          return (
            <CountryCard
              key={summary.code}
              href={translator.path(`/countries/${summary.code.toLowerCase()}/`)}
              name={countryName}
              summaryLine={`${String(summary.modelCount)} ${RACKS_UNIT[locale]} · ${brandList}`}
              showcase={showcase}
            />
          );
        })}
      </div>
    </div>
  );
}
