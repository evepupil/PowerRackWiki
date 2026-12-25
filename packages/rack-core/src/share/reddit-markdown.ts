import type { CompatibilityLevel, CompatibilityReasonCode, UnitSystem } from "@powerrack/catalog";
import { formatFeetInches, formatLength, inchesToMm, roundTo } from "@powerrack/catalog/units";
import type { NumericSpecDiffRow, ProbeInterchangePair, RackDiffResult } from "../compatibility/diff";
import type { CompatibilityResult } from "../compatibility/evaluate";
import type {
  ClearanceStatus,
  DualUnitMeasurement,
  SpaceEvaluationResult,
  SpaceRecommendationCode,
  SpaceSimulationInput,
} from "../space/clearances";

const LEVEL_LABELS: Record<CompatibilityLevel, string> = {
  L1_exact_fit: "L1 Exact Fit",
  L2_minor_play: "L2 Minor Play",
  L3_adapter_required: "L3 Adapter Required",
  L4_incompatible: "L4 Incompatible",
};

const REASON_LABELS: Record<CompatibilityReasonCode, string> = {
  exact_match: "Exact tolerance match",
  tube_play_uhmw_shim: "Tube clearance / UHMW shim",
  pin_slop_minor: "Minor pin-to-hole play",
  adapter_sleeve_needed: "Reducer sleeve required",
  keyhole_slot_compatible: "Side keyhole slot compatible",
  single_pin_downgrade: "Single-pin downgrade (non-structural)",
  pin_larger_than_hole: "Pin exceeds rack hole diameter",
  tube_too_tight: "Bracket too narrow for upright",
  hole_spacing_drift: "Multi-pin hole spacing drift",
  missing_4_sided_holes: "Requires 4-sided upright holes",
  missing_keyhole_slots: "Requires matching side keyhole slots",
  span_width_mismatch: "Inside width span mismatch",
  proprietary_frame: "Proprietary frame / mount",
  gusset_hole_interference: "Bottom gusset blocks lowest holes",
  community_override: "Verified caliper / spec override",
};

const SPEC_FIELD_LABELS: Record<NumericSpecDiffRow["field"], string> = {
  tube_front_mm: "Upright Front Width",
  tube_side_mm: "Upright Side Depth",
  hole_diameter_mm: "Hole Diameter",
  hole_spacing_main_mm: "Main Hole Spacing",
  hole_spacing_bench_mm: "Bench-Zone Hole Spacing",
  hole_faces: "Perforated Faces",
  inside_width_mm: "Inside Width",
  outside_width_mm: "Outside Width",
};

const PROBE_LABELS: Record<ProbeInterchangePair["probeType"], string> = {
  single_pin_j_cup: "Single-Pin 3-Side J-Cup",
  dual_pin_spotter_4_hole: "Dual-Pin Spotter Arm (4-Hole Span)",
  single_pin_accessory: "Single-Pin Accessory (Weight Horn)",
  crossmember_span: "Inside-Width Crossmember",
};

const IMPACT_LABELS: Record<"none" | "minor" | "breaking", string> = {
  none: "Match",
  minor: "Minor",
  breaking: "Breaking",
};

const STATUS_BADGES: Record<ClearanceStatus, string> = {
  safe: "PASS",
  warn: "WARN",
  danger: "FAIL",
};

