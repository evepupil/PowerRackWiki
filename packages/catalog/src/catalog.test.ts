import { describe, expect, it } from "vitest";
import {
  AttachmentSchema,
  BrandSchema,
  LOCALES,
  RackModelSchema,
  RackSeriesSchema,
  RackVariantSchema,
  auditTranslations,
  buildCanonicalUrl,
  buildHreflangLinks,
  buildLocalizedAttachmentFactSentence,
  buildLocalizedPath,
  buildLocalizedRackFactSentence,
  buildRackFactSentence,
  computeAllGenerationDiffs,
  computeAllModelPercentiles,
  createMessageFormatter,
  formatBrandProductName,
  formatHoleDiameter,
  formatLength,
  formatMmAsFractionInches,
  getDefaultUnitSystem,
  hasDuplicateBrandPrefix,
  hashSourceMessage,
  inchesToMm,
  isMissingField,
  isPresentField,
  kgToLb,
  lbToKg,
  missingField,
  mmToInches,
  normalizePriceCentsToUsd,
  parseFractionInchesToMm,
  parseRawLengthToMm,
  parseRawTubeSize,
  parseRawWeightToKg,
  parseSteelGauge,
  pickHighestPrioritySource,
  presentField,
  type Attachment,
  type Brand,
  type RackModel,
  type RackSeries,
  type RackVariant,
} from "./index";

describe("units conversion and raw text parsing", () => {
  it("never conflates true 3 inch (76.2mm) with metric 75mm", () => {
    const imperial = parseRawTubeSize('3"x3"');
    const metric = parseRawTubeSize("75x75mm");
    expect(imperial).not.toBeNull();
    expect(metric).not.toBeNull();
    expect(imperial?.front_mm).toBe(76.2);
    expect(imperial?.side_mm).toBe(76.2);
    expect(metric?.front_mm).toBe(75);
    expect(metric?.side_mm).toBe(75);
    expect(imperial?.front_mm).not.toBe(metric?.front_mm);
  });

  it("parses exact fractional inches into exact decimal millimeters", () => {
    expect(parseFractionInchesToMm('5/8"')).toBe(15.875);
    expect(parseFractionInchesToMm('11/16"')).toBe(17.4625);
    expect(parseFractionInchesToMm('1"')).toBe(25.4);
    expect(parseFractionInchesToMm("3 in")).toBe(76.2);
    expect(parseRawLengthToMm("93 in")).toBe(2362.2);
    expect(parseRawLengthToMm("215 cm")).toBe(2150);
    expect(parseRawLengthToMm("7'9\"")).toBe(2362.2);
  });

  it("formats fractional inches, lengths, and weights accurately", () => {
    expect(formatMmAsFractionInches(15.875)).toBe('5/8"');
    expect(formatMmAsFractionInches(17.4625)).toBe('11/16"');
    expect(formatMmAsFractionInches(25.4)).toBe('1"');
    expect(formatHoleDiameter(21, "metric")).toBe("21 mm");
    expect(formatHoleDiameter(25.4, "imperial")).toBe('1"');
    expect(formatLength(76.2, "imperial", 1)).toBe('3"');
    expect(formatLength(75, "metric", 1)).toBe("75 mm");
    expect(inchesToMm(2)).toBe(50.8);
    expect(mmToInches(50.8, 2)).toBe(2);
    expect(kgToLb(453.59, 0)).toBe(1000);
    expect(lbToKg(1000, 2)).toBe(453.59);
  });

  it("parses steel gauges and weight ratings", () => {
    expect(parseSteelGauge("11-gauge")).toEqual({
      gauge: 11,
      label: "11-gauge",
      wall_thickness_mm: 3.04,
    });
    expect(parseRawWeightToKg("1,000 lbs")).toBe(453.59);
    expect(parseRawWeightToKg("600 kg")).toBe(600);
  });
});

