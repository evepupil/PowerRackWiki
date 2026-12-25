import type {
  Attachment,
  CompatibilityLevel,
  CompatibilityOverride,
  HoleFaces,
  RackModel,
  RackSeries,
  UnitSystem,
} from "@powerrack/catalog";
import { formatHoleDiameter, inchesToMm, mmToInches, roundTo } from "@powerrack/catalog/units";
import { evaluateCompatibility, type CompatibilityResult } from "./evaluate";

export interface CustomRackSpecInput {
  readonly label: string;
  readonly unitSystem?: UnitSystem;
  readonly tubeFront: number;
  readonly tubeSide: number;
  readonly holeDiameter: number;
  readonly holeSpacingMain: number;
  readonly holeSpacingBench?: number | null;
  readonly holeClearanceMm?: number;
  readonly holeFaces?: HoleFaces;
  readonly insideWidth?: number | null;
  readonly outsideWidth?: number | null;
  readonly hasKeyholeSlots?: boolean;
  readonly keyholePinMm?: number | null;
  readonly hardwareBoltNominal?: string;
}

export interface RackComparisonTarget {
  readonly label?: string;
  readonly series: RackSeries;
  readonly model?: RackModel;
}

export type DiffImpact = "none" | "minor" | "breaking";

export interface NumericSpecDiffRow {
  readonly field:
    | "tube_front_mm"
    | "tube_side_mm"
    | "hole_diameter_mm"
    | "hole_spacing_main_mm"
    | "hole_spacing_bench_mm"
    | "hole_faces"
    | "inside_width_mm"
    | "outside_width_mm";
  readonly leftMm: number | null;
  readonly rightMm: number | null;
  readonly deltaMm: number | null;
  readonly deltaInches: number | null;
  readonly impact: DiffImpact;
  readonly note: string;
}

export interface ProbeInterchangePair {
  readonly probeType: "single_pin_j_cup" | "dual_pin_spotter_4_hole" | "single_pin_accessory" | "crossmember_span";
  readonly leftOnRight: CompatibilityResult;
  readonly rightOnLeft: CompatibilityResult;
  readonly isAsymmetric: boolean;
}

export interface CatalogInterchangeDirection {
  readonly totalEvaluated: number;
  readonly counts: Record<CompatibilityLevel, number>;
  readonly results: readonly {
    readonly attachment: Attachment;
    readonly evaluation: CompatibilityResult;
  }[];
}

export interface RackDiffResult {
  readonly leftLabel: string;
  readonly rightLabel: string;
  readonly leftSeries: RackSeries;
  readonly rightSeries: RackSeries;
  readonly specDiffs: readonly NumericSpecDiffRow[];
  readonly hardwareBoltLeft: string | null;
  readonly hardwareBoltRight: string | null;
  readonly syntheticProbes: readonly ProbeInterchangePair[];
  readonly isDirectionallyAsymmetric: boolean;
  readonly leftAttachmentsOnRight: CatalogInterchangeDirection;
  readonly rightAttachmentsOnLeft: CatalogInterchangeDirection;
}

function toMm(value: number, unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? inchesToMm(value, 4) : roundTo(value, 4);
}

function slugifyLabel(label: string): string {
  const cleaned = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned === "" ? "custom-rack" : cleaned;
}

/**
 * 将用户手动输入的毫米或英寸自定义架体规格标准化为 RackSeries（及可选 RackModel）。
 */
