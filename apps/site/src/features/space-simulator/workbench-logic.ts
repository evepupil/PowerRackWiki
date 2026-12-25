import type { RackModel, RackVariant } from "@powerrack/catalog";
import { mmToInches, roundTo } from "@powerrack/catalog/units";
import {
  BARBELL_PRESETS,
  PLATE_PRESETS,
  type SpaceEvaluationResult,
  type SpaceSimulationInput,
} from "@powerrack/rack-core/space";

import type { SpaceSimulatorCopy } from "./copy";

export interface SpaceQuickFixAction {
  readonly id: string;
  readonly label: string;
  readonly patch: Partial<SpaceSimulationInput>;
}

export interface SpaceQuickFixGroups {
  readonly plateLoading: readonly SpaceQuickFixAction[];
  readonly rackHeight: readonly SpaceQuickFixAction[];
  readonly pullupHeadroom: readonly SpaceQuickFixAction[];
  readonly overheadPress: readonly SpaceQuickFixAction[];
  readonly roomDepth: readonly SpaceQuickFixAction[];
  readonly inclineBench: readonly SpaceQuickFixAction[];
}

/**
 * 读取变体的真实占地深度（优先使用 footprint_depth_mm，缺失时回退至立柱深度 depth_mm）。
 */
export function getVariantEffectiveDepthMm(variant: RackVariant): number {
  return variant.footprint_depth_mm ?? variant.depth_mm;
}

/**
 * 从目录架型与变体提取空间模拟所需的真实尺寸（优先采用真实占地深度 footprint_depth_mm）。
 */
export function extractRackDimensionsFromCatalog(
  model: RackModel,
  variants: readonly RackVariant[],
  variantId?: string,
): Partial<SpaceSimulationInput> {
  const chosenVariant = (variantId !== undefined ? variants.find((v) => v.id === variantId) : undefined) ?? variants[0];

  return {
    ...(chosenVariant !== undefined
      ? {
          rackHeightIn: roundTo(mmToInches(chosenVariant.height_mm, 2), 1),
          rackDepthIn: roundTo(mmToInches(getVariantEffectiveDepthMm(chosenVariant), 2), 1),
        }
      : {}),
    ...(model.outside_width_mm !== null ? { rackOuterWidthIn: roundTo(mmToInches(model.outside_width_mm, 2), 1) } : {}),
  };
}

/**
 * 为空间体检各项告警生成可执行的一键修复动作集合（含房间进深越界修复）。
 */
export function buildSpaceQuickFixes(
  simulation: SpaceSimulationInput,
  evaluation: SpaceEvaluationResult,
  copy: SpaceSimulatorCopy,
): SpaceQuickFixGroups {
  const { checks } = evaluation;

  const plateLoading: SpaceQuickFixAction[] = [];
  if (checks.plateLoading.status !== "safe") {
    if (simulation.barbellLengthIn > BARBELL_PRESETS.short_olympic.lengthIn + 0.2) {
      plateLoading.push({
        id: "short-bar",
        label: copy.quickFix.useShortBar,
        patch: {
          barbellLengthIn: BARBELL_PRESETS.short_olympic.lengthIn,
          barbellInnerCollarIn: BARBELL_PRESETS.short_olympic.innerCollarSpacingIn,
        },
      });
    }
    if (Math.abs(simulation.rackOffsetXIn) > 0.5) {
      plateLoading.push({
        id: "center-rack",
        label: copy.quickFix.centerRack,
        patch: { rackOffsetXIn: 0 },
      });
    }
  }

  const rackHeight: SpaceQuickFixAction[] = [];
  let offered80Rack = false;
  if (checks.rackHeight.status !== "safe") {
    const targetHeight = evaluation.effectiveCeiling.inches >= 83 ? 80 : 72;
    if (simulation.rackHeightIn > targetHeight) {
      if (targetHeight === 80) {
        offered80Rack = true;
      }
      rackHeight.push({
        id: "shorter-rack",
        label: targetHeight === 80 ? copy.quickFix.switch80Rack : copy.quickFix.switch72Rack,
        patch: { rackHeightIn: targetHeight },
      });
    }
  }

  const pullupHeadroom: SpaceQuickFixAction[] = [];
  if (checks.pullupHeadroom.status !== "safe") {
    if (simulation.pullupMount !== "inverted") {
      pullupHeadroom.push({
        id: "invert-pullup",
        label: copy.quickFix.invertPullup,
        patch: { pullupMount: "inverted" },
      });
    }
    if (simulation.rackHeightIn > 80 && !offered80Rack) {
      pullupHeadroom.push({
        id: "switch-80-pu",
        label: copy.quickFix.switch80Rack,
        patch: { rackHeightIn: 80 },
      });
    }
  }

  const overheadPress: SpaceQuickFixAction[] = [];
  if (
    checks.overheadPress.status === "danger" &&
    simulation.plateDiameterIn > PLATE_PRESETS.bumper_25lb.diameterIn + 0.2
  ) {
    overheadPress.push({
      id: "use-25lb",
      label: copy.quickFix.switch25lbPlates,
      patch: { plateDiameterIn: PLATE_PRESETS.bumper_25lb.diameterIn },
    });
  }

  const roomDepth: SpaceQuickFixAction[] = [];
  if (checks.roomDepth.status !== "safe") {
    if (simulation.rackBackWallGapIn > 6) {
      roomDepth.push({
        id: "reduce-wall-gap",
        label: copy.quickFix.reduceBackWallGap,
        patch: { rackBackWallGapIn: 6 },
      });
    }
    if (simulation.rackDepthIn > 24) {
      roomDepth.push({
        id: "use-24-depth",
        label: copy.quickFix.use24Depth,
        patch: { rackDepthIn: 24 },
      });
    }
    if (simulation.benchPosition === "out" && !checks.roomDepth.exceedsRoomDepth) {
      roomDepth.push({
        id: "bench-in-rack",
        label: copy.quickFix.benchInsideRack,
        patch: { benchPosition: "in" },
      });
    }
  }

  const inclineBench: SpaceQuickFixAction[] = [];
  if (checks.inclineBench.hasShallowRackInterference) {
    inclineBench.push(
      {
        id: "bench-out",
        label: copy.quickFix.moveBenchOut,
        patch: { benchPosition: "out" },
      },
      {
        id: "rack-30d",
        label: copy.quickFix.use30Depth,
        patch: { rackDepthIn: 30 },
      },
    );
  }

  return {
    plateLoading,
    rackHeight,
    pullupHeadroom,
    overheadPress,
    roomDepth,
    inclineBench,
  };
}
