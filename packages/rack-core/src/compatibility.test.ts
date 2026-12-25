import { describe, expect, it } from "vitest";
import {
  LOCALES,
  type Attachment,
  type Brand,
  type CatalogCoreBundle,
  type CompatibilityOverride,
  type RackModel,
  type RackSeries,
  type RackVariant,
} from "@powerrack/catalog";
import rawCatalogCore from "../../../apps/site/src/data/catalog-core.json";
import {
  calculateHoleSpacingDriftMm,
  calculateRecommendedShimMm,
  compareRacks,
  createCustomRackTarget,
  discoverCompatibleAttachments,
  evaluateCompatibility,
  formatCompatibilityMarkdown,
  formatLocalizedCompatibilityCopy,
  formatLocalizedHoleFaces,
  recommendAlternatives,
  selectRepresentativeRackModel,
} from "./index";

const REAL_CATALOG = rawCatalogCore as unknown as CatalogCoreBundle;

const DATE = "2026-12-24";

function makeSeries(overrides: Partial<RackSeries> & Pick<RackSeries, "id" | "brand_slug" | "name">): RackSeries {
  return {
    generation: "Current",
    tube_front_mm: 76.2,
    tube_side_mm: 76.2,
    tube_width_nominal: '3"×3"',
    steel_gauge: "11-gauge",
    wall_thickness_mm: 3.04,
    hole_diameter_mm: 25.4,
    hole_diameter_nominal: '1"',
    hole_clearance_mm: 0.6,
    hole_spacing_main_mm: 50.8,
    hole_spacing_bench_mm: null,
    hole_faces: 4,
    has_keyhole_slots: false,
    keyhole_pin_mm: null,
    hardware_bolt_nominal: '1"',
    confidence: "official_spec",
    source_url: "https://example.com/rack",
    source_kind: "official",
    last_verified_at: DATE,
    ...overrides,
  };
}

function makeModel(
  overrides: Partial<RackModel> & Pick<RackModel, "slug" | "series_id" | "brand_slug" | "name">,
): RackModel {
  return {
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
    source_url: "https://example.com/model",
    source_kind: "official",
    last_verified_at: DATE,
    ...overrides,
  };
}

function makeAttachment(overrides: Partial<Attachment> & Pick<Attachment, "slug" | "brand_slug" | "name">): Attachment {
  return {
    category: "j_cup",
    mount_type: "wrap_3_side",
    pin_diameter_mm: 25.4,
    pin_diameter_nominal: '1"',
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
    msrp_cents: 19900,
    currency: "USD",
    regions: ["NA", "EU", "UK"],
    product_url: "https://example.com/attachment",
    availability: "current",
    confidence: "official_spec",
    source_url: "https://example.com/attachment",
    source_kind: "official",
    last_verified_at: DATE,
    ...overrides,
  };
}

// Canonical test series
const rogueMonster = makeSeries({
  id: "rogue-monster",
  brand_slug: "rogue-fitness",
  name: "Monster 2.0",
  tube_front_mm: 76.2,
  tube_side_mm: 76.2,
  hole_diameter_mm: 25.4,
  hole_spacing_main_mm: 50.8,
  has_keyhole_slots: true,
  keyhole_pin_mm: 15.875,
});

const rogueMonsterLite = makeSeries({
  id: "rogue-monster-lite",
  brand_slug: "rogue-fitness",
  name: "Monster Lite",
  tube_front_mm: 76.2,
  tube_side_mm: 76.2,
  hole_diameter_mm: 15.875,
  hole_diameter_nominal: '5/8"',
  hole_clearance_mm: 0.5,
  hole_spacing_main_mm: 50.8,
  hole_spacing_bench_mm: 25.4,
});

const repPr5000 = makeSeries({
  id: "rep-pr-5000",
  brand_slug: "rep-fitness",
  name: "PR-5000",
  tube_front_mm: 75.0,
  tube_side_mm: 75.0,
  tube_width_nominal: "75×75mm",
  hole_diameter_mm: 25.4,
  hole_spacing_main_mm: 50.0,
});

const titanX3 = makeSeries({
  id: "titan-x-3",
  brand_slug: "titan-fitness",
  name: "Titan X-3",
  tube_front_mm: 75.0,
  tube_side_mm: 75.0,
  tube_width_nominal: '3"×3" (75mm)',
  hole_diameter_mm: 17.4625,
  hole_diameter_nominal: '11/16"',
  hole_clearance_mm: 0.4,
  hole_spacing_main_mm: 50.8,
  hole_spacing_bench_mm: 25.4,
});

const prxV1 = makeSeries({
  id: "prx-profile-pro-v1",
  brand_slug: "prx-performance",
  name: "Profile PRO",
  generation: "V1",
  tube_front_mm: 76.2,
  tube_side_mm: 76.2,
  hole_diameter_mm: 25.4,
  hole_diameter_nominal: '1"',
  hole_faces: 2,
});

const prxV2 = makeSeries({
  id: "prx-profile-pro-v2",
  brand_slug: "prx-performance",
  name: "Profile PRO",
  generation: "V2",
  tube_front_mm: 76.2,
  tube_side_mm: 76.2,
  hole_diameter_mm: 15.875,
  hole_diameter_nominal: '5/8"',
  hole_faces: 2,
  predecessor_series_id: "prx-profile-pro-v1",
});

const atx800 = makeSeries({
  id: "atx-800-series",
  brand_slug: "atx-fitness",
  name: "ATX 800 Series",
  tube_front_mm: 75.0,
  tube_side_mm: 75.0,
  tube_width_nominal: "75×75mm",
  hole_diameter_mm: 21.0,
  hole_diameter_nominal: "21mm",
  hole_clearance_mm: 0.5,
  hole_spacing_main_mm: 50.0,
});