export function createCustomRackTarget(input: CustomRackSpecInput): RackComparisonTarget {
  const unitSystem: UnitSystem = input.unitSystem ?? "metric";
  const slug = slugifyLabel(input.label);
  const tubeFrontMm = toMm(input.tubeFront, unitSystem);
  const tubeSideMm = toMm(input.tubeSide, unitSystem);
  const holeDiameterMm = toMm(input.holeDiameter, unitSystem);
  const holeSpacingMainMm = toMm(input.holeSpacingMain, unitSystem);
  const holeSpacingBenchMm =
    input.holeSpacingBench !== undefined && input.holeSpacingBench !== null
      ? toMm(input.holeSpacingBench, unitSystem)
      : null;
  const hasKeyhole = input.hasKeyholeSlots ?? false;
  const keyholePinMm = hasKeyhole ? (input.keyholePinMm ?? 15.875) : null;

  const series: RackSeries = {
    id: `custom-${slug}`,
    brand_slug: `custom-${slug}`,
    name: input.label.trim() === "" ? "Custom Rack" : input.label.trim(),
    generation: "Custom",
    tube_front_mm: tubeFrontMm,
    tube_side_mm: tubeSideMm,
    tube_width_nominal: `${String(roundTo(tubeFrontMm, 1))}×${String(roundTo(tubeSideMm, 1))} mm`,
    hole_diameter_mm: holeDiameterMm,
    hole_diameter_nominal: formatHoleDiameter(holeDiameterMm, unitSystem),
    hole_clearance_mm: input.holeClearanceMm ?? 0.5,
    hole_spacing_main_mm: holeSpacingMainMm,
    hole_spacing_bench_mm: holeSpacingBenchMm,
    hole_faces: input.holeFaces ?? 4,
    has_keyhole_slots: hasKeyhole,
    keyhole_pin_mm: keyholePinMm,
    ...(input.hardwareBoltNominal !== undefined ? { hardware_bolt_nominal: input.hardwareBoltNominal } : {}),
    confidence: "estimated",
    source_url: "https://powerrackwiki.com/compatibility/",
    source_kind: "community",
    last_verified_at: "2026-12-24",
  };

  const hasWidth =
    (input.insideWidth !== undefined && input.insideWidth !== null) ||
    (input.outsideWidth !== undefined && input.outsideWidth !== null);

  if (!hasWidth) {
    return { label: series.name, series };
  }

  const insideWidthMm =
    input.insideWidth !== undefined && input.insideWidth !== null ? toMm(input.insideWidth, unitSystem) : null;
  const outsideWidthMm =
    input.outsideWidth !== undefined && input.outsideWidth !== null ? toMm(input.outsideWidth, unitSystem) : null;

  const model: RackModel = {
    slug: `custom-model-${slug}`,
    series_id: series.id,
    brand_slug: series.brand_slug,
    name: series.name,
    structure_type: "four_post",
    availability: "current",
    inside_width_mm: insideWidthMm,
    outside_width_mm: outsideWidthMm,
    has_bottom_gusset: false,
    gusset_blocked_holes: 0,
    is_proprietary_frame: false,
    weight_capacity_kg: null,
    anchor_required: false,
    confidence: "estimated",
    source_url: "https://powerrackwiki.com/compatibility/",
    source_kind: "community",
    last_verified_at: "2026-12-24",
  };

  return { label: series.name, series, model };
}

function classifyTubeDiff(deltaMm: number | null): { impact: DiffImpact; note: string } {
  if (deltaMm === null || Math.abs(deltaMm) <= 0.1) {
    return { impact: "none", note: "Identical upright cross-section." };
  }
  if (Math.abs(deltaMm) <= 1.8) {
    return {
      impact: "minor",
      note: `Directional ${String(roundTo(Math.abs(deltaMm), 2))} mm gap: larger-tube wrap attachments fit smaller posts with UHMW shims, but reverse direction binds.`,
    };
  }
  return {
    impact: "breaking",
    note: `${String(roundTo(Math.abs(deltaMm), 2))} mm upright difference prevents wrap attachment interchange.`,
  };
}

function classifyHoleDiameterDiff(deltaMm: number | null): { impact: DiffImpact; note: string } {
  if (deltaMm === null || Math.abs(deltaMm) <= 0.2) {
    return { impact: "none", note: "Matching pin/hole diameter ecosystem." };
  }
  if (Math.abs(deltaMm) <= 2.2) {
    return {
      impact: "minor",
      note: `${String(roundTo(Math.abs(deltaMm), 2))} mm hole difference causes minor pin play in one direction and interference in the other.`,
    };
  }
  return {
    impact: "breaking",
    note: `${String(roundTo(Math.abs(deltaMm), 2))} mm hole size gap requires reducer sleeves one way and blocks larger pins the other way.`,
  };
}

