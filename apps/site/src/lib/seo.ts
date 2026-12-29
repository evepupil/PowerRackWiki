import type { Metadata } from "next";
import {
  buildCanonicalUrl,
  buildHreflangLinks,
  formatBrandProductName,
  LOCALE_REGISTRY,
  LOCALES,
  type Attachment,
  type Brand,
  type CatalogCoreBundle,
  type Locale,
  type RackModel,
  type RackSeries,
  type RackVariant,
} from "@powerrack/catalog";

import { getSiteConfig } from "./data";
import { getTranslator } from "./i18n";

const OG_LOCALE_BY_LOCALE: Record<Locale, string> = {
  en: "en_US",
  de: "de_DE",
  fr: "fr_FR",
  es: "es_ES",
  ja: "ja_JP",
  zh: "zh_CN",
};

export interface PageMetadataInput {
  readonly locale: Locale;
  /** 语言无关的站内规范路径，如 "/racks/rogue-rm-4/" 或 "/" */
  readonly routePath: string;
  readonly title: string;
  readonly description: string;
  readonly absoluteTitle?: boolean | undefined;
  readonly ogType?: "website" | "article" | undefined;
  readonly ogImagePath?: string | undefined;
  readonly ogImageAlt?: string | undefined;
  readonly noindex?: boolean | undefined;
}

export interface BreadcrumbItem {
  readonly name: string;
  readonly routePath: string;
}

export interface ToolJsonLdInput {
  readonly name: string;
  readonly description: string;
  readonly routePath: string;
  readonly featureList: readonly string[];
}

function getSiteOrigin(): string {
  return getSiteConfig().siteUrl.replace(/\/+$/g, "");
}

