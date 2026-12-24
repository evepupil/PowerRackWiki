import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import type { Attachment, Locale, RackModel } from "@powerrack/catalog";

import {
  BrandAvatar,
  getCatalogCopy,
  hasRealProductImage,
  ImageStrip,
  resolveBrandMarks,
  resolveProductImage,
  type ImageStripItem,
} from "@/components/catalog";
import { getAttachmentsByBrand, getCountriesSummary, getModelsByBrand } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface BrandsIndexViewProps {
  readonly locale: Locale;
}

const BRAND_NOUN: Record<Locale, { readonly racks: string; readonly attachments: string }> = {
  en: { racks: "racks", attachments: "attachments" },
  de: { racks: "Racks", attachments: "Zubehör" },
  fr: { racks: "racks", attachments: "accessoires" },
  es: { racks: "racks", attachments: "accesorios" },
  ja: { racks: "ラック", attachments: "パーツ" },
  zh: { racks: "款架子", attachments: "款配件" },
};

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function selectBrandShowcase(models: readonly RackModel[], attachments: readonly Attachment[]): ImageStripItem[] {
  const sortedModels = [...models].sort((a, b) => (hasRealProductImage(b) ? 1 : 0) - (hasRealProductImage(a) ? 1 : 0));
  const items: ImageStripItem[] = sortedModels.slice(0, 3).map((m) => ({
    key: `rack:${m.slug}`,
    image: resolveProductImage(m),
    fallbackKind: "rack" as const,
    fallbackStructureType: m.structure_type,
  }));

  if (items.length < 3) {
    const sortedAtts = [...attachments].sort(
      (a, b) => (hasRealProductImage(b) ? 1 : 0) - (hasRealProductImage(a) ? 1 : 0),
    );
    for (const att of sortedAtts) {
      if (items.length >= 3) break;
      items.push({
        key: `att:${att.slug}`,
        image: resolveProductImage(att),
        fallbackKind: "attachment" as const,
        fallbackAttachmentCategory: att.category,
      });
    }
  }

  return items;
}

export function BrandsIndexView({ locale }: BrandsIndexViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const nouns = BRAND_NOUN[locale];
  const countries = getCountriesSummary();

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.brands, routePath: "/brands/" },
  ];

  return (
    <div className="space-y-10">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header>
          <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
            {copy.common.brands}
          </h1>
        </header>
      </div>

      {/* Brands grouped by country (largest count first, clickable country heading with chevron) */}
      <div className="space-y-10">
        {countries.map((country) => {
          const countryName = copy.countriesMap[country.code] ?? country.code;
          const sortedBrands = [...country.brands].sort(
            (a, b) => getModelsByBrand(b.slug).length - getModelsByBrand(a.slug).length || a.name.localeCompare(b.name),
          );

          return (
            <section key={country.code} aria-labelledby={`country-brands-${country.code}`}>
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2
                  id={`country-brands-${country.code}`}
                  className="font-heading text-xl font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
                >
                  <Link
                    href={translator.path(`/countries/${country.code.toLowerCase()}/`)}
                    className="group inline-flex items-center gap-1 rounded-md"
                  >
                    <span>{countryName}</span>
                    <ChevronRightIcon
                      className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                  </Link>
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {sortedBrands.map((brand) => {
                  const models = getModelsByBrand(brand.slug);
                  const attachments = getAttachmentsByBrand(brand.slug);
                  const { iconMark } = resolveBrandMarks(brand);
                  const showcase = selectBrandShowcase(models, attachments);
                  const domain = extractDomain(brand.website_url);

                  return (
                    <article key={brand.slug} className="group relative">
                      <ImageStrip items={showcase} />
                      <div className="mt-3 flex items-center gap-2.5">
                        <BrandAvatar name={brand.name} icon={iconMark} size="sm" />
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[15px] leading-5 font-medium text-foreground">
                            <Link
                              href={translator.path(`/brands/${brand.slug}/`)}
                              className="after:absolute after:inset-0 after:rounded-xl"
                            >
                              {brand.name}
                            </Link>
                          </h3>
                          <p className="truncate text-xs leading-4 text-muted-foreground tabular-nums">
                            {String(models.length)} {nouns.racks} · {String(attachments.length)} {nouns.attachments} ·{" "}
                            {domain}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