function classifySpacingDiff(deltaMm: number | null): { impact: DiffImpact; note: string } {
  if (deltaMm === null || Math.abs(deltaMm) <= 0.1) {
    return { impact: "none", note: "Identical hole spacing." };
  }
  const fourHoleDrift = roundTo(Math.abs(deltaMm) * 4, 2);
  if (fourHoleDrift > 1.5) {
    return {
      impact: "breaking",
      note: `${String(roundTo(Math.abs(deltaMm), 2))} mm per-hole difference accumulates to ${String(fourHoleDrift)} mm over 4 holes, blocking dual-pin attachments.`,
    };
  }
  return {
    impact: "minor",
    note: `${String(roundTo(Math.abs(deltaMm), 2))} mm spacing difference; single-pin attachments unaffected.`,
  };
}

function classifyWidthDiff(deltaMm: number | null): { impact: DiffImpact; note: string } {
  if (deltaMm === null) {
    return { impact: "none", note: "Width not specified for both racks." };
  }
  if (Math.abs(deltaMm) <= 2.0) {
    return { impact: "none", note: "Inside span within ±2.0 mm crossmember tolerance." };
  }
  return {
    impact: "breaking",
    note: `${String(roundTo(Math.abs(deltaMm), 2))} mm width difference prevents crossmember and pull-up bar swapping.`,
  };
}

function buildProbeAttachment(target: RackComparisonTarget, probeType: ProbeInterchangePair["probeType"]): Attachment {
  const series = target.series;
  const base: Attachment = {
    slug: `probe-${series.id}-${probeType}`,
    brand_slug: series.brand_slug,
    name: `${series.name} ${probeType}`,
    category:
      probeType === "single_pin_j_cup"
        ? "j_cup"
        : probeType === "dual_pin_spotter_4_hole"
          ? "spotter_arms"
          : probeType === "crossmember_span"
            ? "dip_attachment"
            : "weight_horn",
    mount_type:
      probeType === "single_pin_j_cup" || probeType === "dual_pin_spotter_4_hole"
        ? "wrap_3_side"
        : probeType === "crossmember_span"
          ? "span_crossmember"
          : "pin_only",
    pin_diameter_mm: series.hole_diameter_mm,
    pin_count: probeType === "dual_pin_spotter_4_hole" ? 2 : 1,
    pin_center_span_mm: probeType === "dual_pin_spotter_4_hole" ? roundTo(series.hole_spacing_main_mm * 4, 2) : null,
    target_tube_front_mm: series.tube_front_mm,
    target_tube_side_mm: series.tube_side_mm,
    target_inside_width_mm: probeType === "crossmember_span" ? (target.model?.inside_width_mm ?? null) : null,
    requires_4_sided_holes: false,
    uhmw_lined: true,
    is_safety_critical: probeType === "single_pin_j_cup" || probeType === "dual_pin_spotter_4_hole",
    downgrade_single_pin_ok: false,
    weight_capacity_kg: 453.59,
    msrp_cents: null,
    currency: "USD",
    regions: ["NA", "EU", "UK", "JP"],
    product_url: "https://powerrackwiki.com/compatibility/",
    availability: "current",
    confidence: "estimated",
    source_url: "https://powerrackwiki.com/compatibility/",
    source_kind: "official",
    last_verified_at: "2026-12-24",
  };
  return base;
}

