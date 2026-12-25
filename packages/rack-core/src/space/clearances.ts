import { inchesToMm, mmToInches, roundTo } from "@powerrack/catalog/units";
import {
  BARBELL_PRESETS,
  PLATE_PRESETS,
  PULLUP_MOUNT_PRESETS,
  ROOM_PRESETS,
  type BenchPosition,
  type PullupMountMode,
  type RoomPresetId,
} from "./presets";

export type ClearanceStatus = "safe" | "warn" | "danger";

export type SpaceRecommendationCode =
  | "use_short_barbell_72in"
  | "tight_plate_loading_consider_short_bar"
  | "center_rack_in_room"
  | "sleeve_pinch_risk_narrower_rack"
  | "watch_hands_near_sleeves"
  | "rack_exceeds_ceiling_choose_shorter_uprights"
  | "assemble_horizontal_and_slide_in"
  | "flip_or_lower_pullup_bar_or_shorter_rack"
  | "invert_pullup_bar_for_extra_headroom"
  | "switch_to_25lb_plates_for_ohp"
  | "perform_seated_overhead_press"
  | "control_ohp_lockout_near_ceiling"
  | "move_incline_bench_outside_or_use_30in_rack"
  | "level_floor_platform_or_shim_rack"
  | "room_depth_exceeded_reduce_rack_or_gap"
  | "tight_front_room_depth";

export interface DualUnitMeasurement {
  readonly inches: number;
  readonly mm: number;
}

export interface SpaceSimulationInput {
  readonly roomWidthIn: number;
  readonly roomDepthIn: number;
  readonly roomHeightIn: number;
  readonly matThicknessIn: number;
  readonly ceilingObstructionIn: number;
  readonly floorSlopeInPerFt: number;
  readonly userHeightIn: number;
  readonly armReachRatio: number;
  readonly barbellLengthIn: number;
  readonly barbellInnerCollarIn: number;
  readonly plateDiameterIn: number;
  readonly rackHeightIn: number;
  readonly rackDepthIn: number;
  readonly rackOuterWidthIn: number;
  readonly cableRearDepthIn: number;
  readonly assemblyMarginIn: number;
  readonly pullupMount: PullupMountMode;
  readonly benchPosition: BenchPosition;
  readonly inclineAngleDeg: number;
  /**
   * Horizontal offset of rack center from room width centerline (+ right, - left). Defaults to 0 (centered).
   */
  readonly rackOffsetXIn: number;
  /**
   * Distance from rear wall to rear face of rack (excluding cable stack depth if already accounted for).
   */
  readonly rackBackWallGapIn: number;
}

export interface MetricSpaceSimulationInput {
  readonly roomWidthMm: number;
  readonly roomDepthMm: number;
  readonly roomHeightMm: number;
  readonly matThicknessMm?: number;
  readonly ceilingObstructionMm?: number;
  readonly floorSlopeMmPerM?: number;
  readonly userHeightMm: number;
  readonly armReachRatio?: number;
  readonly barbellLengthMm?: number;
  readonly barbellInnerCollarMm?: number;
  readonly plateDiameterMm?: number;
  readonly rackHeightMm: number;
  readonly rackDepthMm: number;
  readonly rackOuterWidthMm: number;
  readonly cableRearDepthMm?: number;
  readonly assemblyMarginMm?: number;
  readonly pullupMount?: PullupMountMode;
  readonly benchPosition?: BenchPosition;
  readonly inclineAngleDeg?: number;
  readonly rackOffsetXMm?: number;
  readonly rackBackWallGapMm?: number;
}

export interface SpaceCheckResultBase {
  readonly id:
    | "plate_loading"
    | "sleeve_pinch"
    | "rack_height"
    | "pullup_headroom"
    | "overhead_press"
    | "incline_bench"
    | "floor_slope"
    | "room_depth";
  readonly status: ClearanceStatus;
  readonly value: DualUnitMeasurement;
  readonly recommendations: readonly SpaceRecommendationCode[];
}

