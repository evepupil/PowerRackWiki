import type {
  Attachment,
  CompatibilityLevel,
  CompatibilityOverride,
  CompatibilityReasonCode,
  Locale,
  RackModel,
  RackSeries,
  SafetyWarningCode,
  UnitSystem,
} from "@powerrack/catalog";
import { formatHoleDiameter, roundTo } from "@powerrack/catalog/units";

const EPSILON_MM = 1e-6;
const WRAP_TIGHT_LIMIT_MM = -0.5;
const WRAP_SHIM_MIN_MM = 0.5;
const WRAP_SHIM_MAX_MM = 1.8;
const PIN_OVERSIZE_TOLERANCE_MM = 0.2;
const PIN_SLOP_MIN_MM = 1.5;
const PIN_SLOP_MAX_MM = 2.2;
const MULTI_PIN_DRIFT_LIMIT_MM = 1.5;
const SPAN_WIDTH_TOLERANCE_MM = 2.0;
const KEYHOLE_PIN_MATCH_TOLERANCE_MM = 0.5;

export type CompatibilityEvidenceOrigin = "override" | "geometry_calc";

export interface EvaluateCompatibilityOptions {
  readonly rackModel?: RackModel;
  readonly overrides?: readonly CompatibilityOverride[];
}

export interface GussetWarning {
  readonly code: "gusset_hole_interference";
  readonly blockedHoles: number;
  readonly note: string;
}

export interface CompatibilityEvaluationDetails {
  readonly rackSeriesId: string;
  readonly rackModelSlug: string | null;
  readonly attachmentSlug: string;
  readonly rackTubeFrontMm: number;
  readonly rackTubeSideMm: number;
  readonly attachmentTubeFrontMm: number | null;
  readonly attachmentTubeSideMm: number | null;
  readonly rackHoleDiameterMm: number;
  readonly rackHoleEffectiveMaxMm: number;
  readonly attachmentPinDiameterMm: number | null;
  readonly rackHoleSpacingMm: number;
  readonly rackHoleSpacingBenchMm: number | null;
  readonly matchedHoleSpacingMm: number;
  readonly usedBenchZoneSpacing: boolean;
  readonly attachmentPinCount: number;
  readonly attachmentPinSpanMm: number | null;
  readonly rackInsideWidthMm: number | null;
  readonly attachmentTargetInsideWidthMm: number | null;
  readonly insideWidthDeltaMm: number | null;
  readonly rackKeyholePinMm: number | null;
  readonly hardConflictReasons: readonly CompatibilityReasonCode[];
  readonly explanation: string;
}

export interface CompatibilityResult {
  readonly level: CompatibilityLevel;
  readonly reasonCode: CompatibilityReasonCode;
  readonly tubeDeltaFrontMm: number | null;
  readonly tubeDeltaSideMm: number | null;
  readonly pinClearanceMm: number | null;
  readonly holeSpacingDriftMm: number | null;
  readonly recommendedShimMm: number | null;
  readonly adapterNote: string | null;
  readonly safetyWarningCode: SafetyWarningCode | null;
  readonly evidenceOrigin: CompatibilityEvidenceOrigin;
  readonly overrideApplied: CompatibilityOverride | null;
  readonly gussetWarning?: GussetWarning;
  readonly details: CompatibilityEvaluationDetails;
}

export interface LocalizedCompatibilityCopy {
  readonly explanation: string;
  readonly adapterNote: string | null;
  readonly gussetNote: string | null;
  readonly benchZoneNote: string | null;
}

const LEVEL_SEVERITY: Record<CompatibilityLevel, number> = {
  L1_exact_fit: 1,
  L2_minor_play: 2,
  L3_adapter_required: 3,
  L4_incompatible: 4,
};

export function getCompatibilityLevelRank(level: CompatibilityLevel): number {
  return LEVEL_SEVERITY[level];
}

export function compareCompatibilityLevels(left: CompatibilityLevel, right: CompatibilityLevel): number {
  return LEVEL_SEVERITY[left] - LEVEL_SEVERITY[right];
}

/**
 * 计算单侧建议 UHMW 垫片厚度：round((Δw - 0.3) / 2, 2)。
 */
export function calculateRecommendedShimMm(tubeGapMm: number): number {
  return roundTo(Math.max(0, (tubeGapMm - 0.3) / 2), 2);
}

/**
 * 计算多孔件跨距在目标架体孔距下的累计漂移（mm）。
 */
export function calculateHoleSpacingDriftMm(pinSpanMm: number, rackHoleSpacingMm: number): number {
  const nearestHoleSteps = Math.round(pinSpanMm / rackHoleSpacingMm);
  const nearestRackSpan = nearestHoleSteps * rackHoleSpacingMm;
  return roundTo(Math.abs(pinSpanMm - nearestRackSpan), 3);
}

/**
 * 同时核验常规主孔距与卧推加密孔距（如 Westside 1" / 25.4mm），返回最优漂移结果。
 */
export function calculateBestHoleSpacingDrift(
  pinSpanMm: number,
  mainSpacingMm: number,
  benchSpacingMm: number | null,
): { readonly driftMm: number; readonly matchedSpacingMm: number; readonly usedBenchZoneSpacing: boolean } {
  const mainDrift = calculateHoleSpacingDriftMm(pinSpanMm, mainSpacingMm);
  if (mainDrift <= MULTI_PIN_DRIFT_LIMIT_MM + EPSILON_MM || benchSpacingMm === null) {
    return { driftMm: mainDrift, matchedSpacingMm: mainSpacingMm, usedBenchZoneSpacing: false };
  }
  const benchDrift = calculateHoleSpacingDriftMm(pinSpanMm, benchSpacingMm);
  if (benchDrift < mainDrift - EPSILON_MM) {
    return { driftMm: benchDrift, matchedSpacingMm: benchSpacingMm, usedBenchZoneSpacing: true };
  }
  return { driftMm: mainDrift, matchedSpacingMm: mainSpacingMm, usedBenchZoneSpacing: false };
}