describe("Zod entity schemas and physical boundary validation", () => {
  it("rejects invalid country codes, negative heights, missing generation, and bad widths", () => {
    const badBrand = BrandSchema.safeParse({
      slug: "bad-brand",
      name: "Bad",
      country_code: "ZZ",
      regions: ["NA"],
      default_unit_system: "imperial",
      ingest_mode: "manual_verified",
      website_url: "https://example.com",
      has_affiliate: false,
      last_verified_at: "2026-12-24",
    });
    expect(badBrand.success).toBe(false);

    const missingGeneration = RackSeriesSchema.safeParse({
      id: "rogue-monster",
      brand_slug: "rogue-fitness",
      name: "Monster Series",
      generation: "   ",
      tube_front_mm: 76.2,
      tube_side_mm: 76.2,
      tube_width_nominal: '3"×3"',
      hole_diameter_mm: 25.4,
      hole_diameter_nominal: '1"',
      hole_clearance_mm: 0.5,
      hole_spacing_main_mm: 50.8,
      hole_spacing_bench_mm: null,
      hole_faces: 4,
      has_keyhole_slots: false,
      keyhole_pin_mm: null,
      confidence: "official_spec",
      source_url: "https://www.roguefitness.com",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    });
    expect(missingGeneration.success).toBe(false);

    const badWidthModel = RackModelSchema.safeParse({
      slug: "bad-rack",
      series_id: "rogue-monster",
      brand_slug: "rogue-fitness",
      name: "Bad Rack",
      structure_type: "four_post",
      availability: "current",
      inside_width_mm: 1200,
      outside_width_mm: 1100,
      has_bottom_gusset: false,
      gusset_blocked_holes: 0,
      is_proprietary_frame: false,
      weight_capacity_kg: 453.59,
      anchor_required: false,
      confidence: "official_spec",
      source_url: "https://www.roguefitness.com",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    });
    expect(badWidthModel.success).toBe(false);

    const negativeHeightVariant = RackVariantSchema.safeParse({
      id: "bad-negative-height",
      model_slug: "rogue-rm-4",
      label: "Invalid Negative Height",
      height_mm: -200,
      height_nominal: '-8"',
      depth_mm: 1092.2,
      depth_nominal: '43"',
      colors: ["Black"],
      bundle_type: "rack_only",
      msrp_cents: 129900,
      currency: "USD",
      product_url: "https://www.roguefitness.com/rm-4",
      last_verified_at: "2026-12-24",
    });
    expect(negativeHeightVariant.success).toBe(false);

    const tooShortVariant = RackVariantSchema.safeParse({
      id: "bad-short-height",
      model_slug: "rogue-rm-4",
      label: "Below Min Height",
      height_mm: 900,
      height_nominal: '35"',
      depth_mm: 1092.2,
      depth_nominal: '43"',
      colors: ["Black"],
      bundle_type: "rack_only",
      msrp_cents: 129900,
      currency: "USD",
      product_url: "https://www.roguefitness.com/rm-4",
      last_verified_at: "2026-12-24",
    });
    expect(tooShortVariant.success).toBe(false);
  });

  it("blocks safety-critical attachments from allowing single-pin downgrade", () => {
    const result = AttachmentSchema.safeParse({
      slug: "bad-spotter",
      brand_slug: "rogue-fitness",
      name: "Bad Spotter",
      category: "spotter_arms",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 25.4,
      pin_count: 2,
      pin_center_span_mm: 152.4,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      target_inside_width_mm: null,
      requires_4_sided_holes: false,
      uhmw_lined: true,
      is_safety_critical: true,
      downgrade_single_pin_ok: true,
      weight_capacity_kg: 453.59,
      msrp_cents: 24500,
      currency: "USD",
      regions: ["NA"],
      product_url: "https://www.roguefitness.com/spotter",
      availability: "current",
      confidence: "official_spec",
      source_url: "https://www.roguefitness.com/spotter",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    });
    expect(result.success).toBe(false);
  });
});

describe("tri-state missing values and source priority", () => {
  it("preserves undisclosed, conflicting, and not_applicable states without silent nulling", () => {
    const undisclosed = missingField("undisclosed", { note: "Not listed in official PDF" });
    const notApplicable = missingField("not_applicable");
    const conflicting = missingField("conflicting", {
      conflict_sources: [
        { url: "https://a.example.com", kind: "official", checked_at: "2026-12-20" },
        { url: "https://b.example.com", kind: "caliper", checked_at: "2026-12-22" },
      ],
    });
    const present = presentField(
      76.2,
      "official_spec",
      { url: "https://roguefitness.com", kind: "official", checked_at: "2026-12-24" },
      '3"',
    );

    expect(isMissingField(undisclosed)).toBe(true);
    expect(undisclosed.reason).toBe("undisclosed");
    expect(notApplicable.reason).toBe("not_applicable");
    expect(conflicting.conflict_sources).toHaveLength(2);
    expect(isPresentField(present)).toBe(true);
    expect(present.value).toBe(76.2);
  });

  it("ranks official > caliper > retailer > community", () => {
    const best = pickHighestPrioritySource([
      { url: "https://reddit.com/r/homegym", kind: "community", checked_at: "2026-12-24" },
      { url: "https://caliper.example.com", kind: "caliper", checked_at: "2026-12-23" },
      { url: "https://official.example.com", kind: "official", checked_at: "2026-12-01" },
    ]);
    expect(best?.kind).toBe("official");
  });
});