export interface PlateLoadingCheckResult extends SpaceCheckResultBase {
  readonly id: "plate_loading";
  readonly leftClearance: DualUnitMeasurement;
  readonly rightClearance: DualUnitMeasurement;
  readonly centeredClearance: DualUnitMeasurement;
  readonly withShortBarClearance: DualUnitMeasurement;
}

export interface SleevePinchCheckResult extends SpaceCheckResultBase {
  readonly id: "sleeve_pinch";
  readonly perSideGap: DualUnitMeasurement;
}

export interface RackHeightCheckResult extends SpaceCheckResultBase {
  readonly id: "rack_height";
  readonly staticMargin: DualUnitMeasurement;
  readonly requiredAssemblyMargin: DualUnitMeasurement;
  readonly requiresHorizontalPreAssembly: boolean;
}

export interface PullupHeadroomCheckResult extends SpaceCheckResultBase {
  readonly id: "pullup_headroom";
  readonly pullupBarHeight: DualUnitMeasurement;
  readonly mountMode: PullupMountMode;
  readonly headroomWithInverted: DualUnitMeasurement;
}

export interface OverheadPressCheckResult extends SpaceCheckResultBase {
  readonly id: "overhead_press";
  readonly peakHeight: DualUnitMeasurement;
  readonly plateRadius: DualUnitMeasurement;
  readonly savingsWith25lbPlates: DualUnitMeasurement;
  readonly marginWith25lbPlates: DualUnitMeasurement;
  readonly fitsWith25lbPlates: boolean;
}

export interface InclineBenchCheckResult extends SpaceCheckResultBase {
  readonly id: "incline_bench";
  readonly benchPosition: BenchPosition;
  readonly inclineAngleDeg: number;
  readonly rackDepth: DualUnitMeasurement;
  readonly hasShallowRackInterference: boolean;
}

export interface FloorSlopeCheckResult extends SpaceCheckResultBase {
  readonly id: "floor_slope";
  readonly totalSpanDepth: DualUnitMeasurement;
  readonly slopeInPerFt: number;
}

export interface RoomDepthCheckResult extends SpaceCheckResultBase {
  readonly id: "room_depth";
  readonly totalOccupiedDepth: DualUnitMeasurement;
  readonly frontClearance: DualUnitMeasurement;
  readonly recommendedFrontClearance: DualUnitMeasurement;
  readonly exceedsRoomDepth: boolean;
}

export interface SpaceEvaluationResult {
  readonly effectiveCeiling: DualUnitMeasurement;
  readonly overallStatus: ClearanceStatus;
  readonly checks: {
    readonly plateLoading: PlateLoadingCheckResult;
    readonly sleevePinch: SleevePinchCheckResult;
    readonly rackHeight: RackHeightCheckResult;
    readonly pullupHeadroom: PullupHeadroomCheckResult;
    readonly overheadPress: OverheadPressCheckResult;
    readonly inclineBench: InclineBenchCheckResult;
    readonly floorSlope: FloorSlopeCheckResult;
    readonly roomDepth: RoomDepthCheckResult;
  };
  readonly recommendations: readonly SpaceRecommendationCode[];
}

const STATUS_SEVERITY: Record<ClearanceStatus, number> = {
  safe: 0,
  warn: 1,
  danger: 2,
};

const DEFAULT_ARM_REACH_RATIO = 1.2;
const DEFAULT_ASSEMBLY_MARGIN_IN = 3.0;
const PLATE_25LB_RADIUS_IN = PLATE_PRESETS.bumper_25lb.radiusIn; // 6.30"

function dualUnit(inches: number): DualUnitMeasurement {
  return {
    inches: roundTo(inches, 2),
    mm: roundTo(inchesToMm(inches, 3), 1),
  };
}

function worstStatus(statuses: readonly ClearanceStatus[]): ClearanceStatus {
  let current: ClearanceStatus = "safe";
  for (const status of statuses) {
    if (STATUS_SEVERITY[status] > STATUS_SEVERITY[current]) {
      current = status;
    }
  }
  return current;
}