function findMatchingOverride(
  rackSeries: RackSeries,
  attachment: Attachment,
  options?: EvaluateCompatibilityOptions,
): CompatibilityOverride | null {
  const overrides = options?.overrides;
  if (overrides === undefined || overrides.length === 0) {
    return null;
  }
  const rackModelSlug = options?.rackModel?.slug ?? null;

  if (rackModelSlug !== null) {
    const modelOverride = overrides.find(
      (entry) => entry.attachment_slug === attachment.slug && entry.rack_model_slug === rackModelSlug,
    );
    if (modelOverride !== undefined) {
      return modelOverride;
    }
  }

  const seriesOverride = overrides.find(
    (entry) =>
      entry.attachment_slug === attachment.slug &&
      entry.rack_series_id === rackSeries.id &&
      entry.rack_model_slug === null,
  );
  return seriesOverride ?? null;
}

function resolveSafetyWarningCode(
  attachment: Attachment,
  level: CompatibilityLevel,
  overrideWarning: SafetyWarningCode | null,
): SafetyWarningCode | null {
  if (!attachment.is_safety_critical) {
    return overrideWarning;
  }
  if (level === "L2_minor_play") {
    return overrideWarning ?? "safety_critical_play_verify_rating";
  }
  if (level === "L3_adapter_required") {
    return overrideWarning ?? "safety_critical_adapter_load_limit";
  }
  return null;
}

function buildGussetWarning(rackModel?: RackModel): GussetWarning | undefined {
  if (rackModel === undefined || !rackModel.has_bottom_gusset || rackModel.gusset_blocked_holes <= 0) {
    return undefined;
  }
  return {
    code: "gusset_hole_interference",
    blockedHoles: rackModel.gusset_blocked_holes,
    note: `Flat-foot bottom gusset blocks the lowest ${String(rackModel.gusset_blocked_holes)} upright holes; low-mounted attachments must be mounted above the gusset.`,
  };
}

function isTubeCheckedMount(mountType: Attachment["mount_type"]): boolean {
  return mountType === "wrap_3_side" || mountType === "wrap_4_side" || mountType === "bolt_on";
}

function formatPinHoleLabel(mm: number, unitSystem: UnitSystem): string {
  const rounded = `${String(roundTo(mm, 2))} mm`;
  if (unitSystem === "metric") {
    return rounded;
  }
  return `${formatHoleDiameter(mm, "imperial")} (${rounded})`;
}

function formatAdapterSleeveNote(pinDiameterMm: number, holeDiameterMm: number, isSafetyCritical: boolean): string {
  const pinLabel = formatPinHoleLabel(pinDiameterMm, "imperial");
  const holeLabel = formatPinHoleLabel(holeDiameterMm, "imperial");
  const base = `Use a ${pinLabel} to ${holeLabel} reducer sleeve (nylon or steel adapter bushing).`;
  if (isSafetyCritical) {
    return `${base} Verify load rating before heavy lifting; manufacturers rarely rate reducer sleeves for maximum drop loads.`;
  }
  return base;
}

/**
 * 核心跨品牌单向兼容判定（全毫米真值运算）。
 * 严格区分方向性（如 76.2mm 件套 75.0mm 柱 vs 75.0mm 件套 76.2mm 柱）。
 */