describe("i18n locales, hreflang URLs, and ICU formatter", () => {
  it("maps default unit systems and builds trailing-slash hreflang URLs", () => {
    expect(LOCALES).toEqual(["en", "de", "fr", "es", "ja", "zh"]);
    expect(getDefaultUnitSystem("en")).toBe("imperial");
    expect(getDefaultUnitSystem("de")).toBe("metric");
    expect(getDefaultUnitSystem("ja")).toBe("metric");
    expect(getDefaultUnitSystem("zh")).toBe("metric");

    expect(buildLocalizedPath("en", "/compatibility")).toBe("/compatibility/");
    expect(buildLocalizedPath("de", "/compatibility")).toBe("/de/compatibility/");
    expect(buildLocalizedPath("en", "/")).toBe("/");
    expect(buildLocalizedPath("ja", "/")).toBe("/ja/");
    expect(buildCanonicalUrl("https://powerrackwiki.com/", "fr", "racks/rogue-rm-4")).toBe(
      "https://powerrackwiki.com/fr/racks/rogue-rm-4/",
    );

    const hreflangs = buildHreflangLinks("https://powerrackwiki.com", "/racks/rogue-rm-4");
    expect(hreflangs).toHaveLength(7);
    expect(hreflangs.find((entry) => entry.hreflang === "x-default")?.href).toBe(
      "https://powerrackwiki.com/racks/rogue-rm-4/",
    );
    expect(hreflangs.every((entry) => entry.href.endsWith("/"))).toBe(true);
  });

  it("computes pure-JS SHA-256 hashes matching standard FIPS 180-4 test vectors without node:crypto", () => {
    expect(hashSourceMessage("")).toBe("e3b0c44298fc");
    expect(hashSourceMessage("abc")).toBe("ba7816bf8f01");
    expect(hashSourceMessage("PowerRackWiki 深蹲架")).toHaveLength(12);
    expect(hashSourceMessage("PowerRackWiki 深蹲架")).toBe(hashSourceMessage("PowerRackWiki 深蹲架"));
  });

  it("formats ICU plurals and flags missing, stale, or forbidden App copy", () => {
    const formatter = createMessageFormatter("en", {
      "compat.matches":
        "{count, plural, =0 {No compatible attachments} one {# compatible attachment} other {# compatible attachments}}",
    });
    expect(formatter.format("compat.matches", { count: 0 })).toBe("No compatible attachments");
    expect(formatter.format("compat.matches", { count: 1 })).toBe("1 compatible attachment");
    expect(formatter.format("compat.matches", { count: 5 })).toBe("5 compatible attachments");

    const base = { "nav.home": "Home", "nav.tool": "Compatibility Tool" };
    const report = auditTranslations(
      base,
      "de",
      { "nav.home": "Startseite App" },
      { "nav.home": hashSourceMessage("Old Home") },
    );
    expect(report.isComplete).toBe(false);
    expect(report.missingKeys).toEqual(["nav.tool"]);
    expect(report.staleSourceKeys).toEqual(["nav.home"]);
    expect(report.forbiddenTermHits).toEqual([{ key: "nav.home", term: "App" }]);
  });
});

