import { roundTo } from "@powerrack/catalog/units";
import {
  evaluateSpaceClearances,
  type ClearanceStatus,
  type SpaceEvaluationResult,
  type SpaceSimulationInput,
} from "./clearances";

export interface Rect2D {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface LineSegment2D {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface Circle2D {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
}

export interface ClearanceBandGeom {
  readonly rect: Rect2D;
  readonly clearanceIn: number;
  readonly clearanceMm: number;
  readonly status: ClearanceStatus;
}

export interface DimensionAnnotationGeom {
  readonly id: string;
  readonly line: LineSegment2D;
  readonly valueIn: number;
  readonly label: string;
}

export interface TopDownBlueprintGeometry {
  readonly viewBox: {
    readonly width: number;
    readonly height: number;
  };
  readonly roomRect: Rect2D;
  readonly rackFrameRect: Rect2D;
  readonly rearCableRect: Rect2D | null;
  readonly uprightFootprints: readonly Rect2D[];
  readonly barbell: {
    readonly shaftLine: LineSegment2D;
    readonly leftCollarX: number;
    readonly rightCollarX: number;
    readonly leftSleeveRect: Rect2D;
    readonly rightSleeveRect: Rect2D;
    readonly totalLengthIn: number;
  };
  readonly loadingZones: {
    readonly left: ClearanceBandGeom;
    readonly right: ClearanceBandGeom;
    readonly leftDangerGuideX: number;
    readonly leftWarnGuideX: number;
    readonly rightDangerGuideX: number;
    readonly rightWarnGuideX: number;
  };
  readonly benchRect: Rect2D;
  readonly dimensionAnnotations: readonly DimensionAnnotationGeom[];
}

export interface SideViewBlueprintGeometry {
  /**
   * Engineering coordinate space:
   * - x: 0 at rear wall, increasing to roomDepthIn at front wall.
   * - y: 0 at raw floor, increasing upward to roomHeightIn at ceiling.
   * For SVG/Canvas top-down Y axis, convert with `elevationToSvgY(roomHeightIn, y)`.
   */
  readonly viewBox: {
    readonly width: number;
    readonly height: number;
  };
  readonly roomRect: Rect2D;
  readonly matLayerRect: Rect2D;
  readonly ceilingObstructionRect: Rect2D | null;
  readonly effectiveCeilingLine: LineSegment2D;
  readonly floorSlopeLine: LineSegment2D;
  readonly rackProfileRect: Rect2D;
  readonly rearCableProfileRect: Rect2D | null;
  readonly pullupBarPoint: Point2D;
  readonly pullupHeadArc: {
    readonly center: Point2D;
    readonly radius: number;
    readonly headClearanceIn: number;
    readonly status: ClearanceStatus;
    readonly collisionRect: Rect2D | null;
  };
  readonly ohpEnvelope: {
    readonly lifterAnchorX: number;
    readonly handLockoutY: number;
    readonly plateCircle: Circle2D;
    readonly peakY: number;
    readonly status: ClearanceStatus;
    readonly collisionZoneRect: Rect2D | null;
  };
  readonly inclineBenchProfile: {
    readonly seatLine: LineSegment2D;
    readonly backrestLine: LineSegment2D;
    readonly angleDeg: number;
    readonly status: ClearanceStatus;
  };
}

export interface SpaceBlueprintGeometry {
  readonly unit: "inches";
  readonly mmPerInch: 25.4;
  readonly evaluation: SpaceEvaluationResult;
  readonly topDown: TopDownBlueprintGeometry;
  readonly sideView: SideViewBlueprintGeometry;
}

const UPRIGHT_FOOTPRINT_IN = 3.0;
const SLEEVE_THICKNESS_IN = 2.0;
const BENCH_WIDTH_IN = 12.0;
const BENCH_BASE_LENGTH_IN = 52.0;
const BENCH_SEAT_HEIGHT_IN = 17.5;
const BENCH_BACKREST_LENGTH_IN = 32.0;
const PULLUP_HEAD_ARC_RADIUS_IN = 12.0;

/**
 * 将侧视图离地高度 y 转换为 SVG / Canvas 自上而下坐标系 Y 值。
 */
export function elevationToSvgY(roomHeightIn: number, elevationYIn: number): number {
  return roundTo(roomHeightIn - elevationYIn, 2);
}

/**
 * 将房间输入与空间校验结果转换为框架无关的俯视图 + 侧视图纯坐标几何对象。
 * SVG 组件与 Canvas PNG 导出直接复用本结构，避免重复实现几何布局。
 */
export function buildSpaceBlueprintGeometry(
  input: SpaceSimulationInput,
  precomputedEvaluation?: SpaceEvaluationResult,
): SpaceBlueprintGeometry {
  const evaluation = precomputedEvaluation ?? evaluateSpaceClearances(input);

  const roomW = roundTo(input.roomWidthIn, 2);
  const roomD = roundTo(input.roomDepthIn, 2);
  const roomH = roundTo(input.roomHeightIn, 2);

  const rackCenterX = roundTo(roomW / 2 + input.rackOffsetXIn, 2);
  const rackX = roundTo(rackCenterX - input.rackOuterWidthIn / 2, 2);
  const rackBackY = roundTo(Math.max(0, input.rackBackWallGapIn + input.cableRearDepthIn), 2);
  const rackW = roundTo(input.rackOuterWidthIn, 2);
  const rackD = roundTo(input.rackDepthIn, 2);

  const rearCableRect: Rect2D | null =
    input.cableRearDepthIn > 0
      ? {
          x: rackX,
          y: roundTo(Math.max(0, rackBackY - input.cableRearDepthIn), 2),
          width: rackW,
          height: roundTo(input.cableRearDepthIn, 2),
        }
      : null;

  const u = UPRIGHT_FOOTPRINT_IN;
  const uprightFootprints: Rect2D[] = [
    { x: rackX, y: rackBackY, width: u, height: u },
    { x: roundTo(rackX + rackW - u, 2), y: rackBackY, width: u, height: u },
    { x: rackX, y: roundTo(rackBackY + rackD - u, 2), width: u, height: u },
    { x: roundTo(rackX + rackW - u, 2), y: roundTo(rackBackY + rackD - u, 2), width: u, height: u },
  ];

  // Barbell sits along the front working line of the rack
  const barY = roundTo(rackBackY + rackD - u / 2, 2);
  const barLeftX = roundTo(rackCenterX - input.barbellLengthIn / 2, 2);
  const barRightX = roundTo(rackCenterX + input.barbellLengthIn / 2, 2);
  const leftCollarX = roundTo(rackCenterX - input.barbellInnerCollarIn / 2, 2);
  const rightCollarX = roundTo(rackCenterX + input.barbellInnerCollarIn / 2, 2);
  const leftSleeveLen = roundTo(Math.max(0, leftCollarX - barLeftX), 2);
  const rightSleeveLen = roundTo(Math.max(0, barRightX - rightCollarX), 2);

  const loadingBandHeight = roundTo(Math.max(input.plateDiameterIn, 24), 2);
  const loadingBandY = roundTo(barY - loadingBandHeight / 2, 2);

  const leftZoneWidth = roundTo(Math.max(0, barLeftX), 2);
  const rightZoneWidth = roundTo(Math.max(0, roomW - barRightX), 2);

  const leftStatus: ClearanceStatus =
    evaluation.checks.plateLoading.leftClearance.inches < 12
      ? "danger"
      : evaluation.checks.plateLoading.leftClearance.inches < 18
        ? "warn"
        : "safe";
  const rightStatus: ClearanceStatus =
    evaluation.checks.plateLoading.rightClearance.inches < 12
      ? "danger"
      : evaluation.checks.plateLoading.rightClearance.inches < 18
        ? "warn"
        : "safe";

  // Top-down bench projection
  const inclineRad = (Math.max(0, Math.min(85, input.inclineAngleDeg)) * Math.PI) / 180;
  const projectedBenchLength = roundTo(BENCH_BASE_LENGTH_IN - BENCH_BACKREST_LENGTH_IN * (1 - Math.cos(inclineRad)), 2);
  const benchStartY = input.benchPosition === "in" ? roundTo(rackBackY + 4, 2) : roundTo(rackBackY + rackD + 6, 2);
  const benchRect: Rect2D = {
    x: roundTo(rackCenterX - BENCH_WIDTH_IN / 2, 2),
    y: benchStartY,
    width: BENCH_WIDTH_IN,
    height: projectedBenchLength,
  };

  const topDown: TopDownBlueprintGeometry = {
    viewBox: { width: roomW, height: roomD },
    roomRect: { x: 0, y: 0, width: roomW, height: roomD },
    rackFrameRect: { x: rackX, y: rackBackY, width: rackW, height: rackD },
    rearCableRect,
    uprightFootprints,
    barbell: {
      shaftLine: { x1: barLeftX, y1: barY, x2: barRightX, y2: barY },
      leftCollarX,
      rightCollarX,
      leftSleeveRect: {
        x: barLeftX,
        y: roundTo(barY - SLEEVE_THICKNESS_IN / 2, 2),
        width: leftSleeveLen,
        height: SLEEVE_THICKNESS_IN,
      },
      rightSleeveRect: {
        x: rightCollarX,
        y: roundTo(barY - SLEEVE_THICKNESS_IN / 2, 2),
        width: rightSleeveLen,
        height: SLEEVE_THICKNESS_IN,
      },
      totalLengthIn: roundTo(input.barbellLengthIn, 2),
    },
    loadingZones: {
      left: {
        rect: { x: 0, y: loadingBandY, width: leftZoneWidth, height: loadingBandHeight },
        clearanceIn: evaluation.checks.plateLoading.leftClearance.inches,
        clearanceMm: evaluation.checks.plateLoading.leftClearance.mm,
        status: leftStatus,
      },
      right: {
        rect: { x: barRightX, y: loadingBandY, width: rightZoneWidth, height: loadingBandHeight },
        clearanceIn: evaluation.checks.plateLoading.rightClearance.inches,
        clearanceMm: evaluation.checks.plateLoading.rightClearance.mm,
        status: rightStatus,
      },
      leftDangerGuideX: 12,
      leftWarnGuideX: 18,
      rightDangerGuideX: roundTo(roomW - 12, 2),
      rightWarnGuideX: roundTo(roomW - 18, 2),
    },
    benchRect,
    dimensionAnnotations: [
      {
        id: "room_width",
        line: { x1: 0, y1: 6, x2: roomW, y2: 6 },
        valueIn: roomW,
        label: `${String(roomW)}"`,
      },
      {
        id: "barbell_length",
        line: { x1: barLeftX, y1: roundTo(barY - 8, 2), x2: barRightX, y2: roundTo(barY - 8, 2) },
        valueIn: roundTo(input.barbellLengthIn, 2),
        label: `${String(roundTo(input.barbellLengthIn, 1))}"`,
      },
      {
        id: "left_plate_clearance",
        line: { x1: 0, y1: barY, x2: Math.max(0, barLeftX), y2: barY },
        valueIn: evaluation.checks.plateLoading.leftClearance.inches,
        label: `${String(evaluation.checks.plateLoading.leftClearance.inches)}"`,
      },
      {
        id: "right_plate_clearance",
        line: { x1: Math.min(roomW, barRightX), y1: barY, x2: roomW, y2: barY },
        valueIn: evaluation.checks.plateLoading.rightClearance.inches,
        label: `${String(evaluation.checks.plateLoading.rightClearance.inches)}"`,
      },
    ],
  };

  // Side view (x = depth from rear wall, y = elevation upward from floor)
  const matH = roundTo(input.matThicknessIn, 2);
  const obsH = roundTo(input.ceilingObstructionIn, 2);
  const effCeilingElevation = roundTo(roomH - obsH, 2);
  const rackProfileRect: Rect2D = {
    x: rackBackY,
    y: matH,
    width: rackD,
    height: roundTo(input.rackHeightIn, 2),
  };

  const rearCableProfileRect: Rect2D | null =
    input.cableRearDepthIn > 0
      ? {
          x: roundTo(Math.max(0, rackBackY - input.cableRearDepthIn), 2),
          y: matH,
          width: roundTo(input.cableRearDepthIn, 2),
          height: roundTo(input.rackHeightIn, 2),
        }
      : null;

  const pullupBarY = roundTo(matH + evaluation.checks.pullupHeadroom.pullupBarHeight.inches, 2);
  const pullupBarX = roundTo(rackBackY + rackD, 2);
  const pullupPeakY = roundTo(pullupBarY + PULLUP_HEAD_ARC_RADIUS_IN, 2);
  const pullupCollisionRect: Rect2D | null =
    pullupPeakY > effCeilingElevation
      ? {
          x: roundTo(pullupBarX - PULLUP_HEAD_ARC_RADIUS_IN, 2),
          y: effCeilingElevation,
          width: roundTo(PULLUP_HEAD_ARC_RADIUS_IN * 2, 2),
          height: roundTo(pullupPeakY - effCeilingElevation, 2),
        }
      : null;

  // Standing OHP envelope positioned just in front of the rack or inside center
  const lifterAnchorX = roundTo(Math.min(roomD - 18, rackBackY + rackD + 22), 2);
  const handLockoutY = roundTo(matH + input.armReachRatio * input.userHeightIn, 2);
  const plateRadius = evaluation.checks.overheadPress.plateRadius.inches;
  const ohpPeakY = roundTo(handLockoutY + plateRadius, 2);
  const ohpCollisionZoneRect: Rect2D | null =
    ohpPeakY > effCeilingElevation
      ? {
          x: roundTo(lifterAnchorX - plateRadius, 2),
          y: effCeilingElevation,
          width: roundTo(plateRadius * 2, 2),
          height: roundTo(ohpPeakY - effCeilingElevation, 2),
        }
      : null;

  // Incline bench side profile
  const benchPivotX = input.benchPosition === "in" ? roundTo(rackBackY + 18, 2) : roundTo(rackBackY + rackD + 24, 2);
  const seatY = roundTo(matH + BENCH_SEAT_HEIGHT_IN, 2);
  const backrestEndX = roundTo(benchPivotX - BENCH_BACKREST_LENGTH_IN * Math.cos(inclineRad), 2);
  const backrestEndY = roundTo(seatY + BENCH_BACKREST_LENGTH_IN * Math.sin(inclineRad), 2);

  // Floor drainage slope across rack footprint
  const slopeStartX = roundTo(Math.max(0, rackBackY - input.cableRearDepthIn), 2);
  const slopeEndX = roundTo(rackBackY + rackD, 2);
  const slopeDropIn = evaluation.checks.floorSlope.value.inches;

  const sideView: SideViewBlueprintGeometry = {
    viewBox: { width: roomD, height: roomH },
    roomRect: { x: 0, y: 0, width: roomD, height: roomH },
    matLayerRect: { x: 0, y: 0, width: roomD, height: matH },
    ceilingObstructionRect: obsH > 0 ? { x: 0, y: roundTo(roomH - obsH, 2), width: roomD, height: obsH } : null,
    effectiveCeilingLine: { x1: 0, y1: effCeilingElevation, x2: roomD, y2: effCeilingElevation },
    floorSlopeLine: { x1: slopeStartX, y1: matH, x2: slopeEndX, y2: roundTo(Math.max(0, matH - slopeDropIn), 2) },
    rackProfileRect,
    rearCableProfileRect,
    pullupBarPoint: { x: pullupBarX, y: pullupBarY },
    pullupHeadArc: {
      center: { x: pullupBarX, y: pullupBarY },
      radius: PULLUP_HEAD_ARC_RADIUS_IN,
      headClearanceIn: evaluation.checks.pullupHeadroom.value.inches,
      status: evaluation.checks.pullupHeadroom.status,
      collisionRect: pullupCollisionRect,
    },
    ohpEnvelope: {
      lifterAnchorX,
      handLockoutY,
      plateCircle: { cx: lifterAnchorX, cy: handLockoutY, radius: plateRadius },
      peakY: ohpPeakY,
      status: evaluation.checks.overheadPress.status,
      collisionZoneRect: ohpCollisionZoneRect,
    },
    inclineBenchProfile: {
      seatLine: { x1: benchPivotX, y1: seatY, x2: roundTo(benchPivotX + 18, 2), y2: seatY },
      backrestLine: { x1: benchPivotX, y1: seatY, x2: backrestEndX, y2: backrestEndY },
      angleDeg: roundTo(input.inclineAngleDeg, 1),
      status: evaluation.checks.inclineBench.status,
    },
  };

  return {
    unit: "inches",
    mmPerInch: 25.4,
    evaluation,
    topDown,
    sideView,
  };
}