export function evaluateCompatibility(
  rackSeries: RackSeries,
  attachment: Attachment,
  options?: EvaluateCompatibilityOptions,
): CompatibilityResult {
  const rackModel = options?.rackModel;
  const tubeDeltaFrontMm =
    attachment.target_tube_front_mm !== null
      ? roundTo(attachment.target_tube_front_mm - rackSeries.tube_front_mm, 3)
      : null;
  const tubeDeltaSideMm =
    attachment.target_tube_side_mm !== null
      ? roundTo(attachment.target_tube_side_mm - rackSeries.tube_side_mm, 3)
      : null;

  const pinClearanceMm =
    attachment.pin_diameter_mm !== null ? roundTo(rackSeries.hole_diameter_mm - attachment.pin_diameter_mm, 4) : null;

  // P0-3: Honor measured hole_clearance_mm (e.g., Giant 3X 25.0mm + 0.8mm = 25.8mm accepts 25.4mm 1" pins)
  const effectiveClearanceMm = Math.max(rackSeries.hole_clearance_mm, PIN_OVERSIZE_TOLERANCE_MM);
  const rackHoleEffectiveMaxMm = roundTo(rackSeries.hole_diameter_mm + effectiveClearanceMm, 4);

  // P1-11: Evaluate both main hole spacing and Westside/bench-zone tighter hole spacing
  const driftEval =
    attachment.pin_count >= 2 && attachment.pin_center_span_mm !== null
      ? calculateBestHoleSpacingDrift(
          attachment.pin_center_span_mm,
          rackSeries.hole_spacing_main_mm,
          rackSeries.hole_spacing_bench_mm,
        )
      : null;
  const holeSpacingDriftMm = driftEval?.driftMm ?? null;
  const usedBenchZoneSpacing = driftEval?.usedBenchZoneSpacing ?? false;
  const matchedHoleSpacingMm = driftEval?.matchedSpacingMm ?? rackSeries.hole_spacing_main_mm;

  const rackInsideWidthMm = rackModel?.inside_width_mm ?? null;
  const attachmentTargetInsideWidthMm = attachment.target_inside_width_mm;
  const insideWidthDeltaMm =
    rackInsideWidthMm !== null && attachmentTargetInsideWidthMm !== null
      ? roundTo(attachmentTargetInsideWidthMm - rackInsideWidthMm, 2)
      : null;

  const hardConflictReasons: CompatibilityReasonCode[] = [];
  const explanations: string[] = [];

  // 1. Proprietary checks
  if (attachment.mount_type === "proprietary") {
    hardConflictReasons.push("proprietary_frame");
    explanations.push("Attachment uses a proprietary mounting interface.");
  }
  if (rackModel?.is_proprietary_frame === true && rackModel.brand_slug !== attachment.brand_slug) {
    hardConflictReasons.push("proprietary_frame");
    explanations.push("Rack uses a proprietary frame geometry incompatible with cross-brand attachments.");
  }

  // 2. 4-sided hole requirement
  if (attachment.requires_4_sided_holes && rackSeries.hole_faces < 4) {
    hardConflictReasons.push("missing_4_sided_holes");
    explanations.push("Attachment requires 4-sided upright holes, but this rack series only has 2-sided holes.");
  }

  // 3. Crossmember inside width span check
  if (
    attachment.mount_type === "span_crossmember" &&
    insideWidthDeltaMm !== null &&
    Math.abs(insideWidthDeltaMm) > SPAN_WIDTH_TOLERANCE_MM + EPSILON_MM
  ) {
    hardConflictReasons.push("span_width_mismatch");
    explanations.push(
      `Inside width mismatch of ${String(insideWidthDeltaMm)} mm exceeds the ±${String(SPAN_WIDTH_TOLERANCE_MM)} mm span tolerance.`,
    );
  }

  // 4. Tube cross-section checks for wrap brackets AND bolt-on attachments (P0-4)
  const tubeCheckedMount = isTubeCheckedMount(attachment.mount_type);
  const tubeDeltas: number[] = [];
  if (tubeDeltaFrontMm !== null) {
    tubeDeltas.push(tubeDeltaFrontMm);
  }
  if (tubeDeltaSideMm !== null) {
    tubeDeltas.push(tubeDeltaSideMm);
  }
  const minTubeDelta = tubeDeltas.length > 0 ? Math.min(...tubeDeltas) : null;
  const maxTubeDelta = tubeDeltas.length > 0 ? Math.max(...tubeDeltas) : null;

  if (tubeCheckedMount && minTubeDelta !== null && minTubeDelta < WRAP_TIGHT_LIMIT_MM - EPSILON_MM) {
    hardConflictReasons.push("tube_too_tight");
    explanations.push(
      attachment.mount_type === "bolt_on"
        ? `Bolt-on bracket is ${String(Math.abs(minTubeDelta))} mm undersized for the upright cross-section and cannot seat flush.`
        : `Wrap bracket is ${String(Math.abs(minTubeDelta))} mm undersized for the upright and will bind on installation.`,
    );
  } else if (tubeCheckedMount && maxTubeDelta !== null && maxTubeDelta > WRAP_SHIM_MAX_MM + EPSILON_MM) {
    hardConflictReasons.push("tube_play_uhmw_shim");
    explanations.push(
      attachment.mount_type === "bolt_on"
        ? `Bolt-on bracket (+${String(maxTubeDelta)} mm wider than upright) exceeds the ${String(WRAP_SHIM_MAX_MM)} mm tube-fit tolerance and will overhang or misalign.`
        : `Wrap bracket gap (+${String(maxTubeDelta)} mm) exceeds the maximum ${String(WRAP_SHIM_MAX_MM)} mm shimable clearance.`,
    );
  }

  // 5. Keyhole mount requirement check (P0-4)
  let nativeKeyholeMountMatched = false;
  if (attachment.mount_type === "keyhole") {
    if (!rackSeries.has_keyhole_slots || rackSeries.keyhole_pin_mm === null) {
      hardConflictReasons.push("missing_keyhole_slots");
      explanations.push("Attachment requires side keyhole slots, which this rack series does not provide.");
    } else if (attachment.pin_diameter_mm !== null) {
      const keyholeDelta = attachment.pin_diameter_mm - rackSeries.keyhole_pin_mm;
      if (keyholeDelta > KEYHOLE_PIN_MATCH_TOLERANCE_MM + EPSILON_MM) {
        hardConflictReasons.push("pin_larger_than_hole");
        explanations.push(
          `Keyhole attachment pin (${String(roundTo(attachment.pin_diameter_mm, 2))} mm) exceeds the rack keyhole slot size (${String(roundTo(rackSeries.keyhole_pin_mm, 2))} mm).`,
        );
      } else if (keyholeDelta < -KEYHOLE_PIN_MATCH_TOLERANCE_MM - EPSILON_MM) {
        hardConflictReasons.push("missing_keyhole_slots");
        explanations.push(
          `Keyhole attachment pin (${String(roundTo(attachment.pin_diameter_mm, 2))} mm) does not match the rack keyhole slot size (${String(roundTo(rackSeries.keyhole_pin_mm, 2))} mm).`,
        );
      } else {
        nativeKeyholeMountMatched = true;
      }
    } else {
      nativeKeyholeMountMatched = true;
    }
  }

  // 6. Pin larger than effective hole check (primary holes; skipped when natively matched to keyhole slot)
  if (!nativeKeyholeMountMatched && attachment.pin_diameter_mm !== null) {
    if (attachment.pin_diameter_mm > rackHoleEffectiveMaxMm + EPSILON_MM) {
      hardConflictReasons.push("pin_larger_than_hole");
      explanations.push(
        `Attachment pin (${String(roundTo(attachment.pin_diameter_mm, 2))} mm) exceeds the effective rack hole diameter (${String(roundTo(rackHoleEffectiveMaxMm, 2))} mm).`,
      );
    }
  }

  // 7. Multi-pin cumulative spacing drift check
  let singlePinDowngradeRequired = false;
  if (holeSpacingDriftMm !== null && holeSpacingDriftMm > MULTI_PIN_DRIFT_LIMIT_MM + EPSILON_MM) {
    if (!attachment.is_safety_critical && attachment.downgrade_single_pin_ok) {
      singlePinDowngradeRequired = true;
    } else {
      hardConflictReasons.push("hole_spacing_drift");
      explanations.push(
        `Cumulative multi-pin hole spacing drift (${String(holeSpacingDriftMm)} mm across ${String(attachment.pin_center_span_mm)} mm span) exceeds the ${String(MULTI_PIN_DRIFT_LIMIT_MM)} mm limit.`,
      );
    }
  }

  // Check manual/caliper override first while retaining all geometry reference numbers
  const gussetWarning = buildGussetWarning(rackModel);
  const matchedOverride = findMatchingOverride(rackSeries, attachment, options);
  if (matchedOverride !== null) {
    const safetyWarningCode = resolveSafetyWarningCode(
      attachment,
      matchedOverride.level,
      matchedOverride.safety_warning_code,
    );
    const details: CompatibilityEvaluationDetails = {
      rackSeriesId: rackSeries.id,
      rackModelSlug: rackModel?.slug ?? null,
      attachmentSlug: attachment.slug,
      rackTubeFrontMm: rackSeries.tube_front_mm,
      rackTubeSideMm: rackSeries.tube_side_mm,
      attachmentTubeFrontMm: attachment.target_tube_front_mm,
      attachmentTubeSideMm: attachment.target_tube_side_mm,
      rackHoleDiameterMm: rackSeries.hole_diameter_mm,
      rackHoleEffectiveMaxMm,
      attachmentPinDiameterMm: attachment.pin_diameter_mm,
      rackHoleSpacingMm: rackSeries.hole_spacing_main_mm,
      rackHoleSpacingBenchMm: rackSeries.hole_spacing_bench_mm,
      matchedHoleSpacingMm,
      usedBenchZoneSpacing,
      attachmentPinCount: attachment.pin_count,
      attachmentPinSpanMm: attachment.pin_center_span_mm,
      rackInsideWidthMm,
      attachmentTargetInsideWidthMm,
      insideWidthDeltaMm,
      rackKeyholePinMm: rackSeries.keyhole_pin_mm,
      hardConflictReasons,
      explanation: matchedOverride.explanation,
    };
    const baseResult: CompatibilityResult = {
      level: matchedOverride.level,
      reasonCode: matchedOverride.reason_code,
      tubeDeltaFrontMm,
      tubeDeltaSideMm,
      pinClearanceMm,
      holeSpacingDriftMm,
      recommendedShimMm: matchedOverride.recommended_shim_mm,
      adapterNote: matchedOverride.adapter_note ?? null,
      safetyWarningCode,
      evidenceOrigin: "override",
      overrideApplied: matchedOverride,
      details,
    };
    return gussetWarning !== undefined ? { ...baseResult, gussetWarning } : baseResult;
  }

  // Geometry calculation outcome
  let level: CompatibilityLevel = "L1_exact_fit";
  let reasonCode: CompatibilityReasonCode = "exact_match";
  let recommendedShimMm: number | null = null;
  let adapterNote: string | null = null;

  const hasTubeMinorPlay =
    tubeCheckedMount &&
    maxTubeDelta !== null &&
    maxTubeDelta > WRAP_SHIM_MIN_MM + EPSILON_MM &&
    maxTubeDelta <= WRAP_SHIM_MAX_MM + EPSILON_MM;

  if (hardConflictReasons.length > 0) {
    level = "L4_incompatible";
    reasonCode = hardConflictReasons[0] ?? "proprietary_frame";
  } else {
    if (hasTubeMinorPlay) {
      recommendedShimMm = calculateRecommendedShimMm(maxTubeDelta);
    }

    // L3 checks: undersized pin (keyhole or adapter sleeve) and non-critical single-pin downgrade
    const isUndersizedPin =
      !nativeKeyholeMountMatched &&
      attachment.pin_diameter_mm !== null &&
      pinClearanceMm !== null &&
      pinClearanceMm > PIN_SLOP_MAX_MM + EPSILON_MM;

    if (isUndersizedPin && attachment.pin_diameter_mm !== null) {
      level = "L3_adapter_required";
      const keyholeMatches =
        rackSeries.has_keyhole_slots &&
        rackSeries.keyhole_pin_mm !== null &&
        attachment.pin_count <= 1 &&
        Math.abs(rackSeries.keyhole_pin_mm - attachment.pin_diameter_mm) <= KEYHOLE_PIN_MATCH_TOLERANCE_MM + EPSILON_MM;

      if (keyholeMatches && rackSeries.keyhole_pin_mm !== null) {
        reasonCode = "keyhole_slot_compatible";
        adapterNote = `Mount via the rack's side keyhole slot (${String(roundTo(rackSeries.keyhole_pin_mm, 2))} mm) or use a reducer sleeve on primary holes.`;
        explanations.push(
          `Pin is ${String(roundTo(pinClearanceMm, 2))} mm smaller than primary holes, but matches the rack's side keyhole slot.`,
        );
      } else {
        reasonCode = "adapter_sleeve_needed";
        adapterNote = formatAdapterSleeveNote(
          attachment.pin_diameter_mm,
          rackSeries.hole_diameter_mm,
          attachment.is_safety_critical,
        );
        explanations.push(
          `Pin (${String(roundTo(attachment.pin_diameter_mm, 2))} mm) is ${String(roundTo(pinClearanceMm, 2))} mm smaller than rack holes (${String(roundTo(rackSeries.hole_diameter_mm, 2))} mm); reducer sleeve required.`,
        );
      }
    } else if (singlePinDowngradeRequired) {
      level = "L3_adapter_required";
      reasonCode = "single_pin_downgrade";
      adapterNote =
        "Remove the secondary alignment pin and install using a single primary pin only (approved for non-load-bearing accessory use).";
      explanations.push(
        `Multi-pin drift (${String(holeSpacingDriftMm)} mm) prevents dual-pin fit, but this non-safety-critical accessory can be mounted with a single pin.`,
      );
    } else if (hasTubeMinorPlay && recommendedShimMm !== null) {
      level = "L2_minor_play";
      reasonCode = "tube_play_uhmw_shim";
      explanations.push(
        `Bracket has +${String(maxTubeDelta)} mm lateral clearance on this upright; apply ${String(recommendedShimMm)} mm UHMW tape per inner side to remove play.`,
      );
    } else if (
      !nativeKeyholeMountMatched &&
      pinClearanceMm !== null &&
      pinClearanceMm > PIN_SLOP_MIN_MM + EPSILON_MM &&
      pinClearanceMm <= PIN_SLOP_MAX_MM + EPSILON_MM
    ) {
      level = "L2_minor_play";
      reasonCode = "pin_slop_minor";
      explanations.push(
        `Pin-to-hole clearance is ${String(roundTo(pinClearanceMm, 2))} mm (within 1.5–2.2 mm minor play range); functional with slight vertical wobble.`,
      );
    } else if (nativeKeyholeMountMatched && rackSeries.keyhole_pin_mm !== null) {
      explanations.push(
        `Mounts directly into the rack's ${String(roundTo(rackSeries.keyhole_pin_mm, 2))} mm side keyhole slot within engineering tolerance.`,
      );
    } else {
      explanations.push(
        "Upright tube cross-section, pin diameter, and hole spacing match within tight engineering tolerances.",
      );
    }

    if (usedBenchZoneSpacing && rackSeries.hole_spacing_bench_mm !== null) {
      explanations.push(
        `Multi-pin alignment relies on the bench-zone (${String(roundTo(rackSeries.hole_spacing_bench_mm, 1))} mm) hole spacing; mount within the bench zone.`,
      );
    }
  }

  if (singlePinDowngradeRequired && level === "L3_adapter_required" && reasonCode !== "single_pin_downgrade") {
    const downgradeNote = "Also remove secondary pin due to hole spacing drift.";
    adapterNote = adapterNote !== null ? `${adapterNote} ${downgradeNote}` : downgradeNote;
  }

  const safetyWarningCode = resolveSafetyWarningCode(attachment, level, null);
  const details: CompatibilityEvaluationDetails = {
    rackSeriesId: rackSeries.id,
    rackModelSlug: rackModel?.slug ?? null,
    attachmentSlug: attachment.slug,
    rackTubeFrontMm: rackSeries.tube_front_mm,
    rackTubeSideMm: rackSeries.tube_side_mm,
    attachmentTubeFrontMm: attachment.target_tube_front_mm,
    attachmentTubeSideMm: attachment.target_tube_side_mm,
    rackHoleDiameterMm: rackSeries.hole_diameter_mm,
    rackHoleEffectiveMaxMm,
    attachmentPinDiameterMm: attachment.pin_diameter_mm,
    rackHoleSpacingMm: rackSeries.hole_spacing_main_mm,
    rackHoleSpacingBenchMm: rackSeries.hole_spacing_bench_mm,
    matchedHoleSpacingMm,
    usedBenchZoneSpacing,
    attachmentPinCount: attachment.pin_count,
    attachmentPinSpanMm: attachment.pin_center_span_mm,
    rackInsideWidthMm,
    attachmentTargetInsideWidthMm,
    insideWidthDeltaMm,
    rackKeyholePinMm: rackSeries.keyhole_pin_mm,
    hardConflictReasons,
    explanation: explanations.join(" "),
  };

  const baseResult: CompatibilityResult = {
    level,
    reasonCode,
    tubeDeltaFrontMm,
    tubeDeltaSideMm,
    pinClearanceMm,
    holeSpacingDriftMm,
    recommendedShimMm,
    adapterNote,
    safetyWarningCode,
    evidenceOrigin: "geometry_calc",
    overrideApplied: null,
    details,
  };

  return gussetWarning !== undefined ? { ...baseResult, gussetWarning } : baseResult;
}