describe("derived facts, percentiles, and generation diffs", () => {
  it("computes fact sentences, percentiles, and cross-generation breaking diffs", () => {
    const brand: Brand = {
      slug: "prx-performance",
      name: "PRx Performance",
      country_code: "US",
      regions: ["NA"],
      default_unit_system: "imperial",
      ingest_mode: "shopify_json",
      website_url: "https://prxperformance.com",
      has_affiliate: true,
      last_verified_at: "2026-12-24",
    };

    const v1: RackSeries = {
      id: "prx-profile-pro-v1",
      brand_slug: "prx-performance",
      name: "Profile PRO",
      generation: "V1",
      tube_front_mm: 76.2,
      tube_side_mm: 76.2,
      tube_width_nominal: '3"×3"',
      hole_diameter_mm: 25.4,
      hole_diameter_nominal: '1"',
      hole_clearance_mm: 0.5,
      hole_spacing_main_mm: 50.8,
      hole_spacing_bench_mm: null,
      hole_faces: 2,
      has_keyhole_slots: false,
      keyhole_pin_mm: null,
      confidence: "official_spec",
      source_url: "https://prxperformance.com",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    };

    const v2: RackSeries = {
      ...v1,
      id: "prx-profile-pro-v2",
      generation: "V2",
      hole_diameter_mm: 15.875,
      hole_diameter_nominal: '5/8"',
      predecessor_series_id: "prx-profile-pro-v1",
    };

    const diffs = computeAllGenerationDiffs([v1, v2]);
    expect(diffs).toHaveLength(1);
    expect(diffs[0]?.changes[0]?.field).toBe("hole_diameter_mm");
    expect(diffs[0]?.changes[0]?.compatibility_impact).toBe("breaking");

    const model: RackModel = {
      slug: "prx-profile-pro-rack",
      series_id: "prx-profile-pro-v2",
      brand_slug: "prx-performance",
      name: "Profile PRO Squat Rack",
      structure_type: "folding_wall",
      availability: "current",
      inside_width_mm: 1092.2,
      outside_width_mm: 1244.6,
      has_bottom_gusset: false,
      gusset_blocked_holes: 0,
      is_proprietary_frame: false,
      weight_capacity_kg: 453.59,
      anchor_required: true,
      confidence: "official_spec",
      source_url: "https://prxperformance.com",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    };

    const variant: RackVariant = {
      id: "prx-profile-pro-90",
      model_slug: "prx-profile-pro-rack",
      label: '90" Height × 22" Depth',
      height_mm: 2286,
      height_nominal: '90"',
      depth_mm: 558.8,
      depth_nominal: '22"',
      colors: ["Black"],
      bundle_type: "rack_only",
      msrp_cents: 119900,
      currency: "USD",
      product_url: "https://prxperformance.com/profile-pro",
      last_verified_at: "2026-12-24",
    };

    const fact = buildRackFactSentence(brand, v2, model, [variant], "metric");
    expect(fact).toContain("76.2×76.2 mm");
    expect(fact).toContain("15.88 mm");

    // Multi-sample, multi-currency percentiles: EUR 1,000 (~$1,080) must rank above USD $1,050 and below USD $2,000
    const modelEur: RackModel = { ...model, slug: "atx-eur-rack", weight_capacity_kg: 600 };
    const modelUsdMid: RackModel = { ...model, slug: "usd-mid-rack", weight_capacity_kg: 453.59 };
    const modelUsdHigh: RackModel = { ...model, slug: "usd-high-rack", weight_capacity_kg: 907.18 };
    const variantsMulti: RackVariant[] = [
      {
        ...variant,
        id: "v-eur",
        model_slug: "atx-eur-rack",
        height_mm: 2150,
        depth_mm: 750,
        msrp_cents: 100000,
        currency: "EUR",
      },
      {
        ...variant,
        id: "v-usd-mid",
        model_slug: "usd-mid-rack",
        height_mm: 2286,
        depth_mm: 762,
        msrp_cents: 105000,
        currency: "USD",
      },
      {
        ...variant,
        id: "v-usd-high",
        model_slug: "usd-high-rack",
        height_mm: 2540,
        depth_mm: 1092,
        msrp_cents: 200000,
        currency: "USD",
      },
    ];
    expect(normalizePriceCentsToUsd(100000, "EUR")).toBeGreaterThan(normalizePriceCentsToUsd(105000, "USD"));

    const percentiles = computeAllModelPercentiles([modelEur, modelUsdMid, modelUsdHigh], variantsMulti);
    expect(percentiles["usd-mid-rack"]?.min_price_percentile).toBe(0);
    expect(percentiles["atx-eur-rack"]?.min_price_percentile).toBe(50);
    expect(percentiles["usd-high-rack"]?.min_price_percentile).toBe(100);
    expect(percentiles["usd-mid-rack"]?.weight_capacity_percentile).toBe(0);
    expect(percentiles["atx-eur-rack"]?.weight_capacity_percentile).toBe(50);
    expect(percentiles["usd-high-rack"]?.weight_capacity_percentile).toBe(100);
  });

  it("generates idiomatic 6-locale rack and attachment fact sentences without English scaffolding or duplicated metric numbers", () => {
    const brand: Brand = {
      slug: "rogue-fitness",
      name: "Rogue Fitness",
      country_code: "US",
      regions: ["NA", "EU"],
      default_unit_system: "imperial",
      ingest_mode: "manual_verified",
      website_url: "https://www.roguefitness.com",
      has_affiliate: true,
      last_verified_at: "2026-12-24",
    };
    const series: RackSeries = {
      id: "rogue-monster",
      brand_slug: "rogue-fitness",
      name: "Monster Series",
      generation: "Current",
      tube_front_mm: 76.2,
      tube_side_mm: 76.2,
      tube_width_nominal: '3"×3"',
      hole_diameter_mm: 25.4,
      hole_diameter_nominal: '1"',
      hole_clearance_mm: 0.6,
      hole_spacing_main_mm: 50.8,
      hole_spacing_bench_mm: null,
      hole_faces: 4,
      has_keyhole_slots: true,
      keyhole_pin_mm: 15.875,
      confidence: "official_spec",
      source_url: "https://www.roguefitness.com",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    };
    const model: RackModel = {
      slug: "rogue-rm-4",
      series_id: "rogue-monster",
      brand_slug: "rogue-fitness",
      name: "RM-4 Monster Rack 2.0",
      structure_type: "four_post",
      availability: "current",
      inside_width_mm: 1092.2,
      outside_width_mm: 1244.6,
      has_bottom_gusset: false,
      gusset_blocked_holes: 0,
      is_proprietary_frame: false,
      weight_capacity_kg: 453.59,
      anchor_required: false,
      confidence: "official_spec",
      source_url: "https://www.roguefitness.com",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    };
    const variant: RackVariant = {
      id: "rm-4-90",
      model_slug: "rogue-rm-4",
      label: '90" × 43"',
      height_mm: 2292,
      height_nominal: '90"',
      depth_mm: 1092,
      depth_nominal: '43"',
      colors: ["Black"],
      bundle_type: "rack_only",
      msrp_cents: 183000,
      currency: "USD",
      product_url: "https://www.roguefitness.com/rm-4",
      last_verified_at: "2026-12-24",
    };
    const attachment: Attachment = {
      slug: "rogue-monster-sandwich-j-cup",
      brand_slug: "rogue-fitness",
      name: "Monster Sandwich J-Cup",
      category: "j_cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      pin_center_span_mm: null,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      target_tube_nominal: '3"×3"',
      target_inside_width_mm: null,
      requires_4_sided_holes: false,
      uhmw_lined: true,
      is_safety_critical: true,
      downgrade_single_pin_ok: false,
      weight_capacity_kg: 453.59,
      msrp_cents: 21500,
      currency: "USD",
      regions: ["NA", "EU"],
      product_url: "https://www.roguefitness.com/j-cup",
      availability: "current",
      confidence: "official_spec",
      source_url: "https://www.roguefitness.com/j-cup",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    };

    const structLabels: Record<(typeof LOCALES)[number], string> = {
      en: "4-Post Power Rack",
      de: "4-Pfosten Power Rack",
      fr: "Power Rack 4 montants",
      es: "Power Rack de 4 postes",
      ja: "4柱パワーラック",
      zh: "四柱全框深蹲架",
    };
    const catLabels: Record<(typeof LOCALES)[number], string> = {
      en: "J-Cups",
      de: "J-Cups",
      fr: "J-Cups",
      es: "J-Cups",
      ja: "Jカップ",
      zh: "J-Cup 挂钩",
    };
    const mountLabels: Record<(typeof LOCALES)[number], string> = {
      en: "3-Side Wrap",
      de: "3-seitig",
      fr: "Étrier 3 faces",
      es: "3 caras",
      ja: "3面包み",
      zh: "三面包覆",
    };

    for (const locale of LOCALES) {
      const rackMetric = buildLocalizedRackFactSentence(
        locale,
        brand,
        series,
        model,
        [variant],
        "metric",
        structLabels[locale],
      );
      const attMetric = buildLocalizedAttachmentFactSentence(
        locale,
        brand,
        attachment,
        "metric",
        catLabels[locale],
        mountLabels[locale],
      );

      // Metric mode must never duplicate identical numbers like "25.4 mm (25.4 mm)" or "50.8 mm (50.8 mm)"
      expect(rackMetric).not.toContain("25.4 mm (25.4 mm)");
      expect(rackMetric).not.toContain("50.8 mm (50.8 mm)");
      expect(attMetric).not.toContain("25.4 mm (25.4 mm)");

      if (locale !== "en") {
        expect(rackMetric).not.toMatch(/\bis a\b|\bbuilt on\b|\buprights with\b|\bspaced\b/);
        expect(attMetric).not.toMatch(/\bis a\b|\bsized for\b|\busing a\b/);
      }
    }
  });

  it("deduplicates exact and generic-qualifier brand prefixes in product names and fact sentences", () => {
    expect(formatBrandProductName("AbMat", "AbMat Pivot Pad")).toBe("AbMat Pivot Pad");
    expect(formatBrandProductName("abmat", "AbMat Split Squat Pad")).toBe("AbMat Split Squat Pad");
    expect(formatBrandProductName("Force USA", "Force USA Quick Lock J-Cups")).toBe("Force USA Quick Lock J-Cups");
    expect(formatBrandProductName("Gymreapers", "Gymreapers Weighted Dip Belt")).toBe("Gymreapers Weighted Dip Belt");
    expect(formatBrandProductName("Major Fitness", "Major Fitness Dip Bars")).toBe("Major Fitness Dip Bars");
    expect(formatBrandProductName("ATX Fitness", "ATX 700 Series J-Hooks Pair")).toBe("ATX 700 Series J-Hooks Pair");
    expect(formatBrandProductName("PRx Performance", "PRx 3x3 Dip Station")).toBe("PRx 3x3 Dip Station");
    expect(formatBrandProductName("Rogue Fitness", "Rogue Landmine (Monster Lite)")).toBe(
      "Rogue Landmine (Monster Lite)",
    );
    expect(formatBrandProductName("Titan Fitness", "TITAN Series Power Rack")).toBe("TITAN Series Power Rack");
    expect(formatBrandProductName("Giant Lifting", "GIANT Leg Roller (2X & 3X Series)")).toBe(
      "GIANT Leg Roller (2X & 3X Series)",
    );
    expect(formatBrandProductName("Griffin Fitness", "Griffin Landmine 2.0")).toBe("Griffin Landmine 2.0");

    // Non-overlapping names preserve brand prefix
    expect(formatBrandProductName("Rogue Fitness", "RM-4 Monster Rack 2.0")).toBe(
      "Rogue Fitness RM-4 Monster Rack 2.0",
    );
    expect(formatBrandProductName("REP Fitness", "PR-5000 Power Rack")).toBe("REP Fitness PR-5000 Power Rack");
    expect(formatBrandProductName("Rogue Fitness", "Rogue-Style Bar")).toBe("Rogue Fitness Rogue-Style Bar");

    expect(hasDuplicateBrandPrefix("AbMat AbMat Pivot Pad", "AbMat")).toBe(true);
    expect(hasDuplicateBrandPrefix("AbMat Pivot Pad", "AbMat")).toBe(false);
    expect(hasDuplicateBrandPrefix("Major Fitness Major Fitness Dip Bars", "Major Fitness")).toBe(true);
    expect(hasDuplicateBrandPrefix("Major Fitness Dip Bars", "Major Fitness")).toBe(false);

    const abmat: Brand = {
      slug: "abmat",
      name: "AbMat",
      country_code: "US",
      regions: ["NA"],
      default_unit_system: "imperial",
      ingest_mode: "manual_verified",
      website_url: "https://abmat.com",
      has_affiliate: true,
      last_verified_at: "2026-12-24",
    };
    const pivotPad: Attachment = {
      slug: "abmat-pivot-pad",
      brand_slug: "abmat",
      name: "AbMat Pivot Pad",
      category: "leg_roller",
      mount_type: "pin_only",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      pin_center_span_mm: null,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      target_inside_width_mm: null,
      requires_4_sided_holes: false,
      uhmw_lined: false,
      is_safety_critical: false,
      downgrade_single_pin_ok: true,
      weight_capacity_kg: null,
      msrp_cents: 13900,
      currency: "USD",
      regions: ["NA"],
      product_url: "https://abmat.com/pivot-pad",
      availability: "current",
      confidence: "official_spec",
      source_url: "https://abmat.com/pivot-pad",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    };

    for (const locale of LOCALES) {
      const sentence = buildLocalizedAttachmentFactSentence(locale, abmat, pivotPad, "metric", "Roller", "Pin");
      expect(sentence.startsWith("AbMat Pivot Pad")).toBe(true);
      expect(hasDuplicateBrandPrefix(sentence, "AbMat")).toBe(false);
    }
  });
});
