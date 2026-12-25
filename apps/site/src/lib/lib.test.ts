import { describe, expect, it } from "vitest";
import { LOCALES } from "@powerrack/catalog";

import { getAllBrands as getCatalogBrands, getModelBySlug as getCatalogModelBySlug } from "./catalog-data";
import {
  getAllBrands,
  getAttachmentsByBrand,
  getBrandBySlug,
  getCatalogCore,
  getCountriesSummary,
  getModelBySlug,
  getSeriesById,
  getSourcesForEntity,
  getVariantsByModel,
} from "./data";
import {
  formatHeightDimension,
  formatHoleSize,
  formatMsrp,
  formatRegionalPriceRange,
  formatToleranceDeltaMm,
  formatTubeCrossSection,
  formatWeightValue,
} from "./format";
import { detectLocaleFromPathname, getShellCopy, getTranslator, stripLocalePrefix, switchLocalePath } from "./i18n";
import { getAllRetailers } from "./retailers-data";
import {
  buildAttachmentProductJsonLd,
  buildBreadcrumbJsonLd,
  buildDatasetJsonLd,
  buildPageMetadata,
  buildRackProductJsonLd,
  buildToolJsonLd,
  buildWebsiteJsonLd,
} from "./seo";

describe("site data & indexed accessors", () => {
  it("loads catalog-core and supports fast indexed lookups", () => {
    const core = getCatalogCore();
    expect(core.schema_version).toBe(1);
    expect(getAllBrands().length).toBeGreaterThanOrEqual(12);
    expect(getCatalogBrands().length).toBe(getAllBrands().length);
    expect(getCatalogModelBySlug("rogue-rm-4")?.series_id).toBe("rogue-monster");

    // Slim retailers module has expected regional channels without showcase domain leaks
    const retailers = getAllRetailers();
    expect(retailers.some((r) => r.id === "amazon-es")).toBe(true);
    expect(retailers.some((r) => r.id === "rep-uk" && r.regions.includes("UK"))).toBe(true);
    expect(retailers.some((r) => r.id === "rep-eu" && !r.regions.includes("UK"))).toBe(true);
    expect(retailers.find((r) => r.id === "megafitness-de")?.domains).not.toContain("atxfitness.com");
    expect(retailers.some((r) => r.id === "griffin-fitness-us")).toBe(true);
    expect(retailers.some((r) => r.id === "darko-lifting-us")).toBe(true);
    expect(retailers.some((r) => r.id === "gymreapers-us")).toBe(true);
    expect(retailers.some((r) => r.id === "abmat-us")).toBe(true);

    const rogue = getBrandBySlug("rogue-fitness");
    expect(rogue?.name).toBe("Rogue Fitness");

    const series = getSeriesById("rogue-monster");
    expect(series?.tube_front_mm).toBe(76.2);

    const rm4 = getModelBySlug("rogue-rm-4");
    expect(rm4?.series_id).toBe("rogue-monster");

    const variants = getVariantsByModel("rogue-rm-4");
    expect(variants.length).toBeGreaterThanOrEqual(1);

    const rogueAttachments = getAttachmentsByBrand("rogue-fitness");
    expect(rogueAttachments.length).toBeGreaterThanOrEqual(1);

    const sources = getSourcesForEntity("rack_series", "rogue-monster");
    expect(sources.length).toBeGreaterThanOrEqual(1);

    const countries = getCountriesSummary();
    expect(countries.length).toBeGreaterThanOrEqual(3);
  });
});

describe("i18n & locale routing", () => {
  it("resolves translators for all 6 locales and forbids 'App' in shell copy", () => {
    for (const locale of LOCALES) {
      const tr = getTranslator(locale);
      expect(tr.t("site.name")).toBe("PowerRackWiki");
      expect(tr.t("compat.matches", { count: 3 })).toContain("3");

      const shellCopy = getShellCopy(locale);
      expect(shellCopy.amazonAssociateDisclosure.length).toBeGreaterThan(10);
      for (const value of Object.values(shellCopy)) {
        expect(value).not.toMatch(/\bApp\b/);
      }
    }
  });

  it("switches localized routes cleanly while preserving subpaths", () => {
    expect(stripLocalePrefix("/de/racks/rogue-rm-4/")).toBe("/racks/rogue-rm-4/");
    expect(stripLocalePrefix("/racks/rogue-rm-4/")).toBe("/racks/rogue-rm-4/");
    expect(detectLocaleFromPathname("/ja/compatibility/")).toBe("ja");
    expect(detectLocaleFromPathname("/compatibility/")).toBe("en");
    expect(switchLocalePath("/racks/rogue-rm-4/", "de")).toBe("/de/racks/rogue-rm-4/");
    expect(switchLocalePath("/de/racks/rogue-rm-4/", "en")).toBe("/racks/rogue-rm-4/");
    expect(switchLocalePath("/zh/", "fr")).toBe("/fr/");
  });
});