/**
 * 格式化本地化立柱打孔面数（杜绝 4-sided 与外语混排）。
 */
export function formatLocalizedHoleFaces(holeFaces: number, locale: Locale): string {
  const n = String(holeFaces);
  switch (locale) {
    case "en":
      return `${n}-sided`;
    case "de":
      return `${n}-seitig`;
    case "fr":
      return `${n} faces`;
    case "es":
      return `${n} caras`;
    case "ja":
      return `${n}面穴`;
    case "zh":
      return holeFaces === 4 ? "四面打孔" : holeFaces === 2 ? "两面打孔" : `${n}面打孔`;
  }
}

function formatLocalizedGussetNote(blockedHoles: number, locale: Locale): string {
  const n = String(blockedHoles);
  switch (locale) {
    case "en":
      return `Flat-foot bottom gusset blocks the lowest ${n} upright holes; mount low attachments above the gusset.`;
    case "de":
      return `Das untere Knotenblech blockiert die untersten ${n} Pfostenlöcher; tiefes Zubehör darüber montieren.`;
    case "fr":
      return `Le gousset inférieur bloque les ${n} trous les plus bas ; installez les accessoires bas au-dessus.`;
    case "es":
      return `La cartela inferior bloquea los ${n} orificios más bajos; monta accesorios bajos por encima.`;
    case "ja":
      return `フラットフット補強板が最下部の ${n} 穴を塞ぎます。低い位置の付属品は補強板より上へ装着してください。`;
    case "zh":
      return `平脚底部三角筋会遮挡最下方 ${n} 个立柱孔，低位配件需安装在三角筋上方。`;
  }
}