export function createSpaceSimulationInput(
  overrides?: Partial<SpaceSimulationInput>,
  roomPresetId: RoomPresetId = "single_car_garage",
): SpaceSimulationInput {
  const room = ROOM_PRESETS[roomPresetId];
  const bar = BARBELL_PRESETS.mens_olympic;
  const plate = PLATE_PRESETS.bumper_45lb;

  return {
    roomWidthIn: room.widthIn,
    roomDepthIn: room.depthIn,
    roomHeightIn: room.heightIn,
    matThicknessIn: room.defaultMatThicknessIn,
    ceilingObstructionIn: 0,
    floorSlopeInPerFt: room.defaultFloorSlopeInPerFt,
    userHeightIn: 70, // 5'10"
    armReachRatio: DEFAULT_ARM_REACH_RATIO,
    barbellLengthIn: bar.lengthIn,
    barbellInnerCollarIn: bar.innerCollarSpacingIn,
    plateDiameterIn: plate.diameterIn,
    rackHeightIn: 80,
    rackDepthIn: 30,
    rackOuterWidthIn: 47,
    cableRearDepthIn: 0,
    assemblyMarginIn: DEFAULT_ASSEMBLY_MARGIN_IN,
    pullupMount: "standard",
    benchPosition: "in",
    inclineAngleDeg: 0,
    rackOffsetXIn: 0,
    rackBackWallGapIn: 18,
    ...overrides,
  };
}

export function createSpaceInputFromMetric(metric: MetricSpaceSimulationInput): SpaceSimulationInput {
  const slopeInPerFt = metric.floorSlopeMmPerM !== undefined ? roundTo((metric.floorSlopeMmPerM / 1000) * 12, 4) : 0;

  return createSpaceSimulationInput({
    roomWidthIn: mmToInches(metric.roomWidthMm, 4),
    roomDepthIn: mmToInches(metric.roomDepthMm, 4),
    roomHeightIn: mmToInches(metric.roomHeightMm, 4),
    matThicknessIn: metric.matThicknessMm !== undefined ? mmToInches(metric.matThicknessMm, 4) : 0.75,
    ceilingObstructionIn: metric.ceilingObstructionMm !== undefined ? mmToInches(metric.ceilingObstructionMm, 4) : 0,
    floorSlopeInPerFt: slopeInPerFt,
    userHeightIn: mmToInches(metric.userHeightMm, 4),
    armReachRatio: metric.armReachRatio ?? DEFAULT_ARM_REACH_RATIO,
    barbellLengthIn:
      metric.barbellLengthMm !== undefined
        ? mmToInches(metric.barbellLengthMm, 4)
        : BARBELL_PRESETS.mens_olympic.lengthIn,
    barbellInnerCollarIn:
      metric.barbellInnerCollarMm !== undefined
        ? mmToInches(metric.barbellInnerCollarMm, 4)
        : BARBELL_PRESETS.mens_olympic.innerCollarSpacingIn,
    plateDiameterIn:
      metric.plateDiameterMm !== undefined
        ? mmToInches(metric.plateDiameterMm, 4)
        : PLATE_PRESETS.bumper_45lb.diameterIn,
    rackHeightIn: mmToInches(metric.rackHeightMm, 4),
    rackDepthIn: mmToInches(metric.rackDepthMm, 4),
    rackOuterWidthIn: mmToInches(metric.rackOuterWidthMm, 4),
    cableRearDepthIn: metric.cableRearDepthMm !== undefined ? mmToInches(metric.cableRearDepthMm, 4) : 0,
    assemblyMarginIn:
      metric.assemblyMarginMm !== undefined ? mmToInches(metric.assemblyMarginMm, 4) : DEFAULT_ASSEMBLY_MARGIN_IN,
    pullupMount: metric.pullupMount ?? "standard",
    benchPosition: metric.benchPosition ?? "in",
    inclineAngleDeg: metric.inclineAngleDeg ?? 0,
    rackOffsetXIn: metric.rackOffsetXMm !== undefined ? mmToInches(metric.rackOffsetXMm, 4) : 0,
    rackBackWallGapIn: metric.rackBackWallGapMm !== undefined ? mmToInches(metric.rackBackWallGapMm, 4) : 18,
  });
}