function attachmentBelongsToSeries(
  attachment: Attachment,
  source: RackComparisonTarget,
  overrides?: readonly CompatibilityOverride[],
): boolean {
  const series = source.series;
  if (attachment.brand_slug !== series.brand_slug) {
    return false;
  }

  // Match upright tube cross-section within tight series tolerance (separates 2x2 / 2x3 / 70mm / 75mm / 76.2mm / 80mm)
  if (
    attachment.target_tube_front_mm !== null &&
    Math.abs(attachment.target_tube_front_mm - series.tube_front_mm) > 0.5
  ) {
    return false;
  }
  if (attachment.target_tube_side_mm !== null && Math.abs(attachment.target_tube_side_mm - series.tube_side_mm) > 0.5) {
    return false;
  }

  // Match 4-sided hole requirement
  if (attachment.requires_4_sided_holes && series.hole_faces < 4) {
    return false;
  }

  // Match pin/hole ecosystem (separates 1" vs 5/8" series such as Monster vs Monster Lite, PR-5000 vs PR-4000, PRx V1 vs V2)
  if (attachment.mount_type === "keyhole") {
    if (!series.has_keyhole_slots || series.keyhole_pin_mm === null) {
      return false;
    }
    if (attachment.pin_diameter_mm !== null && Math.abs(attachment.pin_diameter_mm - series.keyhole_pin_mm) > 0.5) {
      return false;
    }
  } else if (attachment.pin_diameter_mm !== null) {
    const effectiveMaxHole = series.hole_diameter_mm + Math.max(series.hole_clearance_mm, 0.2);
    if (attachment.pin_diameter_mm > effectiveMaxHole + 1e-6) {
      return false;
    }
    // Exclude undersized pins that require a reducer sleeve (e.g., 5/8" attachment on a 1" series)
    if (series.hole_diameter_mm - attachment.pin_diameter_mm > 2.2 + 1e-6) {
      return false;
    }
  }

  // Respect explicit series/model incompatibility overrides on the source rack itself
  if (overrides !== undefined && overrides.length > 0) {
    const selfEval = evaluateCompatibility(series, attachment, {
      ...(source.model !== undefined ? { rackModel: source.model } : {}),
      overrides,
    });
    if (selfEval.level === "L4_incompatible") {
      return false;
    }
  }

  return true;
}

function evaluateSeriesCatalogDirection(
  source: RackComparisonTarget,
  destination: RackComparisonTarget,
  attachments: readonly Attachment[],
  overrides?: readonly CompatibilityOverride[],
): CatalogInterchangeDirection {
  const counts: Record<CompatibilityLevel, number> = {
    L1_exact_fit: 0,
    L2_minor_play: 0,
    L3_adapter_required: 0,
    L4_incompatible: 0,
  };
  const results: { attachment: Attachment; evaluation: CompatibilityResult }[] = [];

  for (const attachment of attachments) {
    if (!attachmentBelongsToSeries(attachment, source, overrides)) {
      continue;
    }
    const evaluation = evaluateCompatibility(destination.series, attachment, {
      ...(destination.model !== undefined ? { rackModel: destination.model } : {}),
      ...(overrides !== undefined ? { overrides } : {}),
    });
    counts[evaluation.level] += 1;
    results.push({ attachment, evaluation });
  }

  return {
    totalEvaluated: results.length,
    counts,
    results,
  };
}

/**
 * 模式 B：双架体逐项毫米差值对比 + 双向配件互换单向差异摘要。
 */
