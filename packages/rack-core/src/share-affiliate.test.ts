import { describe, expect, it } from "vitest";
import type { Attachment, Brand, RackSeries, RetailerEntry } from "@powerrack/catalog";
import {
  AFFILIATE_LINK_REL,
  ORGANIC_LINK_REL,
  applyAffiliateEnvOverrides,
  buildAffiliateLink,
  compareRacks,
  createSpaceSimulationInput,
  decodeCompatibilityQuery,
  decodeSpaceQuery,
  encodeCompatibilityQuery,
  encodeSpaceQuery,
  evaluateCompatibility,
  evaluateSpaceClearances,
  formatCompatibilityMarkdown,
  formatSpaceMarkdown,
  getRegionalRetailers,
  recommendAlternatives,
  recommendAttachmentAlternatives,
} from "./index";

const SAMPLE_RETAILERS: RetailerEntry[] = [
  {
    id: "rogue-us",
    name: "Rogue Fitness",
    regions: ["NA"],
    domains: ["roguefitness.com", "www.roguefitness.com"],
    priority: 1,
    affiliate_param_name: "a_aid",
    affiliate_tag: "prw-na",
    brand_slugs: ["rogue-fitness"],
    disclosure_label: "Check price at Rogue Fitness",
  },
  {
    id: "rogue-eu",
    name: "Rogue Europe",
    regions: ["EU", "UK"],
    domains: ["rogueeurope.eu", "www.rogueeurope.eu"],
    priority: 1,
    affiliate_param_name: "a_aid",
    affiliate_tag: "",
    brand_slugs: ["rogue-fitness"],
    disclosure_label: "Check price at Rogue Europe",
  },
  {
    id: "amazon-us",
    name: "Amazon US",
    regions: ["NA"],
    domains: ["amazon.com", "www.amazon.com"],
    priority: 8,
    affiliate_param_name: "tag",
    affiliate_tag: "prw-20",
    disclosure_label: "Check price on Amazon US",
  },
  {
    id: "template-partner",
    name: "Template Partner",
    regions: ["EU"],
    domains: ["partner.example.eu"],
    priority: 2,
    affiliate_param_name: "ref",
    affiliate_tag: "eu-42",
    affiliate_url_template: "https://go.partner.example.eu/?target={url}&aff={tag}",
  },
  {
    id: "official-direct",
    name: "Official Store",
    regions: ["NA", "EU", "UK", "JP"],
    domains: [],
    priority: 10,
    affiliate_param_name: "utm_source",
    affiliate_tag: "",
    disclosure_label: "Visit official product page",
  },
];