const eleikoPrestera = makeSeries({
  id: "eleiko-prestera",
  brand_slug: "eleiko",
  name: "Prestera System",
  tube_front_mm: 70.0,
  tube_side_mm: 70.0,
  tube_width_nominal: "70×70mm",
  hole_diameter_mm: 16.0,
  hole_diameter_nominal: "16mm",
  hole_clearance_mm: 0.4,
  hole_spacing_main_mm: 50.0,
  hole_spacing_bench_mm: 25.0,
});

describe("compatibility evaluation core engineering rules", () => {
  it("evaluates Rogue Monster (76.2mm/50.8mm) vs REP PR-5000 (75mm/50mm) directionally", () => {
    const rogueJCup = makeAttachment({
      slug: "rogue-monster-j-cup",
      brand_slug: "rogue-fitness",
      name: "Rogue Monster J-Cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: true,
    });

    // Rogue 76.2mm single-pin J-Cup on REP 75.0mm -> L2 (+1.2mm, 0.45mm UHMW shim) + mandatory safety warning
    const rogueOnRep = evaluateCompatibility(repPr5000, rogueJCup);
    expect(rogueOnRep.level).toBe("L2_minor_play");
    expect(rogueOnRep.reasonCode).toBe("tube_play_uhmw_shim");
    expect(rogueOnRep.tubeDeltaFrontMm).toBe(1.2);
    expect(rogueOnRep.tubeDeltaSideMm).toBe(1.2);
    expect(rogueOnRep.recommendedShimMm).toBe(0.45);
    expect(rogueOnRep.safetyWarningCode).toBe("safety_critical_play_verify_rating");
    expect(rogueOnRep.evidenceOrigin).toBe("geometry_calc");

    // Reverse: REP 75.0mm wrap bracket on Rogue 76.2mm -> L4 (-1.2mm tight bind)
    const repJCup = makeAttachment({
      slug: "rep-pr5000-j-cup",
      brand_slug: "rep-fitness",
      name: "REP PR-5000 J-Cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      target_tube_front_mm: 75.0,
      target_tube_side_mm: 75.0,
      is_safety_critical: true,
    });
    const repOnRogue = evaluateCompatibility(rogueMonster, repJCup);
    expect(repOnRogue.level).toBe("L4_incompatible");
    expect(repOnRogue.reasonCode).toBe("tube_too_tight");
    expect(repOnRogue.tubeDeltaFrontMm).toBe(-1.2);
    expect(repOnRogue.recommendedShimMm).toBeNull();

    // 4-hole dual-pin Spotter Arms: 203.2mm (4 × 50.8mm) on 50.0mm pitch -> 3.2mm drift -> L4
    const rogueSpotter = makeAttachment({
      slug: "rogue-monster-spotter-arms",
      brand_slug: "rogue-fitness",
      name: "Monster Safety Spotter Arms",
      category: "spotter_arms",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 25.4,
      pin_count: 2,
      pin_center_span_mm: 203.2,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: true,
    });
    const spotterOnRep = evaluateCompatibility(repPr5000, rogueSpotter);
    expect(spotterOnRep.level).toBe("L4_incompatible");
    expect(spotterOnRep.reasonCode).toBe("hole_spacing_drift");
    expect(spotterOnRep.holeSpacingDriftMm).toBe(3.2);
    expect(calculateHoleSpacingDriftMm(200, 50.8)).toBe(3.2);
    expect(calculateRecommendedShimMm(1.2)).toBe(0.45);
  });

  it('evaluates 75mm 5/8" wrap on Titan X-3 (75mm / 11/16") as L2 minor pin slop (1.5875mm) and 76.2mm Monster Lite as L2 UHMW shim + pin slop', () => {
    const titan58JCup = makeAttachment({
      slug: "titan-x3-j-cup",
      brand_slug: "titan-fitness",
      name: "Titan X-3 J-Cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 15.875,
      pin_count: 1,
      target_tube_front_mm: 75.0,
      target_tube_side_mm: 75.0,
      is_safety_critical: true,
    });

    const result = evaluateCompatibility(titanX3, titan58JCup);
    expect(result.level).toBe("L2_minor_play");
    expect(result.reasonCode).toBe("pin_slop_minor");
    expect(result.pinClearanceMm).toBe(1.5875);
    expect(result.safetyWarningCode).toBe("safety_critical_play_verify_rating");

    const rmlJCup = makeAttachment({
      slug: "rogue-rml-j-cup",
      brand_slug: "rogue-fitness",
      name: "Monster Lite J-Cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 15.875,
      pin_count: 1,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: true,
    });

    // Rogue Monster Lite (76.2mm) on real Titan X-3 (75.0mm) also needs 0.45mm UHMW shim!
    const rmlOnTitan = evaluateCompatibility(titanX3, rmlJCup);
    expect(rmlOnTitan.level).toBe("L2_minor_play");
    expect(rmlOnTitan.tubeDeltaFrontMm).toBe(1.2);
    expect(rmlOnTitan.recommendedShimMm).toBe(0.45);
    expect(rmlOnTitan.pinClearanceMm).toBe(1.5875);

    // Same rack exact match -> L1
    const exact = evaluateCompatibility(rogueMonsterLite, rmlJCup);
    expect(exact.level).toBe("L1_exact_fit");
    expect(exact.reasonCode).toBe("exact_match");
    expect(exact.safetyWarningCode).toBeNull();
  });

  it('never misclassifies PRx Profile PRO V1 (1") vs V2 (5/8") across generations', () => {
    const v1JCup = makeAttachment({
      slug: "prx-v1-j-cup",
      brand_slug: "prx-performance",
      name: 'Profile PRO V1 1" J-Cup',
      pin_diameter_mm: 25.4,
      pin_count: 1,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: true,
    });
    const v2JCup = makeAttachment({
      slug: "prx-v2-j-cup",
      brand_slug: "prx-performance",
      name: 'Profile PRO V2 5/8" J-Cup',
      pin_diameter_mm: 15.875,
      pin_count: 1,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: true,
    });

    expect(evaluateCompatibility(prxV1, v1JCup).level).toBe("L1_exact_fit");
    expect(evaluateCompatibility(prxV2, v2JCup).level).toBe("L1_exact_fit");

    // 1" V1 pin into 5/8" V2 hole -> L4 hard block
    const v1OnV2 = evaluateCompatibility(prxV2, v1JCup);
    expect(v1OnV2.level).toBe("L4_incompatible");
    expect(v1OnV2.reasonCode).toBe("pin_larger_than_hole");

    // 5/8" V2 pin into 1" V1 hole -> L3 adapter sleeve + safety critical warning
    const v2OnV1 = evaluateCompatibility(prxV1, v2JCup);
    expect(v2OnV1.level).toBe("L3_adapter_required");
    expect(v2OnV1.reasonCode).toBe("adapter_sleeve_needed");
    expect(v2OnV1.safetyWarningCode).toBe("safety_critical_adapter_load_limit");
    expect(v2OnV1.adapterNote).not.toBeNull();
  });

  it("hard-blocks ATX 21mm and Eleiko Prestera 70×70mm / 16mm incompatible cross-fits", () => {
    const rogue1InJCup = makeAttachment({
      slug: "rogue-1in-jcup",
      brand_slug: "rogue-fitness",
      name: 'Rogue 1" J-Cup',
      pin_diameter_mm: 25.4,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
    });

    // 1" (25.4mm) pin into ATX 21mm hole -> L4 pin_larger_than_hole
    const rogueOnAtx = evaluateCompatibility(atx800, rogue1InJCup);
    expect(rogueOnAtx.level).toBe("L4_incompatible");
    expect(rogueOnAtx.reasonCode).toBe("pin_larger_than_hole");

    // 1" pin into Eleiko 16mm hole -> L4
    const rogueOnEleiko = evaluateCompatibility(eleikoPrestera, rogue1InJCup);
    expect(rogueOnEleiko.level).toBe("L4_incompatible");

    // 5/8" (15.875mm) 75mm wrap J-Cup on Eleiko 70×70mm -> L4 (tube gap +5mm > 1.8mm!)
    const rep58JCup = makeAttachment({
      slug: "rep-pr4000-jcup",
      brand_slug: "rep-fitness",
      name: "REP PR-4000 J-Cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 15.875,
      target_tube_front_mm: 75.0,
      target_tube_side_mm: 75.0,
    });
    const repOnEleiko = evaluateCompatibility(eleikoPrestera, rep58JCup);
    expect(repOnEleiko.level).toBe("L4_incompatible");
    expect(repOnEleiko.tubeDeltaFrontMm).toBe(5.0);

    // Eleiko 70×70mm wrap J-Cup on REP 75×75mm -> L4 tube_too_tight
    const eleikoJCup = makeAttachment({
      slug: "eleiko-prestera-jcup",
      brand_slug: "eleiko",
      name: "Prestera J-Cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 16.0,
      target_tube_front_mm: 70.0,
      target_tube_side_mm: 70.0,
    });
    const eleikoOnRep = evaluateCompatibility(repPr5000, eleikoJCup);
    expect(eleikoOnRep.level).toBe("L4_incompatible");
    expect(eleikoOnRep.reasonCode).toBe("tube_too_tight");
    expect(eleikoOnRep.tubeDeltaFrontMm).toBe(-5.0);
  });

  it("handles keyhole slots, non-critical single-pin downgrade, 4-sided holes, span width, proprietary frames, and gusset warnings", () => {
    const landmine58 = makeAttachment({
      slug: "landmine-58",
      brand_slug: "rep-fitness",
      name: '5/8" Landmine',
      category: "landmine",
      mount_type: "pin_only",
      pin_diameter_mm: 15.875,
      pin_count: 1,
      target_tube_front_mm: 75.0,
      target_tube_side_mm: 75.0,
      is_safety_critical: false,
    });

    // Rogue Monster has 5/8" side keyhole slots -> L3 keyhole_slot_compatible
    const onMonster = evaluateCompatibility(rogueMonster, landmine58);
    expect(onMonster.level).toBe("L3_adapter_required");
    expect(onMonster.reasonCode).toBe("keyhole_slot_compatible");
    expect(onMonster.safetyWarningCode).toBeNull();

    // Non-critical dual-pin weight storage with downgrade_single_pin_ok: true
    const dualPinStorage = makeAttachment({
      slug: "dual-pin-horn",
      brand_slug: "rogue-fitness",
      name: "Dual-Pin Storage Channel",
      category: "weight_horn",
      mount_type: "pin_only",
      pin_diameter_mm: 25.4,
      pin_count: 2,
      pin_center_span_mm: 203.2,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: false,
      downgrade_single_pin_ok: true,
    });
    const downgraded = evaluateCompatibility(repPr5000, dualPinStorage);
    expect(downgraded.level).toBe("L3_adapter_required");
    expect(downgraded.reasonCode).toBe("single_pin_downgrade");

    // 4-sided requirement on 2-sided PRx upright -> L4 missing_4_sided_holes
    const fourSidedArm = makeAttachment({
      slug: "four-sided-arm",
      brand_slug: "rogue-fitness",
      name: "4-Sided Trolley Arm",
      category: "jammer_arms",
      mount_type: "wrap_4_side",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      requires_4_sided_holes: true,
      is_safety_critical: false,
    });
    expect(evaluateCompatibility(prxV1, fourSidedArm).reasonCode).toBe("missing_4_sided_holes");

    // Crossmember span width mismatch (> 2.0mm)
    const rogueModel = makeModel({
      slug: "rogue-rm-4",
      series_id: "rogue-monster",
      brand_slug: "rogue-fitness",
      name: "RM-4",
      inside_width_mm: 1092.2,
      outside_width_mm: 1244.6,
    });
    const repCrossmember = makeAttachment({
      slug: "rep-pullup-crossmember",
      brand_slug: "rep-fitness",
      name: "PR-5000 Crossmember",
      category: "dip_attachment",
      mount_type: "span_crossmember",
      pin_diameter_mm: 25.4,
      pin_count: 1,
      target_inside_width_mm: 1041.4,
      target_tube_front_mm: 75.0,
      target_tube_side_mm: 75.0,
      is_safety_critical: false,
    });
    const spanEval = evaluateCompatibility(rogueMonster, repCrossmember, { rackModel: rogueModel });
    expect(spanEval.level).toBe("L4_incompatible");
    expect(spanEval.reasonCode).toBe("span_width_mismatch");

    // Proprietary mount & proprietary frame
    const proprietaryAttachment = makeAttachment({
      slug: "rep-ares-cable",
      brand_slug: "rep-fitness",
      name: "Ares Cable Pulley",
      mount_type: "proprietary",
      pin_diameter_mm: null,
      pin_count: 0,
      target_tube_front_mm: null,
      target_tube_side_mm: null,
      is_safety_critical: false,
    });
    expect(evaluateCompatibility(repPr5000, proprietaryAttachment).reasonCode).toBe("proprietary_frame");

    const proprietaryRackModel = makeModel({
      slug: "rogue-fm-6",
      series_id: "rogue-monster",
      brand_slug: "rogue-fitness",
      name: "FM-6 Twin Functional Trainer",
      is_proprietary_frame: true,
    });
    const thirdPartyPin = makeAttachment({
      slug: "generic-1in-horn",
      brand_slug: "giant-lifting",
      name: '1" Weight Horn',
      category: "weight_horn",
      mount_type: "pin_only",
      pin_diameter_mm: 25.4,
      is_safety_critical: false,
    });
    expect(evaluateCompatibility(rogueMonster, thirdPartyPin, { rackModel: proprietaryRackModel }).reasonCode).toBe(
      "proprietary_frame",
    );

    // Flat-foot gusset warning does not override L1 main compatibility level
    const flatFootModel = makeModel({
      slug: "rogue-rml-390f",
      series_id: "rogue-monster-lite",
      brand_slug: "rogue-fitness",
      name: "RML-390F Flat Foot",
      structure_type: "flat_foot",
      has_bottom_gusset: true,
      gusset_blocked_holes: 3,
    });
    const rmlHorn = makeAttachment({
      slug: "rml-horn",
      brand_slug: "rogue-fitness",
      name: "Monster Lite Weight Horn",
      category: "weight_horn",
      mount_type: "pin_only",
      pin_diameter_mm: 15.875,
      is_safety_critical: false,
    });
    const flatFootEval = evaluateCompatibility(rogueMonsterLite, rmlHorn, { rackModel: flatFootModel });
    expect(flatFootEval.level).toBe("L1_exact_fit");
    expect(flatFootEval.gussetWarning?.code).toBe("gusset_hole_interference");
    expect(flatFootEval.gussetWarning?.blockedHoles).toBe(3);
  });

  it("prioritizes rack_model_slug override over rack_series_id while preserving geometric deltas and safety warnings", () => {
    const model = makeModel({
      slug: "rep-pr-5000-4-post",
      series_id: "rep-pr-5000",
      brand_slug: "rep-fitness",
      name: "PR-5000 4-Post",
    });
    const jCup = makeAttachment({
      slug: "rogue-monster-j-cup",
      brand_slug: "rogue-fitness",
      name: "Rogue Monster J-Cup",
      is_safety_critical: true,
    });
    const overrides: CompatibilityOverride[] = [
      {
        id: "series-ov",
        rack_series_id: "rep-pr-5000",
        rack_model_slug: null,
        attachment_slug: "rogue-monster-j-cup",
        level: "L2_minor_play",
        reason_code: "tube_play_uhmw_shim",
        recommended_shim_mm: 0.45,
        safety_warning_code: null, // intentionally null to test enforcement
        explanation: "Series level override",
        confidence: "caliper_measured",
        source_url: "https://example.com/series",
        source_kind: "caliper",
        last_verified_at: DATE,
      },
      {
        id: "model-ov",
        rack_series_id: "rep-pr-5000",
        rack_model_slug: "rep-pr-5000-4-post",
        attachment_slug: "rogue-monster-j-cup",
        level: "L3_adapter_required",
        reason_code: "community_override",
        recommended_shim_mm: 0.5,
        adapter_note: "Model-specific shim kit verified.",
        safety_warning_code: null,
        explanation: "Model level override",
        confidence: "caliper_measured",
        source_url: "https://example.com/model",
        source_kind: "caliper",
        last_verified_at: DATE,
      },
    ];

    const withModel = evaluateCompatibility(repPr5000, jCup, { rackModel: model, overrides });
    expect(withModel.evidenceOrigin).toBe("override");
    expect(withModel.overrideApplied?.id).toBe("model-ov");
    expect(withModel.level).toBe("L3_adapter_required");
    expect(withModel.tubeDeltaFrontMm).toBe(1.2);
    expect(withModel.safetyWarningCode).toBe("safety_critical_adapter_load_limit");

    const seriesOnly = evaluateCompatibility(repPr5000, jCup, { overrides });
    expect(seriesOnly.overrideApplied?.id).toBe("series-ov");
    expect(seriesOnly.safetyWarningCode).toBe("safety_critical_play_verify_rating");
  });
});