describe("unit formatting", () => {
  it("formats lengths, tubes, holes, weight, MSRP, and tolerance deltas accurately", () => {
    expect(formatTubeCrossSection(76.2, 76.2, "imperial")).toBe('3" × 3" (76.2 mm)');
    expect(formatTubeCrossSection(75, 75, "metric")).toBe("75 × 75 mm");
    expect(formatTubeCrossSection(75, 75, "imperial", '3"x3" (75mm)')).toBe('3"x3" (75 × 75 mm)');
    expect(formatHoleSize(15.875, "imperial")).toBe('5/8"');
    expect(formatHoleSize(21, "metric")).toBe("21 mm");
    expect(formatHeightDimension(2292.35, "imperial")).toContain("90.3");
    expect(formatHeightDimension(2292.35, "metric")).toContain("2292 mm");
    expect(formatWeightValue(453.59, "imperial")).toBe("1000 lb");
    expect(formatWeightValue(453.59, "metric")).toBe("453.6 kg");
    expect(formatMsrp(139500, "USD", "en")).toBe("$1,395");
    const euConverted = formatRegionalPriceRange(183000, 191000, "USD", "EU", "de");
    expect(euConverted?.isConverted).toBe(true);
    expect(euConverted?.targetCurrency).toBe("EUR");
    expect(euConverted?.formatted).toContain("€");
    const naNative = formatRegionalPriceRange(183000, 191000, "USD", "NA", "en");
    expect(naNative?.isConverted).toBe(false);
    expect(naNative?.formatted).toBe("$1,830 – $1,910");
    expect(formatToleranceDeltaMm(1.2)).toBe("+1.20 mm");
    expect(formatToleranceDeltaMm(-0.5, "imperial")).toBe('-0.020" (-0.50 mm)');
  });
});

describe("SEO metadata & JSON-LD", () => {
  it("generates complete 6-locale hreflang alternates and valid JSON-LD graphs", () => {
    const meta = buildPageMetadata({
      locale: "de",
      routePath: "/racks/rogue-rm-4/",
      title: "Rogue RM-4",
      description: "Technische Daten für Rogue RM-4.",
    });

    // Title passed to Next.js layout template must NOT pre-append "| PowerRackWiki" (prevents double suffix)
    expect(meta.title).toBe("Rogue RM-4");
    expect(meta.openGraph?.title).toBe("Rogue RM-4 | PowerRackWiki");

    const absMeta = buildPageMetadata({
      locale: "en",
      routePath: "/",
      title: "PowerRackWiki — Power Rack Reference",
      description: "Reference",
      absoluteTitle: true,
    });
    expect(absMeta.title).toEqual({ absolute: "PowerRackWiki — Power Rack Reference" });

    expect(meta.alternates?.canonical).toBe("https://powerrackwiki.com/de/racks/rogue-rm-4/");
    const languages = meta.alternates?.languages as Record<string, string> | undefined;
    expect(languages?.en).toBe("https://powerrackwiki.com/racks/rogue-rm-4/");
    expect(languages?.de).toBe("https://powerrackwiki.com/de/racks/rogue-rm-4/");
    expect(languages?.["x-default"]).toBe("https://powerrackwiki.com/racks/rogue-rm-4/");

    expect(buildWebsiteJsonLd("en")["@type"]).toBe("WebSite");
    expect(
      buildBreadcrumbJsonLd("en", [
        { name: "Home", routePath: "/" },
        { name: "Racks", routePath: "/racks/" },
      ])["@type"],
    ).toBe("BreadcrumbList");

    const core = getCatalogCore();
    expect(buildDatasetJsonLd("en", core)["@type"]).toBe("Dataset");
    expect(
      buildToolJsonLd("en", {
        name: "Compatibility Matrix",
        description: "Check upright and pin compatibility",
        routePath: "/compatibility/",
        featureList: ["One-way tolerance math"],
      })["@type"],
    ).toBe("WebApplication");

    const model = getModelBySlug("rogue-rm-4");
    const brand = getBrandBySlug("rogue-fitness");
    const series = getSeriesById("rogue-monster");
    const variants = getVariantsByModel("rogue-rm-4");
    expect(model && brand && series).toBeTruthy();
    if (model && brand && series) {
      expect(buildRackProductJsonLd("en", { model, brand, series, variants })["@type"]).toBe("Product");
    }

    const attachment = getAttachmentsByBrand("rogue-fitness")[0];
    expect(attachment && brand).toBeTruthy();
    if (attachment && brand) {
      expect(buildAttachmentProductJsonLd("en", { attachment, brand })["@type"]).toBe("Product");
    }
  });
});