export function toAbsoluteSiteUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("https://") || pathOrUrl.startsWith("http://")) {
    return pathOrUrl;
  }
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${getSiteOrigin()}${normalized}`;
}

/**
 * 为任意六语言页面生成完整 Next.js Metadata（含 6 语言 alternates.languages + x-default + canonical + OpenGraph）。
 */
export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const site = getSiteConfig();
  const siteUrl = getSiteOrigin();
  const canonicalUrl = buildCanonicalUrl(siteUrl, input.locale, input.routePath);
  const hreflangEntries = buildHreflangLinks(siteUrl, input.routePath);

  const languages: Record<string, string> = {};
  for (const entry of hreflangEntries) {
    languages[entry.hreflang] = entry.href;
  }

  const suffix = ` | ${site.siteName}`;
  const cleanedTitle = input.title.endsWith(suffix) ? input.title.slice(0, -suffix.length) : input.title;
  const fullTitle = input.absoluteTitle === true ? input.title : `${cleanedTitle}${suffix}`;
  const ogLocale = OG_LOCALE_BY_LOCALE[input.locale];
  const alternateOgLocales = LOCALES.filter((code) => code !== input.locale).map((code) => OG_LOCALE_BY_LOCALE[code]);

  const images =
    input.ogImagePath !== undefined
      ? [
          {
            url: toAbsoluteSiteUrl(input.ogImagePath),
            alt: input.ogImageAlt ?? cleanedTitle,
          },
        ]
      : undefined;

  return {
    // 布局已声明 title.template = `%s | ${site.siteName}`；此处仅传未拼接站名的页面标题，彻底消除双重拼接
    title: input.absoluteTitle === true ? { absolute: input.title } : cleanedTitle,
    description: input.description,
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    ...(input.noindex === true ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: input.ogType ?? "website",
      locale: ogLocale,
      alternateLocale: alternateOgLocales,
      siteName: site.siteName,
      title: fullTitle,
      description: input.description,
      url: canonicalUrl,
      ...(images !== undefined ? { images } : {}),
    },
    twitter: {
      card: images !== undefined ? "summary_large_image" : "summary",
      title: fullTitle,
      description: input.description,
      ...(images !== undefined ? { images: images.map((img) => img.url) } : {}),
    },
  };
}

export function buildWebsiteJsonLd(locale: Locale): Record<string, unknown> {
  const site = getSiteConfig();
  const siteUrl = getSiteOrigin();
  const t = getTranslator(locale);
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.siteName,
    url: buildCanonicalUrl(siteUrl, locale, "/"),
    description: t.t("site.tagline"),
    inLanguage: LOCALE_REGISTRY[locale].htmlLang,
  };
}

export function buildBreadcrumbJsonLd(locale: Locale, items: readonly BreadcrumbItem[]): Record<string, unknown> {
  const siteUrl = getSiteOrigin();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: buildCanonicalUrl(siteUrl, locale, item.routePath),
    })),
  };
}

export function buildRackProductJsonLd(
  locale: Locale,
  input: {
    readonly model: RackModel;
    readonly brand: Brand;
    readonly series: RackSeries;
    readonly variants: readonly RackVariant[];
  },
): Record<string, unknown> {
  const siteUrl = getSiteOrigin();
  const pageUrl = buildCanonicalUrl(siteUrl, locale, `/racks/${input.model.slug}/`);
  const pricedVariants = input.variants.filter((v) => v.msrp_cents !== null);
  const firstPriced = pricedVariants[0];

  let offers: Record<string, unknown> | undefined;
  if (firstPriced !== undefined) {
    const currency = firstPriced.currency;
    const sameCurrency = pricedVariants.filter((v) => v.currency === currency);
    const prices = sameCurrency.map((v) => (v.msrp_cents ?? 0) / 100);
    const lowPrice = Math.min(...prices);
    const highPrice = Math.max(...prices);
    offers =
      sameCurrency.length > 1 && lowPrice !== highPrice
        ? {
            "@type": "AggregateOffer",
            priceCurrency: currency,
            lowPrice: lowPrice.toFixed(2),
            highPrice: highPrice.toFixed(2),
            offerCount: sameCurrency.length,
            url: firstPriced.product_url,
          }
        : {
            "@type": "Offer",
            priceCurrency: currency,
            price: lowPrice.toFixed(2),
            url: firstPriced.product_url,
            availability:
              input.model.availability === "discontinued"
                ? "https://schema.org/Discontinued"
                : "https://schema.org/InStock",
          };
  }

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: formatBrandProductName(input.brand.name, input.model.name),
    brand: {
      "@type": "Brand",
      name: input.brand.name,
    },
    category: "Power Rack",
    url: pageUrl,
    ...(input.model.image_public_path !== null && input.model.image_public_path !== undefined
      ? { image: toAbsoluteSiteUrl(input.model.image_public_path) }
      : {}),
    ...(input.model.summary_fact !== undefined ? { description: input.model.summary_fact } : {}),
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Upright Cross-Section",
        value: `${String(input.series.tube_front_mm)} x ${String(input.series.tube_side_mm)} mm`,
      },
      {
        "@type": "PropertyValue",
        name: "Hole Diameter",
        value: `${String(input.series.hole_diameter_mm)} mm`,
      },
      {
        "@type": "PropertyValue",
        name: "Hole Spacing",
        value: `${String(input.series.hole_spacing_main_mm)} mm`,
      },
    ],
    ...(offers !== undefined ? { offers } : {}),
  };
}

export function buildAttachmentProductJsonLd(
  locale: Locale,
  input: {
    readonly attachment: Attachment;
    readonly brand: Brand;
  },
): Record<string, unknown> {
  const siteUrl = getSiteOrigin();
  const pageUrl = buildCanonicalUrl(siteUrl, locale, `/attachments/${input.attachment.slug}/`);
  const offers =
    input.attachment.msrp_cents !== null
      ? {
          "@type": "Offer",
          priceCurrency: input.attachment.currency,
          price: (input.attachment.msrp_cents / 100).toFixed(2),
          url: input.attachment.product_url,
          availability:
            input.attachment.availability === "discontinued"
              ? "https://schema.org/Discontinued"
              : "https://schema.org/InStock",
        }
      : undefined;

  const additionalProperty: Record<string, unknown>[] = [
    {
      "@type": "PropertyValue",
      name: "Mount Type",
      value: input.attachment.mount_type,
    },
  ];
  if (input.attachment.pin_diameter_mm !== null) {
    additionalProperty.push({
      "@type": "PropertyValue",
      name: "Pin Diameter",
      value: `${String(input.attachment.pin_diameter_mm)} mm`,
    });
  }
  if (input.attachment.target_tube_front_mm !== null && input.attachment.target_tube_side_mm !== null) {
    additionalProperty.push({
      "@type": "PropertyValue",
      name: "Target Upright",
      value: `${String(input.attachment.target_tube_front_mm)} x ${String(input.attachment.target_tube_side_mm)} mm`,
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: formatBrandProductName(input.brand.name, input.attachment.name),
    brand: {
      "@type": "Brand",
      name: input.brand.name,
    },
    category: `Power Rack Attachment (${input.attachment.category})`,
    url: pageUrl,
    ...(input.attachment.image_public_path !== null && input.attachment.image_public_path !== undefined
      ? { image: toAbsoluteSiteUrl(input.attachment.image_public_path) }
      : {}),
    additionalProperty,
    ...(offers !== undefined ? { offers } : {}),
  };
}

export function buildDatasetJsonLd(locale: Locale, catalog: CatalogCoreBundle): Record<string, unknown> {
  const site = getSiteConfig();
  const siteUrl = getSiteOrigin();

  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${site.siteName} Open Power Rack & Attachment Specification Dataset`,
    description: `Normalized millimeter-accurate specifications for ${String(catalog.rack_models.length)} power racks, ${String(catalog.attachments.length)} attachments, and ${String(catalog.compatibility_overrides.length)} caliper-verified compatibility records across ${String(catalog.brands.length)} brands.`,
    url: buildCanonicalUrl(siteUrl, locale, "/data/"),
    inLanguage: LOCALE_REGISTRY[locale].htmlLang,
    license: "https://opensource.org/licenses/MIT",
    isAccessibleForFree: true,
    dateModified: catalog.generated_at.slice(0, 10),
    creator: {
      "@type": "Organization",
      name: site.siteName,
      url: `${siteUrl}/`,
    },
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: `${siteUrl}/data/racks.csv`,
        name: "Power Racks & Upright Specs CSV",
      },
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: `${siteUrl}/data/attachments.csv`,
        name: "Rack Attachments & Pin Specs CSV",
      },
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: `${siteUrl}/data/compatibility-overrides.csv`,
        name: "Verified Cross-Brand Compatibility Overrides CSV",
      },
      {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: `${siteUrl}/data/power-rack-specs.json`,
        name: "Complete PowerRackWiki Specifications JSON",
      },
    ],
  };
}

export function buildToolJsonLd(locale: Locale, input: ToolJsonLdInput): Record<string, unknown> {
  const site = getSiteConfig();
  const siteUrl = getSiteOrigin();
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: input.name,
    url: buildCanonicalUrl(siteUrl, locale, input.routePath),
    inLanguage: LOCALE_REGISTRY[locale].htmlLang,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    description: input.description,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    featureList: [...input.featureList],
    publisher: {
      "@type": "Organization",
      name: site.siteName,
      url: `${siteUrl}/`,
    },
  };
}