function formatLocalizedBenchZoneNote(benchSpacingMm: number, locale: Locale, unitSystem: UnitSystem): string {
  const spacing = formatPinHoleLabel(benchSpacingMm, unitSystem);
  switch (locale) {
    case "en":
      return `Multi-pin spacing requires the bench-zone (${spacing}) hole section.`;
    case "de":
      return `Mehrfachbolzen-Abstand nutzt das Bankdrück-Feinraster (${spacing}); im Bankbereich montieren.`;
    case "fr":
      return `L'alignement multi-axes nécessite la zone de développé couché (${spacing}).`;
    case "es":
      return `La alineación multipasador requiere la zona de banca con paso de ${spacing}.`;
    case "ja":
      return `複数ピンの間隔はベンチ部細ピッチ（${spacing}）に依存するため、ベンチ部へ装着してください。`;
    case "zh":
      return `多销跨距依赖卧推区加密孔距（${spacing}），请安装在立柱卧推加密孔区段。`;
  }
}

function formatLocalizedAdapterNote(
  result: CompatibilityResult,
  locale: Locale,
  unitSystem: UnitSystem,
): string | null {
  if (locale === "en") {
    return result.adapterNote;
  }
  const { details, reasonCode, safetyWarningCode } = result;
  const pinStr =
    details.attachmentPinDiameterMm !== null ? formatPinHoleLabel(details.attachmentPinDiameterMm, unitSystem) : "";
  const holeStr = formatPinHoleLabel(details.rackHoleDiameterMm, unitSystem);
  const keyholeStr =
    details.rackKeyholePinMm !== null ? formatPinHoleLabel(details.rackKeyholePinMm, unitSystem) : pinStr;

  if (reasonCode === "keyhole_slot_compatible") {
    switch (locale) {
      case "de":
        return `Über die seitlichen Schlüssellöcher (${keyholeStr}) montieren oder eine Reduzierhülse in den Hauptlöchern verwenden.`;
      case "fr":
        return `Installer sur les fentes latérales (${keyholeStr}) ou utiliser une bague de réduction sur les trous principaux.`;
      case "es":
        return `Instalar en las ranuras laterales (${keyholeStr}) o usar un casquillo reductor en los orificios principales.`;
      case "ja":
        return `側面のキーホール（${keyholeStr}）へ装着するか、主穴に変換ブッシュを併用してください。`;
      case "zh":
        return `可直接安装于立柱侧边钥匙孔（${keyholeStr}），或在主孔加装变径衬套。`;
    }
  }

  if (reasonCode === "adapter_sleeve_needed") {
    const needsLoadNote = safetyWarningCode !== null;
    switch (locale) {
      case "de":
        return needsLoadNote
          ? `Reduzierhülse von ${pinStr} auf ${holeStr} erforderlich; vor schwerem Training Traglast prüfen.`
          : `Reduzierhülse (Nylon oder Stahl) von ${pinStr} auf ${holeStr} verwenden.`;
      case "fr":
        return needsLoadNote
          ? `Bague de réduction ${pinStr} vers ${holeStr} requise ; vérifiez la charge admissible avant usage lourd.`
          : `Utilisez une bague de réduction (nylon ou acier) de ${pinStr} vers ${holeStr}.`;
      case "es":
        return needsLoadNote
          ? `Requiere casquillo reductor de ${pinStr} a ${holeStr}; verifica la carga nominal antes de cargar peso alto.`
          : `Usa un casquillo reductor (nailon o acero) de ${pinStr} a ${holeStr}.`;
      case "ja":
        return needsLoadNote
          ? `${pinStr} → ${holeStr} 変換ブッシュが必要です。高重量使用前に耐荷重を確認してください。`
          : `${pinStr} → ${holeStr} の変換ブッシュ（ナイロンまたはスチール）を使用してください。`;
      case "zh":
        return needsLoadNote
          ? `需加装 ${pinStr} 转 ${holeStr} 变径衬套；承重训练前请务必确认衬套与厂商额定载荷。`
          : `需加装 ${pinStr} 转 ${holeStr} 变径衬套（尼龙或钢制套管）。`;
    }
  }

  if (reasonCode === "single_pin_downgrade") {
    switch (locale) {
      case "de":
        return "Zweiten Führungsbolzen entfernen und nur mit einem Hauptbolzen befestigen (nur für nicht tragendes Zubehör).";
      case "fr":
        return "Retirez le second axe d'alignement et montez avec un seul axe principal (accessoire non porteur uniquement).";
      case "es":
        return "Retira el pasador secundario y fija solo con un pasador principal (solo accesorios no estructurales).";
      case "ja":
        return "副ピンを取り外し、主ピン 1 本のみで固定してください（非耐荷重アクセサリー限定）。";
      case "zh":
        return "可拆除副定位销，仅以单主插销安装（仅限非承重安全类配件）。";
    }
  }

  if (result.adapterNote === null) {
    return null;
  }

  // Override-provided adapter note localized cleanly by level/reason
  switch (locale) {
    case "de":
      return "Montage erfordert Adapterhülse, seitliches Schlüsselloch oder modellspezifisches Zubehör-Kit.";
    case "fr":
      return "Le montage requiert une bague d'adaptation, une fente latérale ou un kit spécifique au modèle.";
    case "es":
      return "El montaje requiere casquillo adaptador, ranura lateral o kit específico del modelo.";
    case "ja":
      return "装着には変換ブッシュ、側面キーホール、またはモデル専用キットが必要です。";
    case "zh":
      return "需配合变径衬套、侧边钥匙孔或该架型专用安装件使用。";
  }
}