/**
 * 2D 车库/地下室 5 项红绿灯碰撞校验 + 浅架斜推干涉与地面排水坡度落差计算。
 */
export function evaluateSpaceClearances(input: SpaceSimulationInput): SpaceEvaluationResult {
  const effectiveCeilingIn = input.roomHeightIn - input.matThicknessIn - input.ceilingObstructionIn;
  const effectiveCeiling = dualUnit(effectiveCeilingIn);

  // 1. Plate loading clearance: W_clear_side = (W_room - L_bar) / 2 (± rackOffsetXIn)
  const centeredClearanceIn = (input.roomWidthIn - input.barbellLengthIn) / 2;
  const leftClearanceIn = centeredClearanceIn + input.rackOffsetXIn;
  const rightClearanceIn = centeredClearanceIn - input.rackOffsetXIn;
  const minSideClearanceIn = Math.min(leftClearanceIn, rightClearanceIn);
  const shortBarClearanceIn = (input.roomWidthIn - BARBELL_PRESETS.short_olympic.lengthIn) / 2;

  let plateStatus: ClearanceStatus = "safe";
  const plateRecommendations: SpaceRecommendationCode[] = [];
  if (minSideClearanceIn < 12) {
    plateStatus = "danger";
    plateRecommendations.push("use_short_barbell_72in");
    if (Math.abs(input.rackOffsetXIn) > 0.5 && centeredClearanceIn > minSideClearanceIn) {
      plateRecommendations.push("center_rack_in_room");
    }
  } else if (minSideClearanceIn < 18) {
    plateStatus = "warn";
    plateRecommendations.push("tight_plate_loading_consider_short_bar");
    if (Math.abs(input.rackOffsetXIn) > 0.5 && centeredClearanceIn >= 18) {
      plateRecommendations.push("center_rack_in_room");
    }
  }

  const plateLoading: PlateLoadingCheckResult = {
    id: "plate_loading",
    status: plateStatus,
    value: dualUnit(minSideClearanceIn),
    leftClearance: dualUnit(leftClearanceIn),
    rightClearance: dualUnit(rightClearanceIn),
    centeredClearance: dualUnit(centeredClearanceIn),
    withShortBarClearance: dualUnit(shortBarClearanceIn),
    recommendations: plateRecommendations,
  };

  // 2. Sleeve pinch gap: gap_sleeve = W_sleeve - W_rack_outer
  const sleeveGapIn = input.barbellInnerCollarIn - input.rackOuterWidthIn;
  let sleeveStatus: ClearanceStatus = "safe";
  const sleeveRecommendations: SpaceRecommendationCode[] = [];
  if (sleeveGapIn < 2) {
    sleeveStatus = "danger";
    sleeveRecommendations.push("sleeve_pinch_risk_narrower_rack");
  } else if (sleeveGapIn < 4) {
    sleeveStatus = "warn";
    sleeveRecommendations.push("watch_hands_near_sleeves");
  }

  const sleevePinch: SleevePinchCheckResult = {
    id: "sleeve_pinch",
    status: sleeveStatus,
    value: dualUnit(sleeveGapIn),
    perSideGap: dualUnit(sleeveGapIn / 2),
    recommendations: sleeveRecommendations,
  };

  // 3. Static rack height & assembly margin: M_static = H_ceil_eff - H_rack
  const staticMarginIn = effectiveCeilingIn - input.rackHeightIn;
  let rackHeightStatus: ClearanceStatus = "safe";
  const rackHeightRecommendations: SpaceRecommendationCode[] = [];
  let requiresHorizontalPreAssembly = false;
  if (staticMarginIn < 0) {
    rackHeightStatus = "danger";
    rackHeightRecommendations.push("rack_exceeds_ceiling_choose_shorter_uprights");
  } else if (staticMarginIn < input.assemblyMarginIn) {
    rackHeightStatus = "warn";
    requiresHorizontalPreAssembly = true;
    rackHeightRecommendations.push("assemble_horizontal_and_slide_in");
  }

  const rackHeight: RackHeightCheckResult = {
    id: "rack_height",
    status: rackHeightStatus,
    value: dualUnit(staticMarginIn),
    staticMargin: dualUnit(staticMarginIn),
    requiredAssemblyMargin: dualUnit(input.assemblyMarginIn),
    requiresHorizontalPreAssembly,
    recommendations: rackHeightRecommendations,
  };

  // 4. Pull-up head clearance: H_head_clear = H_ceil_eff - (H_rack + barHeightDeltaIn)
  const pullupPreset = PULLUP_MOUNT_PRESETS[input.pullupMount];
  const pullupBarHeightIn = input.rackHeightIn + pullupPreset.barHeightDeltaIn;
  const pullupHeadClearanceIn = effectiveCeilingIn - pullupBarHeightIn;
  const invertedHeadClearanceIn =
    effectiveCeilingIn - (input.rackHeightIn + PULLUP_MOUNT_PRESETS.inverted.barHeightDeltaIn);

  let pullupStatus: ClearanceStatus = "safe";
  const pullupRecommendations: SpaceRecommendationCode[] = [];
  if (pullupHeadClearanceIn < 12) {
    pullupStatus = "danger";
    pullupRecommendations.push("flip_or_lower_pullup_bar_or_shorter_rack");
  } else if (pullupHeadClearanceIn < 18) {
    pullupStatus = "warn";
    if (input.pullupMount !== "inverted") {
      pullupRecommendations.push("invert_pullup_bar_for_extra_headroom");
    }
  }

  const pullupHeadroom: PullupHeadroomCheckResult = {
    id: "pullup_headroom",
    status: pullupStatus,
    value: dualUnit(pullupHeadClearanceIn),
    pullupBarHeight: dualUnit(pullupBarHeightIn),
    mountMode: input.pullupMount,
    headroomWithInverted: dualUnit(invertedHeadClearanceIn),
    recommendations: pullupRecommendations,
  };

  // 5. Standing overhead press (OHP): M_ohp = H_ceil_eff - (arm_ratio * H_user + R_plate)
  const plateRadiusIn = input.plateDiameterIn / 2;
  const ohpPeakHeightIn = input.armReachRatio * input.userHeightIn + plateRadiusIn;
  const ohpMarginIn = effectiveCeilingIn - ohpPeakHeightIn;
  const savingsWith25lbIn = Math.max(0, plateRadiusIn - PLATE_25LB_RADIUS_IN);
  const marginWith25lbIn = ohpMarginIn + savingsWith25lbIn;

  let ohpStatus: ClearanceStatus = "safe";
  const ohpRecommendations: SpaceRecommendationCode[] = [];
  if (ohpMarginIn < 0) {
    ohpStatus = "danger";
    if (savingsWith25lbIn > 0.1) {
      ohpRecommendations.push("switch_to_25lb_plates_for_ohp");
    }
    ohpRecommendations.push("perform_seated_overhead_press");
  } else if (ohpMarginIn < 3) {
    ohpStatus = "warn";
    ohpRecommendations.push("control_ohp_lockout_near_ceiling");
  }

  const overheadPress: OverheadPressCheckResult = {
    id: "overhead_press",
    status: ohpStatus,
    value: dualUnit(ohpMarginIn),
    peakHeight: dualUnit(ohpPeakHeightIn),
    plateRadius: dualUnit(plateRadiusIn),
    savingsWith25lbPlates: dualUnit(savingsWith25lbIn),
    marginWith25lbPlates: dualUnit(marginWith25lbIn),
    fitsWith25lbPlates: marginWith25lbIn >= 0,
    recommendations: ohpRecommendations,
  };

  // 6. Shallow rack incline bench interference: bench === 'in' && D_frame <= 24" && angle >= 30°
  const hasShallowRackInterference =
    input.benchPosition === "in" && input.rackDepthIn <= 24 && input.inclineAngleDeg >= 30;
  let inclineStatus: ClearanceStatus = "safe";
  const inclineRecommendations: SpaceRecommendationCode[] = [];
  if (hasShallowRackInterference) {
    inclineStatus = input.inclineAngleDeg >= 40 || input.rackDepthIn <= 20 ? "danger" : "warn";
    inclineRecommendations.push("move_incline_bench_outside_or_use_30in_rack");
  }

  const inclineBench: InclineBenchCheckResult = {
    id: "incline_bench",
    status: inclineStatus,
    value: dualUnit(input.rackDepthIn),
    benchPosition: input.benchPosition,
    inclineAngleDeg: roundTo(input.inclineAngleDeg, 1),
    rackDepth: dualUnit(input.rackDepthIn),
    hasShallowRackInterference,
    recommendations: inclineRecommendations,
  };

  // 7. Garage floor drainage slope drop: ΔH_slope = (D_frame + D_cable_rear) / 12 * slope_per_ft
  const totalSpanDepthIn = input.rackDepthIn + input.cableRearDepthIn;
  const slopeDropIn = (totalSpanDepthIn / 12) * Math.max(0, input.floorSlopeInPerFt);
  let slopeStatus: ClearanceStatus = "safe";
  const slopeRecommendations: SpaceRecommendationCode[] = [];
  if (slopeDropIn >= 0.75) {
    slopeStatus = "danger";
    slopeRecommendations.push("level_floor_platform_or_shim_rack");
  } else if (slopeDropIn >= 0.35) {
    slopeStatus = "warn";
    slopeRecommendations.push("level_floor_platform_or_shim_rack");
  }

  const floorSlope: FloorSlopeCheckResult = {
    id: "floor_slope",
    status: slopeStatus,
    value: dualUnit(slopeDropIn),
    totalSpanDepth: dualUnit(totalSpanDepthIn),
    slopeInPerFt: roundTo(input.floorSlopeInPerFt, 4),
    recommendations: slopeRecommendations,
  };

  // 8. Room depth overflow & front training/walkout clearance:
  // Physical occupied depth = back wall gap + rear cable tower depth + rack footprint depth
  const totalOccupiedDepthIn =
    Math.max(0, input.rackBackWallGapIn) + Math.max(0, input.cableRearDepthIn) + input.rackDepthIn;
  const frontClearanceIn = input.roomDepthIn - totalOccupiedDepthIn;
  const recommendedFrontClearanceIn = input.benchPosition === "out" ? 60 : 36;
  const exceedsRoomDepth = frontClearanceIn < 0;

  let roomDepthStatus: ClearanceStatus = "safe";
  const roomDepthRecommendations: SpaceRecommendationCode[] = [];
  if (exceedsRoomDepth) {
    roomDepthStatus = "danger";
    roomDepthRecommendations.push("room_depth_exceeded_reduce_rack_or_gap");
  } else if (frontClearanceIn < recommendedFrontClearanceIn) {
    roomDepthStatus = "warn";
    roomDepthRecommendations.push("tight_front_room_depth");
  }

  const roomDepth: RoomDepthCheckResult = {
    id: "room_depth",
    status: roomDepthStatus,
    value: dualUnit(frontClearanceIn),
    totalOccupiedDepth: dualUnit(totalOccupiedDepthIn),
    frontClearance: dualUnit(frontClearanceIn),
    recommendedFrontClearance: dualUnit(recommendedFrontClearanceIn),
    exceedsRoomDepth,
    recommendations: roomDepthRecommendations,
  };

  const allRecommendations = Array.from(
    new Set<SpaceRecommendationCode>([
      ...plateRecommendations,
      ...sleeveRecommendations,
      ...rackHeightRecommendations,
      ...pullupRecommendations,
      ...ohpRecommendations,
      ...inclineRecommendations,
      ...slopeRecommendations,
      ...roomDepthRecommendations,
    ]),
  );

  const overallStatus = worstStatus([
    plateLoading.status,
    sleevePinch.status,
    rackHeight.status,
    pullupHeadroom.status,
    overheadPress.status,
    inclineBench.status,
    floorSlope.status,
    roomDepth.status,
  ]);

  return {
    effectiveCeiling,
    overallStatus,
    checks: {
      plateLoading,
      sleevePinch,
      rackHeight,
      pullupHeadroom,
      overheadPress,
      inclineBench,
      floorSlope,
      roomDepth,
    },
    recommendations: allRecommendations,
  };
}