export function compareRacks(
  left: RackComparisonTarget,
  right: RackComparisonTarget,
  options?: {
    readonly attachments?: readonly Attachment[];
    readonly overrides?: readonly CompatibilityOverride[];
  },
): RackDiffResult {
  const leftLabel = left.label ?? left.model?.name ?? left.series.name;
  const rightLabel = right.label ?? right.model?.name ?? right.series.name;

  const makeRow = (
    field: NumericSpecDiffRow["field"],
    leftVal: number | null,
    rightVal: number | null,
    classifier: (delta: number | null) => { impact: DiffImpact; note: string },
    isCount = false,
  ): NumericSpecDiffRow => {
    const deltaMm = leftVal !== null && rightVal !== null ? roundTo(rightVal - leftVal, 3) : null;
    const deltaInches = deltaMm !== null && !isCount ? mmToInches(deltaMm, 4) : null;
    const classified = classifier(deltaMm);
    return {
      field,
      leftMm: leftVal,
      rightMm: rightVal,
      deltaMm,
      deltaInches,
      impact: classified.impact,
      note: classified.note,
    };
  };

  const specDiffs: NumericSpecDiffRow[] = [
    makeRow("tube_front_mm", left.series.tube_front_mm, right.series.tube_front_mm, classifyTubeDiff),
    makeRow("tube_side_mm", left.series.tube_side_mm, right.series.tube_side_mm, classifyTubeDiff),
    makeRow("hole_diameter_mm", left.series.hole_diameter_mm, right.series.hole_diameter_mm, classifyHoleDiameterDiff),
    makeRow(
      "hole_spacing_main_mm",
      left.series.hole_spacing_main_mm,
      right.series.hole_spacing_main_mm,
      classifySpacingDiff,
    ),
    makeRow("hole_spacing_bench_mm", left.series.hole_spacing_bench_mm, right.series.hole_spacing_bench_mm, (delta) => {
      if (left.series.hole_spacing_bench_mm === null && right.series.hole_spacing_bench_mm === null) {
        return { impact: "none", note: "Neither series uses distinct bench-zone spacing." };
      }
      if (delta === null) {
        return { impact: "minor", note: "Only one series includes tighter bench-zone hole spacing." };
      }
      return classifySpacingDiff(delta);
    }),
    makeRow(
      "hole_faces",
      left.series.hole_faces,
      right.series.hole_faces,
      (delta) => {
        if (delta === null || delta === 0) {
          return { impact: "none", note: "Both series have the same number of perforated upright faces." };
        }
        return {
          impact: "breaking",
          note: "4-sided attachments cannot mount on a 2-sided upright.",
        };
      },
      true,
    ),
    makeRow(
      "inside_width_mm",
      left.model?.inside_width_mm ?? null,
      right.model?.inside_width_mm ?? null,
      classifyWidthDiff,
    ),
    makeRow(
      "outside_width_mm",
      left.model?.outside_width_mm ?? null,
      right.model?.outside_width_mm ?? null,
      (delta) => {
        if (delta === null) {
          return { impact: "none", note: "Outside width not specified for both racks." };
        }
        if (Math.abs(delta) <= 5) {
          return { impact: "none", note: "Nearly identical outside upright width." };
        }
        return {
          impact: "minor",
          note: `${String(roundTo(Math.abs(delta), 1))} mm outside width difference affects barbell sleeve clearance.`,
        };
      },
    ),
  ];

  const probeTypes: ProbeInterchangePair["probeType"][] = [
    "single_pin_j_cup",
    "dual_pin_spotter_4_hole",
    "single_pin_accessory",
  ];
  if (
    left.model?.inside_width_mm !== undefined &&
    left.model.inside_width_mm !== null &&
    right.model?.inside_width_mm !== undefined &&
    right.model.inside_width_mm !== null
  ) {
    probeTypes.push("crossmember_span");
  }

  const syntheticProbes: ProbeInterchangePair[] = probeTypes.map((probeType) => {
    const leftProbe = buildProbeAttachment(left, probeType);
    const rightProbe = buildProbeAttachment(right, probeType);
    const leftOnRight = evaluateCompatibility(right.series, leftProbe, {
      ...(right.model !== undefined ? { rackModel: right.model } : {}),
    });
    const rightOnLeft = evaluateCompatibility(left.series, rightProbe, {
      ...(left.model !== undefined ? { rackModel: left.model } : {}),
    });
    return {
      probeType,
      leftOnRight,
      rightOnLeft,
      isAsymmetric: leftOnRight.level !== rightOnLeft.level || leftOnRight.reasonCode !== rightOnLeft.reasonCode,
    };
  });

  const attachments = options?.attachments ?? [];
  const leftAttachmentsOnRight = evaluateSeriesCatalogDirection(left, right, attachments, options?.overrides);
  const rightAttachmentsOnLeft = evaluateSeriesCatalogDirection(right, left, attachments, options?.overrides);

  const isDirectionallyAsymmetric = syntheticProbes.some((probe) => probe.isAsymmetric);

  return {
    leftLabel,
    rightLabel,
    leftSeries: left.series,
    rightSeries: right.series,
    specDiffs,
    hardwareBoltLeft: left.series.hardware_bolt_nominal ?? null,
    hardwareBoltRight: right.series.hardware_bolt_nominal ?? null,
    syntheticProbes,
    isDirectionallyAsymmetric,
    leftAttachmentsOnRight,
    rightAttachmentsOnLeft,
  };
}