describe("regional affiliate link builder", () => {
  it("injects tracking params when configured and falls back cleanly when tag is empty", () => {
    const tracked = buildAffiliateLink({
      productUrl: "https://www.roguefitness.com/rogue-rm-4",
      region: "NA",
      retailers: SAMPLE_RETAILERS,
      brandSlug: "rogue-fitness",
    });
    expect(tracked.isAffiliateTracked).toBe(true);
    expect(tracked.rel).toBe(AFFILIATE_LINK_REL);
    expect(tracked.url).toBe("https://www.roguefitness.com/rogue-rm-4?a_aid=prw-na");

    const untrackedFallback = buildAffiliateLink({
      productUrl: "https://www.rogueeurope.eu/rogue-rm-4",
      region: "EU",
      retailers: SAMPLE_RETAILERS,
      brandSlug: "rogue-fitness",
    });
    expect(untrackedFallback.isAffiliateTracked).toBe(false);
    expect(untrackedFallback.rel).toBe("sponsored nofollow noopener");
    expect(untrackedFallback.url).toBe("https://www.rogueeurope.eu/rogue-rm-4");

    const templated = buildAffiliateLink({
      productUrl: "https://partner.example.eu/rack/810",
      region: "EU",
      retailers: SAMPLE_RETAILERS,
    });
    expect(templated.isAffiliateTracked).toBe(true);
    expect(templated.url).toContain("https://go.partner.example.eu/?target=");
    expect(templated.url).toContain("aff=eu-42");
  });

  it("prioritizes brand-matched regional retailers ahead of Amazon and official fallbacks", () => {
    const channels = getRegionalRetailers({
      region: "NA",
      retailers: SAMPLE_RETAILERS,
      brandSlug: "rogue-fitness",
      productUrl: "https://www.roguefitness.com/rogue-rm-4",
      searchQuery: "Rogue RM-4 Power Rack",
    });
    expect(channels.map((ch) => ch.retailer.id)).toEqual(["rogue-us", "amazon-us", "official-direct"]);
    expect(channels[1]?.link.url).toContain("amazon.com/s?k=Rogue+RM-4+Power+Rack&tag=prw-20");
  });

  it("matches EU Amazon storefronts strictly by locale, routes EU brands regionally, flags cross-border NA brands, and sets organic rel for non-affiliate brands", () => {
    const euRetailers: RetailerEntry[] = [
      ...SAMPLE_RETAILERS,
      {
        id: "megafitness-de",
        name: "Megafitness (ATX EU)",
        regions: ["EU"],
        domains: ["megafitness.shop", "www.megafitness.shop"],
        priority: 2,
        affiliate_param_name: "ref",
        affiliate_tag: "",
        brand_slugs: ["atx-fitness"],
      },
      {
        id: "rep-eu",
        name: "REP Fitness EU",
        regions: ["EU"],
        domains: ["eu.repfitness.com"],
        priority: 2,
        affiliate_param_name: "a_aid",
        affiliate_tag: "",
        brand_slugs: ["rep-fitness"],
      },
      {
        id: "rep-uk",
        name: "REP Fitness UK",
        regions: ["UK"],
        domains: ["uk.repfitness.com"],
        priority: 2,
        affiliate_param_name: "a_aid",
        affiliate_tag: "",
        brand_slugs: ["rep-fitness"],
      },
      {
        id: "amazon-de",
        name: "Amazon DE",
        regions: ["EU"],
        domains: ["amazon.de"],
        priority: 8,
        affiliate_param_name: "tag",
        affiliate_tag: "",
      },
      {
        id: "amazon-fr",
        name: "Amazon FR",
        regions: ["EU"],
        domains: ["amazon.fr"],
        priority: 8,
        affiliate_param_name: "tag",
        affiliate_tag: "",
      },
      {
        id: "amazon-es",
        name: "Amazon ES",
        regions: ["EU"],
        domains: ["amazon.es"],
        priority: 8,
        affiliate_param_name: "tag",
        affiliate_tag: "",
      },
    ];

    // DE page in EU must include ONLY amazon-de (no amazon-fr / amazon-es)
    const deRogue = getRegionalRetailers({
      region: "EU",
      locale: "de",
      retailers: euRetailers,
      brandSlug: "rogue-fitness",
      productUrl: "https://www.roguefitness.com/rogue-rm-4",
      searchQuery: "Rogue RM-4",
      availableRegions: ["NA", "EU", "UK"],
    });
    expect(deRogue.map((c) => c.retailer.id)).toEqual(["rogue-eu", "amazon-de"]);
    expect(deRogue[0]?.link.url).toBe("https://rogueeurope.eu/");

    // FR page in EU must include ONLY amazon-fr
    const frRogue = getRegionalRetailers({
      region: "EU",
      locale: "fr",
      retailers: euRetailers,
      brandSlug: "rogue-fitness",
      productUrl: "https://www.roguefitness.com/rogue-rm-4",
      searchQuery: "Rogue RM-4",
      availableRegions: ["NA", "EU", "UK"],
    });
    expect(frRogue.map((c) => c.retailer.id)).toEqual(["rogue-eu", "amazon-fr"]);

    // ES page in EU must include ONLY amazon-es
    const esRogue = getRegionalRetailers({
      region: "EU",
      locale: "es",
      retailers: euRetailers,
      brandSlug: "rogue-fitness",
      productUrl: "https://www.roguefitness.com/rogue-rm-4",
      searchQuery: "Rogue RM-4",
      availableRegions: ["NA", "EU", "UK"],
    });
    expect(esRogue.map((c) => c.retailer.id)).toEqual(["rogue-eu", "amazon-es"]);

    // ATX EU routes to megafitness.shop (never atxfitness.com)
    const atxEu = getRegionalRetailers({
      region: "EU",
      locale: "de",
      retailers: euRetailers,
      brandSlug: "atx-fitness",
      productUrl: "https://www.atxfitness.com/prx-810",
      searchQuery: "ATX PRX-810",
      availableRegions: ["EU"],
    });
    expect(atxEu[0]?.retailer.id).toBe("megafitness-de");
    expect(atxEu[0]?.link.url).toBe("https://megafitness.shop/");

    // REP UK routes strictly to uk.repfitness.com (not eu.repfitness.com)
    const repUk = getRegionalRetailers({
      region: "UK",
      locale: "en",
      retailers: euRetailers,
      brandSlug: "rep-fitness",
      productUrl: "https://repfitness.com/products/pr-5000",
      availableRegions: ["NA", "EU", "UK"],
      isCommercialAffiliate: false,
    });
    expect(repUk[0]?.retailer.id).toBe("rep-uk");
    expect(repUk[0]?.link.url).toBe("https://uk.repfitness.com/");
    expect(repUk[0]?.link.rel).toBe(ORGANIC_LINK_REL);

    // NA-only brand viewed in EU marks official-direct as cross-border
    const naOnlyInEu = getRegionalRetailers({
      region: "EU",
      locale: "de",
      retailers: euRetailers,
      brandSlug: "titan-fitness",
      productUrl: "https://titan.fitness/products/x-3",
      searchQuery: "Titan X-3",
      availableRegions: ["NA"],
    });
    const officialChannel = naOnlyInEu.find((c) => c.retailer.id === "official-direct");
    expect(officialChannel?.isCrossBorder).toBe(true);

    // Env overrides inject tags cleanly and fall back on empty/bad env
    const overridden = applyAffiliateEnvOverrides(euRetailers, {
      POWERRACK_AFFILIATE_TAGS_JSON: '{"amazon-de":"prw-de-21","rogue-eu":"prw-eu"}',
      AFFILIATE_TAG_AMAZON_FR: "prw-fr-21",
    });
    expect(overridden.find((r) => r.id === "amazon-de")?.affiliate_tag).toBe("prw-de-21");
    expect(overridden.find((r) => r.id === "amazon-fr")?.affiliate_tag).toBe("prw-fr-21");
    expect(overridden.find((r) => r.id === "rogue-eu")?.affiliate_tag).toBe("prw-eu");
    expect(overridden.find((r) => r.id === "amazon-es")?.affiliate_tag).toBe("");
  });

  it("surfaces all 4 universal accessory brands (Griffin, Darko, Gymreapers, AbMat) even when Gymreapers/AbMat use mount_type=proprietary, pin_count=0", () => {
    const mkBrand = (slug: string, name: string, hasAffiliate: boolean): Brand => ({
      slug,
      name,
      country_code: "US",
      regions: ["NA"],
      default_unit_system: "imperial",
      website_url: `https://${slug}.example.com`,
      has_affiliate: hasAffiliate,
      ingest_mode: "manual_verified",
      last_verified_at: "2026-12-24",
    });

    const eleiko = mkBrand("eleiko", "Eleiko", false);
    const griffin = mkBrand("griffin-fitness", "Griffin Fitness", true);
    const darko = mkBrand("darko-lifting", "Darko Lifting", true);
    const gymreapers = mkBrand("gymreapers", "Gymreapers", true);
    const abmat = mkBrand("abmat", "AbMat", true);

    const targetSeries: RackSeries = {
      id: "rep-pr-5000",
      brand_slug: "eleiko",
      name: "Prestera 75",
      generation: "V1",
      tube_front_mm: 75,
      tube_side_mm: 75,
      tube_width_nominal: "75×75mm",
      hole_diameter_mm: 25.4,
      hole_diameter_nominal: '1"',
      hole_clearance_mm: 0.6,
      hole_spacing_main_mm: 50,
      hole_spacing_bench_mm: null,
      hole_faces: 4,
      has_keyhole_slots: false,
      keyhole_pin_mm: null,
      confidence: "official_spec",
      source_url: "https://eleiko.com",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    };

    const mkAtt = (overrides: Partial<Attachment> & Pick<Attachment, "slug" | "brand_slug" | "name">): Attachment => ({
      category: "j_cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      pin_center_span_mm: null,
      target_tube_front_mm: 75,
      target_tube_side_mm: 75,
      target_inside_width_mm: null,
      requires_4_sided_holes: false,
      uhmw_lined: true,
      is_safety_critical: false,
      downgrade_single_pin_ok: false,
      weight_capacity_kg: 453.59,
      msrp_cents: 9900,
      currency: "USD",
      regions: ["NA"],
      product_url: `https://example.com/${overrides.slug}`,
      availability: "current",
      confidence: "official_spec",
      source_url: `https://example.com/${overrides.slug}`,
      source_kind: "official",
      last_verified_at: "2026-12-24",
      ...overrides,
    });

    const eleikoJcup = mkAtt({ slug: "eleiko-jcup", brand_slug: "eleiko", name: "Eleiko J-Cup" });
    const attachments: Attachment[] = [
      eleikoJcup,
      mkAtt({ slug: "griffin-gr3-flat-sandwich-j-cups", brand_slug: "griffin-fitness", name: "GR3 Sandwich J-Cups" }),
      mkAtt({
        slug: "darko-barbell-anchor",
        brand_slug: "darko-lifting",
        name: "Barbell Anchor",
        category: "weight_horn",
      }),
      mkAtt({
        slug: "gymreapers-dip-belt",
        brand_slug: "gymreapers",
        name: "Dip Belt",
        category: "dip_attachment",
        mount_type: "proprietary",
        pin_diameter_mm: null,
        pin_count: 0,
        target_tube_front_mm: null,
        target_tube_side_mm: null,
      }),
      mkAtt({
        slug: "abmat-barbell-bomb-landmine-grip",
        brand_slug: "abmat",
        name: "Barbell Bomb",
        category: "landmine",
        mount_type: "proprietary",
        pin_diameter_mm: null,
        pin_count: 0,
        target_tube_front_mm: null,
        target_tube_side_mm: null,
      }),
    ];

    const rackRec = recommendAlternatives({
      targetBrand: eleiko,
      targetSeries,
      catalog: {
        brands: [eleiko, griffin, darko, gymreapers, abmat],
        rackSeries: [targetSeries],
        rackModels: [],
        attachments,
      },
      options: { region: "NA", maxAttachments: 4, maxUniversalAccessories: 4 },
    });

    expect(rackRec.compatibleAttachments.map((a) => a.brand.slug)).toContain("griffin-fitness");
    expect(rackRec.compatibleAttachments.map((a) => a.brand.slug)).toContain("darko-lifting");
    expect(rackRec.universalAccessories.map((a) => a.brand.slug)).toContain("gymreapers");
    expect(rackRec.universalAccessories.map((a) => a.brand.slug)).toContain("abmat");

    const attRec = recommendAttachmentAlternatives({
      targetBrand: eleiko,
      targetAttachment: eleikoJcup,
      catalog: { brands: [eleiko, griffin, darko, gymreapers, abmat], attachments },
      options: { region: "NA", maxAlternatives: 4, maxUniversal: 4 },
    });
    const allAttBrands = new Set([
      ...attRec.sameCategoryAlternatives.map((x) => x.brand.slug),
      ...attRec.universalAccessories.map((x) => x.brand.slug),
    ]);
    expect(allAttBrands.has("griffin-fitness")).toBe(true);
    expect(allAttBrands.has("darko-lifting")).toBe(true);
    expect(allAttBrands.has("gymreapers")).toBe(true);
    expect(allAttBrands.has("abmat")).toBe(true);
  });
});

