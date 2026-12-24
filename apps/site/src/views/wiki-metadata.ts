import type { Metadata } from "next";
import { LOCALES, type CountryCode, type Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import {
  getAttachmentBySlug,
  getBrandBySlug,
  getCountrySummaryByCode,
  getCuratedVsByPairSlug,
  getGuideBySlug,
  getModelBySlug,
  getSeriesById,
} from "@/lib/data";
import { getTranslator, isSupportedLocale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/seo";

import { getTrustPageDescription, getTrustPageTitle, type TrustPageSlug } from "./TrustPagesView";

export const LOCALIZED_LOCALES: readonly Locale[] = LOCALES.filter((l) => l !== "en");

export function resolveLocalizedLocale(rawLocale: string): Locale | null {
  if (rawLocale === "en") {
    return null;
  }
  return isSupportedLocale(rawLocale) ? rawLocale : null;
}

export function buildRacksIndexMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/racks/",
    title: copy.common.racks,
    description: `${copy.common.racks} — ${translator.t("site.tagline")}`,
  });
}

export function buildRackDetailMetadata(locale: Locale, slug: string): Metadata {
  const model = getModelBySlug(slug);
  if (model === undefined) {
    return buildRacksIndexMetadata(locale);
  }
  const brand = getBrandBySlug(model.brand_slug);
  const series = getSeriesById(model.series_id);
  const title = brand !== undefined ? `${brand.name} ${model.name}` : model.name;
  const specSummary =
    series !== undefined
      ? `${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm upright, ${String(series.hole_diameter_mm)} mm holes, ${String(series.hole_spacing_main_mm)} mm spacing.`
      : "";
  const description = model.summary_fact ?? `${title} specifications: ${specSummary}`;

  return buildPageMetadata({
    locale,
    routePath: `/racks/${model.slug}/`,
    title,
    description,
    ogImagePath: model.image_public_path ?? undefined,
    ogImageAlt: model.image_alt ?? title,
  });
}

export function buildAttachmentsIndexMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/attachments/",
    title: copy.common.attachments,
    description: `${copy.common.attachments} — ${translator.t("site.tagline")}`,
  });
}

export function buildAttachmentDetailMetadata(locale: Locale, slug: string): Metadata {
  const attachment = getAttachmentBySlug(slug);
  if (attachment === undefined) {
    return buildAttachmentsIndexMetadata(locale);
  }
  const brand = getBrandBySlug(attachment.brand_slug);
  const title = brand !== undefined ? `${brand.name} ${attachment.name}` : attachment.name;
  const copy = getCatalogCopy(locale);
  const pinStr = attachment.pin_diameter_mm !== null ? `${String(attachment.pin_diameter_mm)} mm pin` : "";
  const description =
    attachment.notes ??
    `${title} (${copy.attachmentCategories[attachment.category]}, ${copy.mountTypes[attachment.mount_type]}${pinStr ? `, ${pinStr}` : ""}).`;

  return buildPageMetadata({
    locale,
    routePath: `/attachments/${attachment.slug}/`,
    title,
    description,
    ogImagePath: attachment.image_public_path ?? undefined,
    ogImageAlt: attachment.image_alt ?? title,
  });
}

export function buildCompareMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  return buildPageMetadata({
    locale,
    routePath: "/compare/",
    title: copy.compare.title,
    description: copy.compare.subtitle,
  });
}

export function buildCuratedVsMetadata(locale: Locale, pairSlug: string): Metadata {
  const entry = getCuratedVsByPairSlug(pairSlug);
  if (entry === undefined) {
    return buildCompareMetadata(locale);
  }
  return buildPageMetadata({
    locale,
    routePath: `/vs/${entry.pair_slug}/`,
    title: entry.title,
    description: entry.highlight_reason,
  });
}

export function buildBrandsIndexMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/brands/",
    title: copy.common.brands,
    description: `${copy.common.brands} — ${translator.t("site.tagline")}`,
  });
}

export function buildBrandDetailMetadata(locale: Locale, slug: string): Metadata {
  const brand = getBrandBySlug(slug);
  if (brand === undefined) {
    return buildBrandsIndexMetadata(locale);
  }
  const copy = getCatalogCopy(locale);
  return buildPageMetadata({
    locale,
    routePath: `/brands/${brand.slug}/`,
    title: `${brand.name} — ${copy.common.racks} & ${copy.common.attachments}`,
    description:
      brand.summary ?? `${brand.name} power rack upright specifications, series, and compatible attachments.`,
  });
}

export function buildCountriesIndexMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/countries/",
    title: copy.common.countries,
    description: `${copy.common.countries} — ${translator.t("site.tagline")}`,
  });
}

export function buildCountryDetailMetadata(locale: Locale, rawCode: string): Metadata {
  const upper = rawCode.toUpperCase() as CountryCode;
  const summary = getCountrySummaryByCode(upper);
  if (summary === undefined) {
    return buildCountriesIndexMetadata(locale);
  }
  const copy = getCatalogCopy(locale);
  const countryName = copy.countriesMap[summary.code] ?? summary.code;
  return buildPageMetadata({
    locale,
    routePath: `/countries/${summary.code.toLowerCase()}/`,
    title: `${countryName} (${summary.code}) — ${copy.common.brands}`,
    description: `${countryName}: ${String(summary.brandCount)} ${copy.common.brandsCount}, ${String(summary.modelCount)} ${copy.common.modelsCount}, ${String(summary.attachmentCount)} ${copy.common.attachmentsCount}.`,
  });
}

export function buildGuidesIndexMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/guides/",
    title: copy.common.guides,
    description: `${copy.common.guides} — ${translator.t("site.tagline")}`,
  });
}

export function buildGuideDetailMetadata(locale: Locale, slug: string): Metadata {
  const guide = getGuideBySlug(slug);
  if (guide === undefined) {
    return buildGuidesIndexMetadata(locale);
  }
  return buildPageMetadata({
    locale,
    routePath: `/guides/${guide.slug}/`,
    title: guide.title,
    description: guide.summary,
    ogType: "article",
  });
}

export function buildGlossaryMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/glossary/",
    title: copy.common.glossary,
    description: `${copy.common.glossary} — ${translator.t("site.tagline")}`,
  });
}

export function buildOpenDataMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/data/",
    title: copy.common.openData,
    description: `${copy.common.openData} — ${translator.t("site.tagline")}`,
  });
}

export function buildTrustPageMetadata(locale: Locale, page: TrustPageSlug): Metadata {
  return buildPageMetadata({
    locale,
    routePath: `/${page}/`,
    title: getTrustPageTitle(locale, page),
    description: getTrustPageDescription(locale, page),
  });
}