const SPACE_RECOMMENDATION_TEXT: Record<SpaceRecommendationCode, string> = {
  use_short_barbell_72in: 'Use a 72" (1829 mm) short Olympic barbell',
  tight_plate_loading_consider_short_bar: 'Tight plate-loading margin; consider a 72" short bar',
  center_rack_in_room: "Re-center rack along room width",
  sleeve_pinch_risk_narrower_rack: "Narrower rack width needed to prevent collar pinch",
  watch_hands_near_sleeves: "Narrow sleeve clearance; mind hand placement",
  rack_exceeds_ceiling_choose_shorter_uprights: "Uprights exceed effective ceiling; pick shorter height",
  assemble_horizontal_and_slide_in: "Pre-assemble top crossmembers horizontally and tilt/slide in",
  flip_or_lower_pullup_bar_or_shorter_rack: "Flip or lower pull-up bar, or pick shorter uprights",
  invert_pullup_bar_for_extra_headroom: 'Invert pull-up bar (-6") to reach >= 18" headroom',
  switch_to_25lb_plates_for_ohp: 'Switch to 25 lb plates (saves 2.55") for standing OHP',
  perform_seated_overhead_press: "Perform seated overhead press",
  control_ohp_lockout_near_ceiling: "Tight overhead lockout margin; control top position",
  move_incline_bench_outside_or_use_30in_rack: 'Move incline bench outside rack or use >= 30" rack depth',
  level_floor_platform_or_shim_rack: "Build a leveled lifting platform or shim rack base",
  room_depth_exceeded_reduce_rack_or_gap:
    "Rack + rear stack + wall gap exceeds room depth; choose shallower rack or smaller wall gap",
  tight_front_room_depth: "Tight front walkout/bench clearance; reduce rear gap or rack depth for more working room",
};

const TRACKING_PARAMS = new Set([
  "a_aid",
  "ref",
  "tag",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "aff",
  "affiliate",
]);