describe("URL share state codec and fault tolerance", () => {
  it("round-trips compatibility and space query states losslessly", () => {
    const compatQuery = encodeCompatibilityQuery({
      mode: "diff",
      rackSeriesId: "rogue-monster",
      compareSeriesId: "rep-pr-5000",
      categories: ["j_cup", "spotter_arms"],
      region: "EU",
      acceptShim: true,
      acceptAdapter: false,
      compatibleOnly: true,
      unitSystem: "metric",
      customTubeFrontMm: 75,
      customTubeSideMm: 75,
      customHoleDiameterMm: 21,
      customHoleSpacingMm: 50,
    });
    const decodedCompat = decodeCompatibilityQuery(`?${compatQuery}`);
    expect(decodedCompat.recoveredFromInvalidParams).toBe(false);
    expect(decodedCompat.state.mode).toBe("diff");
    expect(decodedCompat.state.rackSeriesId).toBe("rogue-monster");
    expect(decodedCompat.state.compareSeriesId).toBe("rep-pr-5000");
    expect(decodedCompat.state.categories).toEqual(["j_cup", "spotter_arms"]);
    expect(decodedCompat.state.acceptAdapter).toBe(false);
    expect(decodedCompat.state.unitSystem).toBe("metric");
    expect(decodedCompat.state.customHoleDiameterMm).toBe(21);

    const spaceInput = createSpaceSimulationInput({
      rackHeightIn: 80,
      pullupMount: "inverted",
      benchPosition: "out",
      inclineAngleDeg: 30,
      ceilingObstructionIn: 4,
    });
    const spaceQuery = encodeSpaceQuery({
      presetId: "single_car_garage",
      rackSlug: "rep-pr-5000-4-post",
      unitSystem: "imperial",
      simulation: spaceInput,
    });
    const decodedSpace = decodeSpaceQuery(spaceQuery);
    expect(decodedSpace.recoveredFromInvalidParams).toBe(false);
    expect(decodedSpace.state.presetId).toBe("single_car_garage");
    expect(decodedSpace.state.simulation.pullupMount).toBe("inverted");
    expect(decodedSpace.state.simulation.inclineAngleDeg).toBe(30);
    expect(decodedSpace.state.simulation.ceilingObstructionIn).toBe(4);
  });

  it("never throws on malformed, out-of-range, XSS, or broken percent-encoding query strings", () => {
    const nastyCompat = decodeCompatibilityQuery(
      "?m=hacked&r=<script>alert(1)</script>&c=j_cup,bogus&reg=MARS&sh=maybe&ct=999x-5&ch=NaN&__proto__=polluted&bad=%E0%A4%A",
    );
    expect(nastyCompat.recoveredFromInvalidParams).toBe(true);
    expect(nastyCompat.warnings.length).toBeGreaterThan(0);
    expect(nastyCompat.state.mode).toBe("discover");
    expect(nastyCompat.state.rackSeriesId).toBeUndefined();
    expect(nastyCompat.state.categories).toEqual(["j_cup"]);

    const nastySpace = decodeSpaceQuery(
      "?p=mars_base&rw=-500&rh=Infinity&uh=abc&pu=upside_down&bp=roof&ia=999&bad=%E0%A4%A&constructor=bad",
    );
    expect(nastySpace.recoveredFromInvalidParams).toBe(true);
    expect(nastySpace.warnings.length).toBeGreaterThan(0);
    expect(nastySpace.state.simulation.roomWidthIn).toBe(60); // clamped to safe min
    expect(nastySpace.state.simulation.inclineAngleDeg).toBe(85); // clamped to safe max
    expect(nastySpace.state.simulation.pullupMount).toBe("standard");
  });
});