describe("Mode A discovery, Mode B diff, and affiliate alternatives", () => {
  it("filters and groups attachments from L1 to L4 in discoverCompatibleAttachments", () => {
    const attachments: Attachment[] = [
      makeAttachment({
        slug: "rep-jcup",
        brand_slug: "rep-fitness",
        name: "PR-5000 J-Cup",
        target_tube_front_mm: 75,
        target_tube_side_mm: 75,
        regions: ["NA", "EU"],
      }),
      makeAttachment({
        slug: "rogue-jcup",
        brand_slug: "rogue-fitness",
        name: "Monster J-Cup",
        target_tube_front_mm: 76.2,
        target_tube_side_mm: 76.2,
        regions: ["NA"],
      }),
      makeAttachment({
        slug: "rep-landmine-58",
        brand_slug: "rep-fitness",
        name: "PR-4000 Landmine",
        category: "landmine",
        mount_type: "pin_only",
        pin_diameter_mm: 15.875,
        target_tube_front_mm: 75,
        target_tube_side_mm: 75,
        is_safety_critical: false,
        regions: ["NA", "EU"],
      }),
      makeAttachment({
        slug: "eleiko-jcup",
        brand_slug: "eleiko",
        name: "Prestera J-Cup",
        pin_diameter_mm: 16,
        target_tube_front_mm: 70,
        target_tube_side_mm: 70,
        regions: ["EU"],
      }),
    ];

    const all = discoverCompatibleAttachments({ rackSeries: repPr5000, attachments });
    expect(all.items.map((item) => item.evaluation.level)).toEqual([
      "L1_exact_fit",
      "L2_minor_play",
      "L3_adapter_required",
      "L4_incompatible",
    ]);
    expect(all.counts.compatibleCount).toBe(3);

    const strictEu = discoverCompatibleAttachments({
      rackSeries: repPr5000,
      attachments,
      filter: { region: "EU", acceptShim: false, acceptAdapter: false, compatibleOnly: true },
    });
    expect(strictEu.items.map((item) => item.attachment.slug)).toEqual(["rep-jcup"]);
  });

  it("compares two racks (including custom imperial specs) and highlights directional asymmetry", () => {
    const customImperial = createCustomRackTarget({
      label: 'Custom 3×3 1" Rack',
      unitSystem: "imperial",
      tubeFront: 3,
      tubeSide: 3,
      holeDiameter: 1,
      holeSpacingMain: 2,
      insideWidth: 43,
      outsideWidth: 49,
    });
    expect(customImperial.series.tube_front_mm).toBe(76.2);
    expect(customImperial.series.hole_spacing_main_mm).toBe(50.8);

    const diff = compareRacks(customImperial, {
      series: repPr5000,
      model: makeModel({
        slug: "rep-pr-5000-4-post",
        series_id: "rep-pr-5000",
        brand_slug: "rep-fitness",
        name: "PR-5000",
        inside_width_mm: 1041.4,
        outside_width_mm: 1193.8,
      }),
    });

    const tubeRow = diff.specDiffs.find((r) => r.field === "tube_front_mm");
    expect(tubeRow?.deltaMm).toBe(-1.2);
    expect(diff.isDirectionallyAsymmetric).toBe(true);

    const jCupProbe = diff.syntheticProbes.find((p) => p.probeType === "single_pin_j_cup");
    expect(jCupProbe?.leftOnRight.level).toBe("L2_minor_play");
    expect(jCupProbe?.rightOnLeft.level).toBe("L4_incompatible");
    expect(jCupProbe?.isAsymmetric).toBe(true);

    const spotterProbe = diff.syntheticProbes.find((p) => p.probeType === "dual_pin_spotter_4_hole");
    expect(spotterProbe?.leftOnRight.level).toBe("L4_incompatible");
    expect(spotterProbe?.rightOnLeft.level).toBe("L4_incompatible");
  });

  it("recommends affiliate racks and compatible universal attachments for non-affiliate brands", () => {
    const brands: Brand[] = [
      {
        slug: "rep-fitness",
        name: "REP Fitness",
        country_code: "US",
        regions: ["NA", "EU"],
        default_unit_system: "imperial",
        ingest_mode: "shopify_plus_page",
        website_url: "https://repfitness.com",
        has_affiliate: false,
        last_verified_at: DATE,
      },
      {
        slug: "rogue-fitness",
        name: "Rogue Fitness",
        country_code: "US",
        regions: ["NA", "EU"],
        default_unit_system: "imperial",
        ingest_mode: "manual_verified",
        website_url: "https://www.roguefitness.com",
        has_affiliate: true,
        last_verified_at: DATE,
      },
      {
        slug: "atx-fitness",
        name: "ATX Fitness",
        country_code: "DE",
        regions: ["EU"],
        default_unit_system: "metric",
        ingest_mode: "manual_verified",
        website_url: "https://www.atxfitness.com",
        has_affiliate: true,
        last_verified_at: DATE,
      },
    ];

    const rackModels: RackModel[] = [
      makeModel({
        slug: "rep-pr-5000-4-post",
        series_id: "rep-pr-5000",
        brand_slug: "rep-fitness",
        name: "PR-5000 4-Post",
      }),
      makeModel({
        slug: "rogue-rm-4",
        series_id: "rogue-monster",
        brand_slug: "rogue-fitness",
        name: "RM-4 Monster",
      }),
      makeModel({
        slug: "atx-prx-810",
        series_id: "atx-800-series",
        brand_slug: "atx-fitness",
        name: "ATX PRX-810",
      }),
    ];

    const rackVariants: RackVariant[] = [
      {
        id: "rm4-90",
        model_slug: "rogue-rm-4",
        label: '90" × 43"',
        height_mm: 2292.35,
        height_nominal: '90.25"',
        depth_mm: 1092.2,
        depth_nominal: '43"',
        colors: ["Black"],
        bundle_type: "with_pullup",
        msrp_cents: 139500,
        currency: "USD",
        product_url: "https://www.roguefitness.com/rm-4",
        last_verified_at: DATE,
      },
    ];

    const attachments: Attachment[] = [
      makeAttachment({
        slug: "rogue-jcup",
        brand_slug: "rogue-fitness",
        name: "Rogue Monster J-Cup",
        category: "j_cup",
        pin_diameter_mm: 25.4,
        target_tube_front_mm: 76.2,
        target_tube_side_mm: 76.2,
        regions: ["NA", "EU"],
      }),
      makeAttachment({
        slug: "rogue-horn",
        brand_slug: "rogue-fitness",
        name: "Rogue 1in Pin Weight Horn",
        category: "weight_horn",
        mount_type: "pin_only",
        pin_diameter_mm: 25.4,
        is_safety_critical: false,
        regions: ["NA", "EU"],
      }),
    ];

    const targetBrand = brands[0];
    const targetModel = rackModels[0];
    expect(targetBrand).toBeDefined();
    expect(targetModel).toBeDefined();
    if (targetBrand === undefined || targetModel === undefined) {
      return;
    }

    const rec = recommendAlternatives({
      targetBrand,
      targetSeries: repPr5000,
      targetModel,
      catalog: {
        brands,
        rackSeries: [repPr5000, rogueMonster, atx800],
        rackModels,
        rackVariants,
        attachments,
      },
      options: { region: "NA" },
    });

    expect(rec.shouldPromoteAlternatives).toBe(true);
    expect(rec.alternativeRacks[0]?.brand.slug).toBe("rogue-fitness");
    expect(rec.alternativeRacks[0]?.lowestPriceVariant?.msrp_cents).toBe(139500);
    expect(rec.compatibleAttachments[0]?.attachment.slug).toBe("rogue-horn");
    expect(rec.compatibleAttachments.every((item) => item.brand.has_affiliate)).toBe(true);
  });
});

