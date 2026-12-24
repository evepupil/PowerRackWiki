import {
  formatHoleDiameter,
  roundTo,
  type CompatibilityLevel,
  type CompatibilityOverride,
  type CompatibilityReasonCode,
  type RackModel,
  type RackSeries,
  type SafetyWarningCode,
  type Attachment,
} from "@powerrack/catalog";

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
  readonly attachmentPinCount: number;
  readonly attachmentPinSpanMm: number | null;
  readonly rackInsideWidthMm: number | null;
  readonly attachmentTargetInsideWidthMm: number | null;
  readonly insideWidthDeltaMm: number | null;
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

function isWrapMount(mountType: Attachment["mount_type"]): boolean {
  return mountType === "wrap_3_side" || mountType === "wrap_4_side";
}

function formatAdapterSleeveNote(pinDiameterMm: number, holeDiameterMm: number, isSafetyCritical: boolean): string {
  const pinLabel = `${formatHoleDiameter(pinDiameterMm, "imperial")} (${String(roundTo(pinDiameterMm, 2))} mm)`;
  const holeLabel = `${formatHoleDiameter(holeDiameterMm, "imperial")} (${String(roundTo(holeDiameterMm, 2))} mm)`;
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

  const rackHoleEffectiveMaxMm = roundTo(
    Math.min(
      rackSeries.hole_diameter_mm + rackSeries.hole_clearance_mm,
      rackSeries.hole_diameter_mm + PIN_OVERSIZE_TOLERANCE_MM,
    ),
    4,
  );

  const holeSpacingDriftMm =
    attachment.pin_count >= 2 && attachment.pin_center_span_mm !== null
      ? calculateHoleSpacingDriftMm(attachment.pin_center_span_mm, rackSeries.hole_spacing_main_mm)
      : null;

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

  // 4. Wrap bracket tube fit checks (directional)
  const wrapMount = isWrapMount(attachment.mount_type);
  const tubeDeltas: number[] = [];
  if (tubeDeltaFrontMm !== null) {
    tubeDeltas.push(tubeDeltaFrontMm);
  }
  if (tubeDeltaSideMm !== null) {
    tubeDeltas.push(tubeDeltaSideMm);
  }
  const minTubeDelta = tubeDeltas.length > 0 ? Math.min(...tubeDeltas) : null;
  const maxTubeDelta = tubeDeltas.length > 0 ? Math.max(...tubeDeltas) : null;

  if (wrapMount && minTubeDelta !== null && minTubeDelta < WRAP_TIGHT_LIMIT_MM - EPSILON_MM) {
    hardConflictReasons.push("tube_too_tight");
    explanations.push(
      `Wrap bracket is ${String(Math.abs(minTubeDelta))} mm undersized for the upright and will bind on installation.`,
    );
  } else if (wrapMount && maxTubeDelta !== null && maxTubeDelta > WRAP_SHIM_MAX_MM + EPSILON_MM) {
    hardConflictReasons.push("tube_play_uhmw_shim");
    explanations.push(
      `Wrap bracket gap (+${String(maxTubeDelta)} mm) exceeds the maximum ${String(WRAP_SHIM_MAX_MM)} mm shimable clearance.`,
    );
  }

  // 5. Pin larger than effective hole check
  if (attachment.pin_diameter_mm !== null) {
    const exceedsMeasuredClearance =
      attachment.pin_diameter_mm > rackSeries.hole_diameter_mm + rackSeries.hole_clearance_mm + EPSILON_MM;
    const exceedsNominalTolerance =
      attachment.pin_diameter_mm > rackSeries.hole_diameter_mm + PIN_OVERSIZE_TOLERANCE_MM + EPSILON_MM;
    if (exceedsMeasuredClearance || exceedsNominalTolerance) {
      hardConflictReasons.push("pin_larger_than_hole");
      explanations.push(
        `Attachment pin (${String(roundTo(attachment.pin_diameter_mm, 2))} mm) exceeds the rack hole diameter (${String(roundTo(rackSeries.hole_diameter_mm, 2))} mm).`,
      );
    }
  }

  // 6. Multi-pin cumulative spacing drift check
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
      attachmentPinCount: attachment.pin_count,
      attachmentPinSpanMm: attachment.pin_center_span_mm,
      rackInsideWidthMm,
      attachmentTargetInsideWidthMm,
      insideWidthDeltaMm,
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

  const hasWrapMinorPlay =
    wrapMount &&
    maxTubeDelta !== null &&
    maxTubeDelta > WRAP_SHIM_MIN_MM + EPSILON_MM &&
    maxTubeDelta <= WRAP_SHIM_MAX_MM + EPSILON_MM;

  if (hardConflictReasons.length > 0) {
    level = "L4_incompatible";
    reasonCode = hardConflictReasons[0] ?? "proprietary_frame";
  } else {
    if (hasWrapMinorPlay) {
      recommendedShimMm = calculateRecommendedShimMm(maxTubeDelta);
    }

    // L3 checks: undersized pin (keyhole or adapter sleeve) and non-critical single-pin downgrade
    const isUndersizedPin =
      attachment.pin_diameter_mm !== null && pinClearanceMm !== null && pinClearanceMm > PIN_SLOP_MAX_MM + EPSILON_MM;

    if (isUndersizedPin && attachment.pin_diameter_mm !== null) {
      level = "L3_adapter_required";
      const keyholeMatches =
        rackSeries.has_keyhole_slots &&
        rackSeries.keyhole_pin_mm !== null &&
        (attachment.pin_count <= 1 || attachment.mount_type === "keyhole") &&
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
    } else if (hasWrapMinorPlay && recommendedShimMm !== null) {
      level = "L2_minor_play";
      reasonCode = "tube_play_uhmw_shim";
      explanations.push(
        `Wrap bracket has +${String(maxTubeDelta)} mm lateral clearance on this upright; apply ${String(recommendedShimMm)} mm UHMW tape per inner side to remove play.`,
      );
    } else if (
      pinClearanceMm !== null &&
      pinClearanceMm > PIN_SLOP_MIN_MM + EPSILON_MM &&
      pinClearanceMm <= PIN_SLOP_MAX_MM + EPSILON_MM
    ) {
      level = "L2_minor_play";
      reasonCode = "pin_slop_minor";
      explanations.push(
        `Pin-to-hole clearance is ${String(roundTo(pinClearanceMm, 2))} mm (within 1.5–2.2 mm minor play range); functional with slight vertical wobble.`,
      );
    } else {
      explanations.push(
        "Upright tube cross-section, pin diameter, and hole spacing match within tight engineering tolerances.",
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
    attachmentPinCount: attachment.pin_count,
    attachmentPinSpanMm: attachment.pin_center_span_mm,
    rackInsideWidthMm,
    attachmentTargetInsideWidthMm,
    insideWidthDeltaMm,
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