/**
 * 将 CompatibilityResult 渲染为六语言地道本地化判定说明（确保非英语站 0 英文直出）。
 */
export function formatLocalizedCompatibilityCopy(
  result: CompatibilityResult,
  locale: Locale,
  unitSystem: UnitSystem,
): LocalizedCompatibilityCopy {
  const gussetNote =
    result.gussetWarning !== undefined ? formatLocalizedGussetNote(result.gussetWarning.blockedHoles, locale) : null;
  const benchZoneNote =
    result.details.usedBenchZoneSpacing && result.details.rackHoleSpacingBenchMm !== null
      ? formatLocalizedBenchZoneNote(result.details.rackHoleSpacingBenchMm, locale, unitSystem)
      : null;

  if (locale === "en") {
    return {
      explanation: result.details.explanation,
      adapterNote: result.adapterNote,
      gussetNote,
      benchZoneNote,
    };
  }

  const {
    details,
    reasonCode,
    tubeDeltaFrontMm,
    tubeDeltaSideMm,
    pinClearanceMm,
    holeSpacingDriftMm,
    recommendedShimMm,
  } = result;
  const deltas = [tubeDeltaFrontMm, tubeDeltaSideMm].filter((v): v is number => v !== null);
  const minDelta = deltas.length > 0 ? Math.min(...deltas) : null;
  const maxDelta = deltas.length > 0 ? Math.max(...deltas) : null;
  const pinStr =
    details.attachmentPinDiameterMm !== null ? formatPinHoleLabel(details.attachmentPinDiameterMm, unitSystem) : "—";
  const holeStr = formatPinHoleLabel(details.rackHoleDiameterMm, unitSystem);
  const effMaxStr = formatPinHoleLabel(details.rackHoleEffectiveMaxMm, unitSystem);
  const gapAbs = maxDelta !== null ? `${String(roundTo(Math.abs(maxDelta), 2))} mm` : "";
  const tightAbs = minDelta !== null ? `${String(roundTo(Math.abs(minDelta), 2))} mm` : "";
  const shimStr = recommendedShimMm !== null ? `${String(recommendedShimMm)} mm` : "";
  const driftStr = holeSpacingDriftMm !== null ? `${String(roundTo(holeSpacingDriftMm, 2))} mm` : "";
  const slopStr = pinClearanceMm !== null ? `${String(roundTo(pinClearanceMm, 2))} mm` : "";
  const widthDeltaStr =
    details.insideWidthDeltaMm !== null
      ? `${details.insideWidthDeltaMm > 0 ? "+" : ""}${String(roundTo(details.insideWidthDeltaMm, 1))} mm`
      : "";

  let explanation = "";
  switch (reasonCode) {
    case "exact_match":
      explanation =
        locale === "de"
          ? "Pfostenquerschnitt, Bolzendurchmesser und Lochabstand passen innerhalb enger Fertigungstoleranzen."
          : locale === "fr"
            ? "La section du montant, le diamètre d'axe et l'entraxe correspondent dans les tolérances mécaniques."
            : locale === "es"
              ? "La sección del poste, el diámetro del pasador y el paso de orificios coinciden dentro de tolerancia."
              : locale === "ja"
                ? "支柱断面・ピン径・穴ピッチがいずれも厳密な公差内で一致しています。"
                : "立柱截面、插销直径与孔距均在严密工程公差内，可直接安装。";
      break;
    case "tube_play_uhmw_shim":
      if (result.level === "L4_incompatible") {
        explanation =
          locale === "de"
            ? `Das seitliche Spiel (+${gapAbs}) überschreitet die maximal mit UHMW ausgleichbare Toleranz von 1,8 mm.`
            : locale === "fr"
              ? `Le jeu latéral (+${gapAbs}) dépasse la limite maximale de calage UHMW de 1,8 mm.`
              : locale === "es"
                ? `La holgura lateral (+${gapAbs}) supera el límite máximo compensable de 1,8 mm.`
                : locale === "ja"
                  ? `支柱との隙間（+${gapAbs}）がシム補正上限（1.8 mm）を超えるため適合しません。`
                  : `配件卡口相对立柱过宽（+${gapAbs}），超出 1.8 mm 可垫片补偿上限，无法稳固安装。`;
      } else {
        explanation =
          locale === "de"
            ? `Aufnahme hat +${gapAbs} Spiel am Pfosten; ${shimStr} UHMW-Tape je Innenseite eliminiert das Wackeln.`
            : locale === "fr"
              ? `Jeu latéral de +${gapAbs} sur le montant ; posez ${shimStr} de ruban UHMW par face interne.`
              : locale === "es"
                ? `Holgura lateral de +${gapAbs} en el poste; aplica ${shimStr} de cinta UHMW por lado interior.`
                : locale === "ja"
                  ? `支柱に対し +${gapAbs} のクリアランスがあります。内面片側 ${shimStr} の UHMW テープでガタつきを抑えられます。`
                  : `配件卡口相对立柱存在 +${gapAbs} 间隙，两侧内壁各贴 ${shimStr} UHMW 垫片即可消除晃动。`;
      }
      break;
    case "tube_too_tight":
      explanation =
        locale === "de"
          ? `Aufnahme ist um ${tightAbs} zu eng für den Pfosten und klemmt bei der Montage.`
          : locale === "fr"
            ? `L'étrier est trop étroit de ${tightAbs} pour le montant et bloque au montage.`
            : locale === "es"
              ? `El soporte es ${tightAbs} demasiado estrecho para el poste y se traba al instalarlo.`
              : locale === "ja"
                ? `ブラケットが支柱より ${tightAbs} 狭く、物理的に差し込めません。`
                : `配件卡口比立柱窄 ${tightAbs}，安装时会卡死无法套入。`;
      break;
    case "pin_larger_than_hole":
      explanation =
        locale === "de"
          ? `Der Bolzen (${pinStr}) ist größer als der effektive Lochdurchmesser (${effMaxStr}).`
          : locale === "fr"
            ? `L'axe (${pinStr}) dépasse le diamètre utile du trou (${effMaxStr}).`
            : locale === "es"
              ? `El pasador (${pinStr}) supera el diámetro útil del orificio (${effMaxStr}).`
              : locale === "ja"
                ? `ピン径（${pinStr}）がラック有効穴径（${effMaxStr}）を上回るため挿入できません。`
                : `配件插销（${pinStr}）大于立柱有效孔径上限（${effMaxStr}），无法插入。`;
      break;
    case "pin_slop_minor":
      explanation =
        locale === "de"
          ? `Bolzenspiel von ${slopStr} (Bereich 1,5–2,2 mm); funktional mit leichtem Vertikalspiel.`
          : locale === "fr"
            ? `Jeu d'axe de ${slopStr} (plage 1,5–2,2 mm) ; fonctionnel avec un léger jeu vertical.`
            : locale === "es"
              ? `Holgura de pasador de ${slopStr} (rango 1,5–2,2 mm); funcional con leve juego vertical.`
              : locale === "ja"
                ? `ピンと穴の隙間が ${slopStr}（1.5–2.2 mm 範囲）あり、軽微な遊びが生じます。`
                : `插销与孔壁存在 ${slopStr} 间隙（处于 1.5–2.2 mm 轻微松动区间），可用但略有上下旷量。`;
      break;
    case "adapter_sleeve_needed":
      explanation =
        locale === "de"
          ? `Bolzen (${pinStr}) ist ${slopStr} kleiner als das Rack-Loch (${holeStr}); Reduzierhülse erforderlich.`
          : locale === "fr"
            ? `L'axe (${pinStr}) est inférieur de ${slopStr} au trou (${holeStr}) ; une bague de réduction est requise.`
            : locale === "es"
              ? `El pasador (${pinStr}) es ${slopStr} menor que el orificio (${holeStr}); requiere casquillo reductor.`
              : locale === "ja"
                ? `ピン（${pinStr}）が穴径（${holeStr}）より ${slopStr} 小さいため、変換ブッシュが必要です。`
                : `插销（${pinStr}）比立柱孔径（${holeStr}）小 ${slopStr}，必须加装变径衬套。`;
      break;
    case "keyhole_slot_compatible":
      explanation =
        locale === "de"
          ? `Bolzen ist kleiner als die Hauptlöcher, passt aber in die seitlichen Schlüssellöcher des Racks.`
          : locale === "fr"
            ? `L'axe est plus petit que les trous principaux mais correspond aux fentes latérales du rack.`
            : locale === "es"
              ? `El pasador es menor que los orificios principales, pero encaja en las ranuras laterales del rack.`
              : locale === "ja"
                ? `主穴より細いピンですが、支柱側面のキーホールスロットに適合します。`
                : `插销小于主孔，但与立柱侧边钥匙孔尺寸匹配，可直接挂装于侧边钥匙孔。`;
      break;
    case "missing_keyhole_slots":
      explanation =
        locale === "de"
          ? "Dieses Zubehör erfordert passende seitliche Schlüssellöcher, die bei dieser Rack-Serie fehlen."
          : locale === "fr"
            ? "Cet accessoire nécessite des fentes latérales compatibles absentes sur cette série."
            : locale === "es"
              ? "Este accesorio requiere ranuras laterales compatibles que esta serie no incluye."
              : locale === "ja"
                ? "このアタッチメントは適合する側面キーホールが必要ですが、対象ラックには備わっていません。"
                : "该配件需要匹配的侧边钥匙孔结构，当前深蹲架系列未配备对应钥匙孔。";
      break;
    case "hole_spacing_drift":
      explanation =
        locale === "de"
          ? `Die kumulierte Mehrfachbolzen-Abweichung (${driftStr}) überschreitet das Limit von 1,5 mm.`
          : locale === "fr"
            ? `La dérive cumulée d'entraxe multi-axes (${driftStr}) dépasse la limite de 1,5 mm.`
            : locale === "es"
              ? `La desviación acumulada multipasador (${driftStr}) supera el límite de 1,5 mm.`
              : locale === "ja"
                ? `複数ピンの累積ピッチずれ（${driftStr}）が許容上限 1.5 mm を超えています。`
                : `多销累计孔距漂移达 ${driftStr}，超出 1.5 mm 物理上限，副销无法入孔。`;
      break;
    case "single_pin_downgrade":
      explanation =
        locale === "de"
          ? `Lochabstands-Abweichung (${driftStr}) verhindert Zweibolzen-Montage; nicht tragendes Zubehör ist mit einem Bolzen montierbar.`
          : locale === "fr"
            ? `La dérive d'entraxe (${driftStr}) empêche le montage bi-axe ; montage mono-axe possible (non porteur).`
            : locale === "es"
              ? `La desviación de paso (${driftStr}) impide doble pasador; puede montarse con un solo pasador (no estructural).`
              : locale === "ja"
                ? `ピッチずれ（${driftStr}）により 2 ピン固定は不可ですが、非耐荷重品のため 1 ピン装着が可能です。`
                : `多销孔距漂移（${driftStr}）导致双销无法同时入孔，但属非承重配件，可降级为单销安装。`;
      break;
    case "missing_4_sided_holes":
      explanation =
        locale === "de"
          ? "Zubehör benötigt 4-seitig gelochte Pfosten, diese Rack-Serie hat jedoch nur 2 Lochseiten."
          : locale === "fr"
            ? "L'accessoire exige des montants percés sur 4 faces, alors que cette série n'en a que 2."
            : locale === "es"
              ? "El accesorio requiere postes perforados en 4 caras, pero esta serie solo tiene 2 caras."
              : locale === "ja"
                ? "4 面穴支柱が必要なアタッチメントですが、対象シリーズは 2 面穴仕様です。"
                : "该配件要求立柱四面打孔，而当前深蹲架系列仅为两面打孔。";
      break;
    case "span_width_mismatch":
      explanation =
        locale === "de"
          ? `Innenbreiten-Abweichung (${widthDeltaStr}) überschreitet die zulässige Querstreben-Toleranz von ±2,0 mm.`
          : locale === "fr"
            ? `L'écart de largeur intérieure (${widthDeltaStr}) dépasse la tolérance de ±2,0 mm.`
            : locale === "es"
              ? `La diferencia de ancho interior (${widthDeltaStr}) supera la tolerancia de ±2,0 mm.`
              : locale === "ja"
                ? `ラック内幅の差（${widthDeltaStr}）がクロスメンバー許容差（±2.0 mm）を超えています。`
                : `架体内宽差值达 ${widthDeltaStr}，超出跨距横梁 ±2.0 mm 公差，无法跨越安装。`;
      break;
    case "proprietary_frame":
      explanation =
        locale === "de"
          ? "Proprietäre Rahmen- oder Aufnahmegeometrie; nicht mit markenfremdem Standardzubehör kompatibel."
          : locale === "fr"
            ? "Géométrie de cadre ou de fixation propriétaire incompatible avec les accessoires tiers."
            : locale === "es"
              ? "Geometría de bastidor o anclaje propietaria incompatible con accesorios de terceros."
              : locale === "ja"
                ? "専用フレームまたは独自固定構造のため、他社標準アタッチメントとは互換性がありません。"
                : "采用专有框架或专有接口结构，与跨品牌标准配件不兼容。";
      break;
    case "gusset_hole_interference":
      explanation =
        gussetNote ??
        (locale === "de"
          ? "Untere Knotenbleche blockieren die untersten Pfostenlöcher."
          : locale === "fr"
            ? "Les goussets inférieurs bloquent les trous les plus bas du montant."
            : locale === "es"
              ? "Las cartelas inferiores bloquean los orificios más bajos del poste."
              : locale === "ja"
                ? "底部の補強板が最下部の穴を塞ぎます。"
                : "底部平脚三角筋遮挡最下方若干立柱孔。");
      break;
    case "community_override":
      explanation =
        result.level === "L4_incompatible"
          ? locale === "de"
            ? "Durch Praxis- bzw. Herstellerprüfung als inkompatibel bestätigt."
            : locale === "fr"
              ? "Confirmé incompatible par vérification fabricant ou retour mesuré."
              : locale === "es"
                ? "Confirmado como incompatible mediante verificación oficial o medición real."
                : locale === "ja"
                  ? "公式仕様または実測検証により不適合と確認されています。"
                  : "经官方规格或实测核验确认不兼容，存在装卡冲突或安全风险。"
          : locale === "de"
            ? "Durch offizielle Spezifikation oder Messschieber-Prüfung verifizierte Kompatibilität."
            : locale === "fr"
              ? "Compatibilité confirmée par spécification officielle ou mesure réelle."
              : locale === "es"
                ? "Compatibilidad verificada por especificación oficial o medición real."
                : locale === "ja"
                  ? "公式仕様または実測検証により適合条件が確認されています。"
                  : "经官方规格或卡尺实测核验确认的兼容结论。";
      break;
  }

  if (benchZoneNote !== null && result.level !== "L4_incompatible") {
    explanation = `${explanation} ${benchZoneNote}`;
  }

  return {
    explanation,
    adapterNote: formatLocalizedAdapterNote(result, locale, unitSystem),
    gussetNote,
    benchZoneNote,
  };
}