describe("Reddit / Discord clean Markdown export", () => {
  it("outputs clean Markdown tables without affiliate tracking params or forbidden App copy", () => {
    const repPr5000: RackSeries = {
      id: "rep-pr-5000",
      brand_slug: "rep-fitness",
      name: "PR-5000",
      generation: "V2",
      tube_front_mm: 75,
      tube_side_mm: 75,
      tube_width_nominal: "75×75mm",
      hole_diameter_mm: 25.4,
      hole_diameter_nominal: '1"',
      hole_clearance_mm: 0.6,
      hole_spacing_main_mm: 50,
      hole_spacing_bench_mm: null,
      hole_faces: 4,
      has_keyhole_slots: false,
      keyhole_pin_mm: null,
      confidence: "caliper_measured",
      source_url: "https://repfitness.com",
      source_kind: "caliper",
      last_verified_at: "2026-12-24",
    };

    const rogueMonster: RackSeries = {
      ...repPr5000,
      id: "rogue-monster",
      brand_slug: "rogue-fitness",
      name: "Monster 2.0",
      tube_front_mm: 76.2,
      tube_side_mm: 76.2,
      hole_spacing_main_mm: 50.8,
    };

    const evalRes = evaluateCompatibility(repPr5000, {
      slug: "rogue-monster-jcup",
      brand_slug: "rogue-fitness",
      name: "Monster Sandwich J-Cup",
      category: "j_cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      pin_center_span_mm: null,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      target_inside_width_mm: null,
      requires_4_sided_holes: false,
      uhmw_lined: true,
      is_safety_critical: true,
      downgrade_single_pin_ok: false,
      weight_capacity_kg: 453.59,
      msrp_cents: 20500,
      currency: "USD",
      regions: ["NA"],
      product_url: "https://www.roguefitness.com/jcup",
      availability: "current",
      confidence: "official_spec",
      source_url: "https://www.roguefitness.com/jcup",
      source_kind: "official",
      last_verified_at: "2026-12-24",
    });

    const pairMd = formatCompatibilityMarkdown({
      kind: "pair",
      rackName: "REP PR-5000",
      attachmentName: "Rogue Monster Sandwich J-Cup",
      result: evalRes,
      shareUrl: "https://powerrackwiki.com/compatibility/?r=rep-pr-5000&a_aid=leak&utm_source=spam",
    });

    expect(pairMd).toContain("L2 Minor Play");
    expect(pairMd).toContain("0.45 mm");
    expect(pairMd).not.toContain("a_aid=");
    expect(pairMd).not.toContain("utm_source=");
    expect(/\bApp\b/i.test(pairMd)).toBe(false);

    const diffMd = formatCompatibilityMarkdown({
      kind: "diff",
      diff: compareRacks({ series: rogueMonster }, { series: repPr5000 }),
      unitSystem: "metric",
    });
    expect(diffMd).toContain("Directional Attachment Interchange");
    expect(/\bApp\b/i.test(diffMd)).toBe(false);

    const sim = createSpaceSimulationInput({ rackHeightIn: 80, pullupMount: "inverted" });
    const spaceEval = evaluateSpaceClearances(sim);
    const spaceMd = formatSpaceMarkdown({
      rackLabel: 'REP PR-5000 80"',
      simulation: sim,
      evaluation: spaceEval,
      shareUrl: "https://powerrackwiki.com/space-simulator/?rkh=80&pu=inv&ref=leak",
    });
    expect(spaceMd).toContain("Plate Loading Clearance");
    expect(spaceMd).toContain("Standing OHP Clearance");
    expect(spaceMd).not.toContain("ref=leak");
    expect(/\bApp\b/i.test(spaceMd)).toBe(false);
  });
});