describe("P0/P1 regression: measured hole clearance, bolt-on/keyhole, Westside spacing, localization & real catalog", () => {
  it("P0-3: honors measured hole_clearance_mm so Giant 3X (25.0mm + 0.8mm) accepts 1-inch (25.4mm) pins", () => {
    const giant3x = REAL_CATALOG.rack_series.find((s) => s.id === "giant-3x-axis");
    const repDip = REAL_CATALOG.attachments.find((a) => a.slug === "rep-pr-5000-dip-attachment-2-0");
    expect(giant3x).toBeDefined();
    expect(repDip).toBeDefined();
    if (giant3x === undefined || repDip === undefined) return;

    const result = evaluateCompatibility(giant3x, repDip);
    expect(result.details.rackHoleEffectiveMaxMm).toBe(25.8);
    expect(result.level).toBe("L1_exact_fit");
    expect(result.reasonCode).toBe("exact_match");

    // Oversized 26.0mm pin beyond 25.8mm effective max must still be blocked
    const oversizedPin = makeAttachment({
      slug: "oversized-26mm-pin",
      brand_slug: "generic",
      name: "26mm Pin",
      pin_diameter_mm: 26.0,
      target_tube_front_mm: 75.0,
      target_tube_side_mm: 75.0,
    });
    const blocked = evaluateCompatibility(giant3x, oversizedPin);
    expect(blocked.level).toBe("L4_incompatible");
    expect(blocked.reasonCode).toBe("pin_larger_than_hole");
  });

  it("P0-4: validates bolt-on upright tube cross-section and keyhole slot availability/size", () => {
    const titanT2 = REAL_CATALOG.rack_series.find((s) => s.id === "titan-t-2");
    const bos60 = REAL_CATALOG.rack_series.find((s) => s.id === "bos-60mm");
    const eleiko70 = REAL_CATALOG.rack_series.find((s) => s.id === "eleiko-prestera-powder");
    const boltOnPegs = REAL_CATALOG.attachments.find((a) => a.slug === "bos-manticore-bolt-on-plate-pegs");
    const boltOnLandmine = REAL_CATALOG.attachments.find((a) => a.slug === "rogue-ml-landmine");
    const keyholeHorn = REAL_CATALOG.attachments.find((a) => a.slug === "titan-single-pin-weight-horn");
    const realRogueMonster = REAL_CATALOG.rack_series.find((s) => s.id === "rogue-monster");
    const realTitanSeries = REAL_CATALOG.rack_series.find((s) => s.id === "titan-series");

    expect(
      titanT2 &&
        bos60 &&
        eleiko70 &&
        boltOnPegs &&
        boltOnLandmine &&
        keyholeHorn &&
        realRogueMonster &&
        realTitanSeries,
    ).toBeTruthy();
    if (
      !titanT2 ||
      !bos60 ||
      !eleiko70 ||
      !boltOnPegs ||
      !boltOnLandmine ||
      !keyholeHorn ||
      !realRogueMonster ||
      !realTitanSeries
    )
      return;

    // 76.2mm bolt-on pegs on 50.8mm Titan T-2 -> L4 (must NEVER be L1!)
    expect(evaluateCompatibility(titanT2, boltOnPegs).level).toBe("L4_incompatible");
    // 76.2mm bolt-on landmine on 50.8mm / 60mm / 70mm -> L4 (must NEVER be L1!)
    expect(evaluateCompatibility(titanT2, boltOnLandmine).level).toBe("L4_incompatible");
    expect(evaluateCompatibility(bos60, boltOnLandmine).level).toBe("L4_incompatible");
    expect(evaluateCompatibility(eleiko70, boltOnLandmine).level).toBe("L4_incompatible");
    // 76.2mm bolt-on landmine on 75mm REP PR-4000 -> L2 shim (+1.2mm)
    const repPr4000 = REAL_CATALOG.rack_series.find((s) => s.id === "rep-pr-4000");
    if (repPr4000 !== undefined) {
      const onPr4000 = evaluateCompatibility(repPr4000, boltOnLandmine);
      expect(onPr4000.level).toBe("L2_minor_play");
      expect(onPr4000.recommendedShimMm).toBe(0.45);
    }

    // Keyhole weight horn on racks without keyhole slots -> L4 missing_keyhole_slots
    const keyholeOnBos60 = evaluateCompatibility(bos60, keyholeHorn);
    expect(keyholeOnBos60.level).toBe("L4_incompatible");
    expect(keyholeOnBos60.reasonCode).toBe("missing_keyhole_slots");

    const keyholeOnEleiko = evaluateCompatibility(eleiko70, keyholeHorn);
    expect(keyholeOnEleiko.level).toBe("L4_incompatible");
    expect(keyholeOnEleiko.reasonCode).toBe("missing_keyhole_slots");

    // Keyhole weight horn on racks WITH matching 5/8" keyhole slots -> L1 exact fit
    expect(evaluateCompatibility(realTitanSeries, keyholeHorn).level).toBe("L1_exact_fit");
    expect(evaluateCompatibility(realRogueMonster, keyholeHorn).level).toBe("L1_exact_fit");

    // Keyhole rack with mismatched keyhole pin size -> L4
    const mismatchedKeyholeSeries = makeSeries({
      id: "custom-small-keyhole",
      brand_slug: "custom",
      name: "Small Keyhole Rack",
      has_keyhole_slots: true,
      keyhole_pin_mm: 12.0,
    });
    expect(evaluateCompatibility(mismatchedKeyholeSeries, keyholeHorn).level).toBe("L4_incompatible");
  });

  it('P1-11: supports Westside 1" (25.4mm) bench-zone spacing for 3" dual-pin attachments without false L4 rejection', () => {
    const dualPin3In = makeAttachment({
      slug: "westside-3in-spotter",
      brand_slug: "rogue-fitness",
      name: '3" Span Dual-Pin Spotter',
      category: "spotter_arms",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 15.875,
      pin_count: 2,
      pin_center_span_mm: 76.2, // 3" = 3 x 1" bench holes, not a multiple of 2" (50.8mm)
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: true,
    });

    // On Rogue Monster Lite (50.8mm main, 25.4mm bench): matches bench zone with 0 drift!
    const onRml = evaluateCompatibility(rogueMonsterLite, dualPin3In);
    expect(onRml.level).toBe("L1_exact_fit");
    expect(onRml.holeSpacingDriftMm).toBe(0);
    expect(onRml.details.usedBenchZoneSpacing).toBe(true);
    expect(onRml.details.matchedHoleSpacingMm).toBe(25.4);

    // On a series without bench-zone spacing (only 50.8mm main): 25.4mm drift -> L4
    const noWestside = makeSeries({
      ...rogueMonsterLite,
      id: "no-westside",
      hole_spacing_bench_mm: null,
    });
    const onNoWestside = evaluateCompatibility(noWestside, dualPin3In);
    expect(onNoWestside.level).toBe("L4_incompatible");
    expect(onNoWestside.reasonCode).toBe("hole_spacing_drift");
  });

  it("P0-2 & P0-5: selects standard representative rack models for Rogue Monster, Mikolo P5, and all-proprietary series", () => {
    const realRogueMonster = REAL_CATALOG.rack_series.find((s) => s.id === "rogue-monster");
    const realMikoloP5 = REAL_CATALOG.rack_series.find((s) => s.id === "mikolo-p5-3x3");
    const forceUsaG = REAL_CATALOG.rack_series.find((s) => s.id === "force-usa-g-series");

    expect(realRogueMonster && realMikoloP5 && forceUsaG).toBeTruthy();
    if (!realRogueMonster || !realMikoloP5 || !forceUsaG) return;

    const rmSelection = selectRepresentativeRackModel(realRogueMonster, REAL_CATALOG.rack_models);
    expect(rmSelection.allProprietary).toBe(false);
    expect(rmSelection.proprietaryCount).toBe(1);
    expect(rmSelection.model?.is_proprietary_frame).toBe(false);
    expect(rmSelection.model?.slug).not.toBe("rogue-fm-6-twin");

    const p5Selection = selectRepresentativeRackModel(realMikoloP5, REAL_CATALOG.rack_models);
    expect(p5Selection.allProprietary).toBe(false);
    expect(p5Selection.model?.slug).toBe("mikolo-p5");

    const gSelection = selectRepresentativeRackModel(forceUsaG, REAL_CATALOG.rack_models);
    expect(gSelection.allProprietary).toBe(true);
    expect(gSelection.model?.is_proprietary_frame).toBe(true);

    // Real catalog discovery on Rogue Monster representative model yields >= 50 compatible attachments
    const rmDiscover = discoverCompatibleAttachments({
      rackSeries: realRogueMonster,
      ...(rmSelection.model !== undefined ? { rackModel: rmSelection.model } : {}),
      attachments: REAL_CATALOG.attachments,
      overrides: REAL_CATALOG.compatibility_overrides,
    });
    expect(rmDiscover.counts.compatibleCount).toBeGreaterThanOrEqual(50);

    // Real catalog discovery on Mikolo P5 representative model yields >= 60 compatible attachments
    const p5Discover = discoverCompatibleAttachments({
      rackSeries: realMikoloP5,
      ...(p5Selection.model !== undefined ? { rackModel: p5Selection.model } : {}),
      attachments: REAL_CATALOG.attachments,
      overrides: REAL_CATALOG.compatibility_overrides,
    });
    expect(p5Discover.counts.compatibleCount).toBeGreaterThanOrEqual(60);
  });

  it("P1-3 & P2-5: scopes Diff brand catalog stats strictly by series and exports human-readable Markdown labels", () => {
    const realRogueMonster = REAL_CATALOG.rack_series.find((s) => s.id === "rogue-monster");
    const realRepPr5000 = REAL_CATALOG.rack_series.find((s) => s.id === "rep-pr-5000");
    expect(realRogueMonster && realRepPr5000).toBeTruthy();
    if (!realRogueMonster || !realRepPr5000) return;

    const rmModel = selectRepresentativeRackModel(realRogueMonster, REAL_CATALOG.rack_models).model;
    const prModel = selectRepresentativeRackModel(realRepPr5000, REAL_CATALOG.rack_models).model;

    const diff = compareRacks(
      { label: "Rogue Fitness Monster Series", series: realRogueMonster, ...(rmModel ? { model: rmModel } : {}) },
      { label: "REP Fitness PR-5000", series: realRepPr5000, ...(prModel ? { model: prModel } : {}) },
      { attachments: REAL_CATALOG.attachments, overrides: REAL_CATALOG.compatibility_overrides },
    );

    // Must ONLY evaluate Rogue Monster 1" attachments (zero Monster Lite / Infinity contamination)
    expect(diff.leftAttachmentsOnRight.totalEvaluated).toBeGreaterThan(0);
    expect(
      diff.leftAttachmentsOnRight.results.every(
        (r) => !r.attachment.slug.includes("-ml-") && !r.attachment.slug.includes("infinity"),
      ),
    ).toBe(true);

    // Must ONLY evaluate REP PR-5000 1" attachments (zero PR-4000 / PR-1000 contamination)
    expect(diff.rightAttachmentsOnLeft.totalEvaluated).toBeGreaterThan(0);
    expect(
      diff.rightAttachmentsOnLeft.results.every(
        (r) => !r.attachment.slug.includes("pr-4000") && !r.attachment.slug.includes("rep-1000"),
      ),
    ).toBe(true);

    // P2-5: Diff Markdown uses human-readable labels, never raw snake_case keys
    const md = formatCompatibilityMarkdown({ kind: "diff", diff, unitSystem: "metric" });
    expect(md).toContain("Upright Front Width");
    expect(md).toContain("Single-Pin 3-Side J-Cup");
    expect(md).not.toContain("`tube_front_mm`");
    expect(md).not.toContain("`single_pin_j_cup`");
    expect(md).not.toContain("tube_play_uhmw_shim");
  });

  it("P0-6: produces 0 English leakage in non-English localized compatibility copy & hole faces", () => {
    const rogueJCup = makeAttachment({
      slug: "rogue-monster-j-cup",
      brand_slug: "rogue-fitness",
      name: "Rogue Monster J-Cup",
      mount_type: "wrap_3_side",
      pin_diameter_mm: 15.875,
      target_tube_front_mm: 76.2,
      target_tube_side_mm: 76.2,
      is_safety_critical: true,
    });
    const res = evaluateCompatibility(repPr5000, rogueJCup);

    for (const locale of LOCALES) {
      const faces = formatLocalizedHoleFaces(4, locale);
      const locCopy = formatLocalizedCompatibilityCopy(res, locale, locale === "en" ? "imperial" : "metric");
      expect(locCopy.explanation.length).toBeGreaterThan(5);
      expect(locCopy.adapterNote).not.toBeNull();
      if (locale !== "en") {
        expect(faces).not.toContain("4-sided");
        expect(locCopy.explanation).not.toMatch(/Wrap bracket|reducer sleeve|Attachment pin/i);
        expect(locCopy.adapterNote ?? "").not.toMatch(/Use a |Verify load rating/i);
      }
    }
  });

  it("P1-16: validates all 41 real compatibility overrides against full catalog-core.json", () => {
    expect(REAL_CATALOG.compatibility_overrides).toHaveLength(41);
    const seriesById = new Map(REAL_CATALOG.rack_series.map((s) => [s.id, s]));
    const modelsBySlug = new Map(REAL_CATALOG.rack_models.map((m) => [m.slug, m]));
    const attachmentsBySlug = new Map(REAL_CATALOG.attachments.map((a) => [a.slug, a]));

    let modelLevelCount = 0;
    for (const ov of REAL_CATALOG.compatibility_overrides) {
      const series = seriesById.get(ov.rack_series_id);
      const attachment = attachmentsBySlug.get(ov.attachment_slug);
      const model = ov.rack_model_slug !== null ? modelsBySlug.get(ov.rack_model_slug) : undefined;
      expect(series, `Missing series ${ov.rack_series_id} for override ${ov.id}`).toBeDefined();
      expect(attachment, `Missing attachment ${ov.attachment_slug} for override ${ov.id}`).toBeDefined();
      if (ov.rack_model_slug !== null) {
        modelLevelCount += 1;
        expect(model, `Missing model ${ov.rack_model_slug} for override ${ov.id}`).toBeDefined();
      }
      if (!series || !attachment) continue;

      const evaluated = evaluateCompatibility(series, attachment, {
        ...(model !== undefined ? { rackModel: model } : {}),
        overrides: REAL_CATALOG.compatibility_overrides,
      });
      expect(evaluated.evidenceOrigin).toBe("override");
      expect(evaluated.overrideApplied?.id).toBe(ov.id);
      expect(evaluated.level).toBe(ov.level);
      expect(evaluated.reasonCode).toBe(ov.reason_code);
    }
    expect(modelLevelCount).toBe(12);
  });
});