function sanitizeCleanShareUrl(rawUrl?: string): string | null {
  if (rawUrl === undefined || rawUrl.trim() === "") {
    return null;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    for (const key of [...parsed.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function escapeCell(text: string): string {
  return text.replaceAll("|", "\\|").replaceAll("\n", " ").trim();
}

function formatSignedMm(value: number | null): string {
  if (value === null) {
    return "—";
  }
  const rounded = roundTo(value, 2);
  return `${rounded > 0 ? "+" : ""}${String(rounded)} mm`;
}

function formatDual(m: DualUnitMeasurement, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${String(m.mm)} mm (${String(m.inches)}")`;
  }
  return `${String(m.inches)}" (${String(m.mm)} mm)`;
}

export interface CompatibilityPairMarkdownInput {
  readonly kind: "pair";
  readonly rackName: string;
  readonly attachmentName: string;
  readonly result: CompatibilityResult;
  readonly unitSystem?: UnitSystem;
  readonly shareUrl?: string;
}

export interface CompatibilityDiffMarkdownInput {
  readonly kind: "diff";
  readonly diff: RackDiffResult;
  readonly unitSystem?: UnitSystem;
  readonly shareUrl?: string;
}

export type CompatibilityMarkdownInput = CompatibilityPairMarkdownInput | CompatibilityDiffMarkdownInput;

/**
 * 生成干净无废话、无推广链接的 r/homegym / Discord Markdown 兼容结论表。
 */
export function formatCompatibilityMarkdown(input: CompatibilityMarkdownInput): string {
  const unitSystem = input.unitSystem ?? "imperial";
  const cleanUrl = sanitizeCleanShareUrl(input.shareUrl);

  if (input.kind === "pair") {
    const { result } = input;
    const lines: string[] = [
      `### Compatibility Check: ${escapeCell(input.attachmentName)} on ${escapeCell(input.rackName)}`,
      "",
      "| Metric | Value |",
      "| :--- | :--- |",
      `| Verdict | **${LEVEL_LABELS[result.level]}** (${REASON_LABELS[result.reasonCode]}) |`,
      `| Evidence | ${result.evidenceOrigin === "override" ? "Measured / Verified Override" : "Geometry Tolerance Calc"} |`,
      `| Tube Delta (Front / Side) | ${formatSignedMm(result.tubeDeltaFrontMm)} / ${formatSignedMm(result.tubeDeltaSideMm)} |`,
      `| Pin Clearance | ${formatSignedMm(result.pinClearanceMm)} |`,
      `| Multi-Pin Drift | ${result.holeSpacingDriftMm !== null ? `${String(roundTo(result.holeSpacingDriftMm, 2))} mm${result.details.usedBenchZoneSpacing ? " (bench-zone spacing)" : ""}` : "N/A (single pin)"} |`,
      `| Suggested UHMW Shim | ${result.recommendedShimMm !== null ? `${String(result.recommendedShimMm)} mm per inner side` : "None"} |`,
    ];

    if (result.adapterNote !== null) {
      lines.push(`| Adapter / Setup Note | ${escapeCell(result.adapterNote)} |`);
    }
    if (result.safetyWarningCode !== null) {
      lines.push(
        "| Safety Notice | Load-bearing component: confirm manufacturer load rating and pin engagement before heavy use. |",
      );
    }
    if (result.gussetWarning !== undefined) {
      lines.push(`| Flat-Foot Gusset | ${escapeCell(result.gussetWarning.note)} |`);
    }

    if (cleanUrl !== null) {
      lines.push("", `Specs & calculator link: ${cleanUrl}`);
    }

    return lines.join("\n");
  }

  const { diff } = input;
  const formatSpecValue = (field: NumericSpecDiffRow["field"], value: number | null): string => {
    if (value === null) {
      return "—";
    }
    if (field === "hole_faces") {
      return `${String(value)}-sided`;
    }
    return formatLength(value, unitSystem, 2);
  };

  const lines: string[] = [
    `### Rack Spec Comparison: ${escapeCell(diff.leftLabel)} vs ${escapeCell(diff.rightLabel)}`,
    "",
    `| Spec | ${escapeCell(diff.leftLabel)} | ${escapeCell(diff.rightLabel)} | Delta | Impact |`,
    "| :--- | :--- | :--- | :--- | :--- |",
  ];

  for (const row of diff.specDiffs) {
    const deltaLabel =
      row.field === "hole_faces"
        ? row.deltaMm !== null
          ? `${row.deltaMm > 0 ? "+" : ""}${String(row.deltaMm)}`
          : "—"
        : formatSignedMm(row.deltaMm);
    lines.push(
      `| ${SPEC_FIELD_LABELS[row.field]} | ${formatSpecValue(row.field, row.leftMm)} | ${formatSpecValue(row.field, row.rightMm)} | ${deltaLabel} | ${IMPACT_LABELS[row.impact]} |`,
    );
  }

  lines.push(
    "",
    "#### Directional Attachment Interchange",
    "",
    `| Probe | ${escapeCell(diff.leftLabel)} → ${escapeCell(diff.rightLabel)} | ${escapeCell(diff.rightLabel)} → ${escapeCell(diff.leftLabel)} |`,
    "| :--- | :--- | :--- |",
  );

  for (const probe of diff.syntheticProbes) {
    lines.push(
      `| ${PROBE_LABELS[probe.probeType]} | ${LEVEL_LABELS[probe.leftOnRight.level]} (${REASON_LABELS[probe.leftOnRight.reasonCode]}) | ${LEVEL_LABELS[probe.rightOnLeft.level]} (${REASON_LABELS[probe.rightOnLeft.reasonCode]}) |`,
    );
  }

  if (cleanUrl !== null) {
    lines.push("", `Comparison link: ${cleanUrl}`);
  }

  return lines.join("\n");
}

export interface SpaceMarkdownInput {
  readonly title?: string;
  readonly rackLabel?: string;
  readonly simulation: SpaceSimulationInput;
  readonly evaluation: SpaceEvaluationResult;
  readonly unitSystem?: UnitSystem;
  readonly shareUrl?: string;
}

/**
 * 生成干净无废话、无推广链接的 r/homegym / Discord 车库空间校验 Markdown 结论表。
 */
export function formatSpaceMarkdown(input: SpaceMarkdownInput): string {
  const unitSystem = input.unitSystem ?? "imperial";
  const { simulation: sim, evaluation: evalRes } = input;
  const cleanUrl = sanitizeCleanShareUrl(input.shareUrl);

  const heading = input.title ?? "Home Gym Space Clearance Check";
  const roomSummary =
    unitSystem === "metric"
      ? `${String(roundTo(inchesToMm(sim.roomWidthIn, 1), 0))} × ${String(roundTo(inchesToMm(sim.roomDepthIn, 1), 0))} × ${String(roundTo(inchesToMm(sim.roomHeightIn, 1), 0))} mm`
      : `${formatFeetInches(inchesToMm(sim.roomWidthIn, 1))} W × ${formatFeetInches(inchesToMm(sim.roomDepthIn, 1))} D × ${formatFeetInches(inchesToMm(sim.roomHeightIn, 1))} H`;

  const rackSummary = `${input.rackLabel !== undefined ? `${escapeCell(input.rackLabel)} — ` : ""}${formatLength(inchesToMm(sim.rackHeightIn, 2), unitSystem, 1)} H × ${formatLength(inchesToMm(sim.rackDepthIn, 2), unitSystem, 1)} D × ${formatLength(inchesToMm(sim.rackOuterWidthIn, 2), unitSystem, 1)} W`;

  const noteFor = (codes: readonly SpaceRecommendationCode[], fallback: string): string => {
    if (codes.length === 0) {
      return fallback;
    }
    return codes.map((code) => SPACE_RECOMMENDATION_TEXT[code]).join("; ");
  };

  const { checks } = evalRes;
  const lines: string[] = [
    `### ${escapeCell(heading)}`,
    "",
    `- **Room**: ${roomSummary} (Effective ceiling: ${formatDual(evalRes.effectiveCeiling, unitSystem)})`,
    `- **Rack**: ${rackSummary} | **Pull-up mount**: ${sim.pullupMount}`,
    `- **Barbell / Plates**: ${formatLength(inchesToMm(sim.barbellLengthIn, 2), unitSystem, 1)} bar, ${formatLength(inchesToMm(sim.plateDiameterIn, 2), unitSystem, 1)} plates | **Lifter height**: ${unitSystem === "metric" ? formatLength(inchesToMm(sim.userHeightIn, 1), "metric", 0) : formatFeetInches(inchesToMm(sim.userHeightIn, 1))}`,
    `- **Overall Verdict**: **${STATUS_BADGES[evalRes.overallStatus]}**`,
    "",
    "| Check | Measured | Status | Note |",
    "| :--- | :--- | :---: | :--- |",
    `| Plate Loading Clearance (min side) | ${formatDual(checks.plateLoading.value, unitSystem)} | ${STATUS_BADGES[checks.plateLoading.status]} | ${escapeCell(noteFor(checks.plateLoading.recommendations, "Comfortable loading room on both sides"))} |`,
    `| Sleeve Pinch Clearance | ${formatDual(checks.sleevePinch.value, unitSystem)} | ${STATUS_BADGES[checks.sleevePinch.status]} | ${escapeCell(noteFor(checks.sleevePinch.recommendations, "Adequate gap between uprights and collars"))} |`,
    `| Rack Height & Assembly Margin | ${formatDual(checks.rackHeight.value, unitSystem)} | ${STATUS_BADGES[checks.rackHeight.status]} | ${escapeCell(noteFor(checks.rackHeight.recommendations, "Clears ceiling with assembly margin"))} |`,
    `| Pull-Up Headroom (${sim.pullupMount}) | ${formatDual(checks.pullupHeadroom.value, unitSystem)} | ${STATUS_BADGES[checks.pullupHeadroom.status]} | ${escapeCell(noteFor(checks.pullupHeadroom.recommendations, "Clear headroom above pull-up bar"))} |`,
    `| Standing OHP Clearance | ${formatDual(checks.overheadPress.value, unitSystem)} | ${STATUS_BADGES[checks.overheadPress.status]} | ${escapeCell(noteFor(checks.overheadPress.recommendations, "Clears ceiling at full lockout"))} |`,
    `| Room Depth & Front Clearance | ${formatDual(checks.roomDepth.value, unitSystem)} | ${STATUS_BADGES[checks.roomDepth.status]} | ${escapeCell(noteFor(checks.roomDepth.recommendations, "Sufficient front working room within room depth"))} |`,
    `| Incline Bench (${sim.benchPosition}, ${String(sim.inclineAngleDeg)}°) | ${formatDual(checks.inclineBench.rackDepth, unitSystem)} | ${STATUS_BADGES[checks.inclineBench.status]} | ${escapeCell(noteFor(checks.inclineBench.recommendations, "No shallow-rack incline interference"))} |`,
    `| Floor Slope Drop | ${formatDual(checks.floorSlope.value, unitSystem)} | ${STATUS_BADGES[checks.floorSlope.status]} | ${escapeCell(noteFor(checks.floorSlope.recommendations, "Minimal floor slope across footprint"))} |`,
  ];

  if (cleanUrl !== null) {
    lines.push("", `Interactive blueprint link: ${cleanUrl}`);
  }

  return lines.join("\n");
}
