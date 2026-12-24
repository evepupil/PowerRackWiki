import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  LOCALES,
  buildCanonicalUrl,
  buildHreflangLinks,
  normalizeRoutePath,
  type CatalogCoreBundle,
  type Locale,
} from "@powerrack/catalog";
import type { SiteContentBundle } from "./export-catalog.js";
import type { SitemapEntry } from "./indexnow.js";

export interface SiteRouteSpec {
  readonly routePath: string;
  readonly lastmod: string;
}

export interface BuildSitemapOptions {
  readonly bundle: CatalogCoreBundle;
  readonly siteContent: SiteContentBundle;
  readonly siteUrl?: string;
  readonly locales?: readonly Locale[];
}

export interface BuildSitemapResult {
  readonly xml: string;
  readonly routeSpecs: readonly SiteRouteSpec[];
  readonly entries: readonly SitemapEntry[];
  readonly urls: readonly string[];
}

export interface WriteSitemapOptions extends BuildSitemapOptions {
  readonly outFilePath: string;
}

export interface WriteSitemapResult extends BuildSitemapResult {
  readonly outFilePath: string;
}

const STATIC_CORE_ROUTES = [
  "/",
  "/compatibility/",
  "/space-simulator/",
  "/racks/",
  "/attachments/",
  "/compare/",
  "/brands/",
  "/countries/",
  "/guides/",
  "/glossary/",
  "/data/",
  "/about/",
  "/contact/",
  "/disclosure/",
  "/disclaimer/",
  "/privacy/",
] as const;

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeIsoDate(raw: string | undefined, fallback: string): string {
  if (raw !== undefined && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  return fallback;
}

function maxDate(dates: readonly (string | undefined)[], fallback: string): string {
  let best = "";
  for (const raw of dates) {
    if (raw === undefined) {
      continue;
    }
    const normalized = normalizeIsoDate(raw, "");
    if (normalized !== "" && normalized > best) {
      best = normalized;
    }
  }
  return best !== "" ? best : fallback;
}

/**
 * 收集全站全部静态规范路由（不含语言前缀），并为每条路由计算真实的实体核验日期 `lastmod`。
 */
export function collectSiteRouteSpecs(bundle: CatalogCoreBundle, siteContent: SiteContentBundle): SiteRouteSpec[] {
  const generatedFallback = normalizeIsoDate(bundle.generated_at, "2026-12-24");

  const allDates: string[] = [
    ...bundle.brands.map((b) => b.last_verified_at),
    ...bundle.rack_series.map((s) => s.last_verified_at),
    ...bundle.rack_models.map((m) => m.last_verified_at),
    ...bundle.rack_variants.map((v) => v.last_verified_at),
    ...bundle.attachments.map((a) => a.last_verified_at),
    ...bundle.compatibility_overrides.map((o) => o.last_verified_at),
  ];
  const catalogLatest = maxDate(allDates, generatedFallback);

  const seriesDateById = new Map<string, string>(
    bundle.rack_series.map((s) => [s.id, normalizeIsoDate(s.last_verified_at, catalogLatest)]),
  );

  const variantsLatestByModel = new Map<string, string>();
  for (const variant of bundle.rack_variants) {
    const date = normalizeIsoDate(variant.last_verified_at, catalogLatest);
    const prev = variantsLatestByModel.get(variant.model_slug);
    if (prev === undefined || date > prev) {
      variantsLatestByModel.set(variant.model_slug, date);
    }
  }

  const modelDateBySlug = new Map<string, string>();
  for (const model of bundle.rack_models) {
    const date = maxDate(
      [model.last_verified_at, seriesDateById.get(model.series_id), variantsLatestByModel.get(model.slug)],
      catalogLatest,
    );
    modelDateBySlug.set(model.slug, date);
  }

  const attachmentDateBySlug = new Map<string, string>();
  for (const attachment of bundle.attachments) {
    attachmentDateBySlug.set(attachment.slug, normalizeIsoDate(attachment.last_verified_at, catalogLatest));
  }

  const racksLatest = maxDate([...modelDateBySlug.values()], catalogLatest);
  const attachmentsLatest = maxDate([...attachmentDateBySlug.values()], catalogLatest);

  const byRoute = new Map<string, string>();
  const register = (routePath: string, lastmod: string): void => {
    const normalized = normalizeRoutePath(routePath);
    const prev = byRoute.get(normalized);
    if (prev === undefined || lastmod > prev) {
      byRoute.set(normalized, lastmod);
    }
  };

  for (const staticRoute of STATIC_CORE_ROUTES) {
    if (staticRoute === "/racks/") {
      register(staticRoute, racksLatest);
    } else if (staticRoute === "/attachments/") {
      register(staticRoute, attachmentsLatest);
    } else {
      register(staticRoute, catalogLatest);
    }
  }

  // Rack model detail pages
  for (const model of bundle.rack_models) {
    register(`/racks/${model.slug}/`, modelDateBySlug.get(model.slug) ?? catalogLatest);
  }

  // Attachment detail pages
  for (const attachment of bundle.attachments) {
    register(`/attachments/${attachment.slug}/`, attachmentDateBySlug.get(attachment.slug) ?? catalogLatest);
  }

  // Whitelisted active /vs/[pair] pages
  for (const pair of siteContent.curated_vs) {
    if (pair.entity_type === "rack_model") {
      if (modelDateBySlug.has(pair.left_slug) && modelDateBySlug.has(pair.right_slug)) {
        const pairDate = maxDate(
          [modelDateBySlug.get(pair.left_slug), modelDateBySlug.get(pair.right_slug)],
          catalogLatest,
        );
        register(`/vs/${pair.pair_slug}/`, pairDate);
      }
    } else if (attachmentDateBySlug.has(pair.left_slug) && attachmentDateBySlug.has(pair.right_slug)) {
      const pairDate = maxDate(
        [attachmentDateBySlug.get(pair.left_slug), attachmentDateBySlug.get(pair.right_slug)],
        catalogLatest,
      );
      register(`/vs/${pair.pair_slug}/`, pairDate);
    }
  }

  // Brand detail pages & country hub pages
  const countryDates = new Map<string, string>();
  for (const brand of bundle.brands) {
    const brandModelDates = bundle.rack_models
      .filter((m) => m.brand_slug === brand.slug)
      .map((m) => modelDateBySlug.get(m.slug));
    const brandAttachmentDates = bundle.attachments
      .filter((a) => a.brand_slug === brand.slug)
      .map((a) => attachmentDateBySlug.get(a.slug));
    const brandDate = maxDate([brand.last_verified_at, ...brandModelDates, ...brandAttachmentDates], catalogLatest);
    register(`/brands/${brand.slug}/`, brandDate);

    const countryCodeLower = brand.country_code.toLowerCase();
    const prevCountryDate = countryDates.get(countryCodeLower);
    if (prevCountryDate === undefined || brandDate > prevCountryDate) {
      countryDates.set(countryCodeLower, brandDate);
    }
  }

  for (const [countryCode, countryDate] of countryDates.entries()) {
    register(`/countries/${countryCode}/`, countryDate);
  }

  // Technical guide pages
  for (const guide of siteContent.guides) {
    const relatedDates = [
      ...guide.related_rack_slugs.map((slug) => modelDateBySlug.get(slug)),
      ...guide.related_attachment_slugs.map((slug) => attachmentDateBySlug.get(slug)),
    ];
    register(`/guides/${guide.slug}/`, maxDate(relatedDates, catalogLatest));
  }

  return [...byRoute.entries()]
    .map(([routePath, lastmod]) => ({ routePath, lastmod }))
    .sort((a, b) => {
      if (a.routePath === "/") return -1;
      if (b.routePath === "/") return 1;
      return a.routePath.localeCompare(b.routePath);
    });
}

/**
 * 生成带完整 6 语言 `xhtml:link`（`en/de/fr/es/ja/zh` + `x-default`）与真实 `lastmod` 的 `sitemap.xml`。
 */
export function buildMultilingualSitemapXml(options: BuildSitemapOptions): BuildSitemapResult {
  const origin = (options.siteUrl ?? options.siteContent.site.siteUrl).trim().replace(/\/+$/, "");
  const locales = options.locales ?? LOCALES;
  const routeSpecs = collectSiteRouteSpecs(options.bundle, options.siteContent);

  const entries: SitemapEntry[] = [];
  const urlBlocks: string[] = [];

  for (const spec of routeSpecs) {
    const hreflangLinks = buildHreflangLinks(origin, spec.routePath);
    const alternateXmlLines = hreflangLinks.map(
      (link) =>
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(link.hreflang)}" href="${escapeXml(link.href)}" />`,
    );

    for (const locale of locales) {
      const locUrl = buildCanonicalUrl(origin, locale, spec.routePath);
      entries.push({ url: locUrl, lastmod: spec.lastmod });
      urlBlocks.push(
        [
          "  <url>",
          `    <loc>${escapeXml(locUrl)}</loc>`,
          `    <lastmod>${escapeXml(spec.lastmod)}</lastmod>`,
          ...alternateXmlLines,
          "  </url>",
        ].join("\n"),
      );
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urlBlocks,
    "</urlset>",
    "",
  ].join("\n");

  return {
    xml,
    routeSpecs,
    entries,
    urls: entries.map((e) => e.url),
  };
}

export async function writeSitemapXml(options: WriteSitemapOptions): Promise<WriteSitemapResult> {
  const result = buildMultilingualSitemapXml(options);
  const outFilePath = resolve(options.outFilePath);
  await mkdir(dirname(outFilePath), { recursive: true });
  await writeFile(outFilePath, result.xml, "utf8");
  return {
    ...result,
    outFilePath,
  };
}

export function resolveDefaultSitemapPath(outPublicDir: string): string {
  return join(resolve(outPublicDir), "sitemap.xml");
}
