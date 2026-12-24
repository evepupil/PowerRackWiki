import type { ModelPercentiles } from "../schema/bundle.js";
import type { RackModel, RackVariant } from "../schema/rack.js";
import { roundTo } from "../units/convert.js";

/**
 * 计算某个数值在样本集中的百分位（0–100，越高代表数值越大）。
 */
export function computePercentileRank(value: number, sample: readonly number[]): number | null {
  if (sample.length === 0) {
    return null;
  }
  if (sample.length === 1) {
    return 100;
  }
  let below = 0;
  let equal = 0;
  for (const item of sample) {
    if (item < value) {
      below += 1;
    } else if (item === value) {
      equal += 1;
    }
  }
  const rank = ((below + 0.5 * Math.max(0, equal - 1)) / (sample.length - 1)) * 100;
  return roundTo(Math.min(100, Math.max(0, rank)), 1);
}

/**
 * 计算每款架型在同库中的承重、最大高度、最大深度与起售价（USD 统一口径或同币种）百分位。
 */
export function computeAllModelPercentiles(
  models: readonly RackModel[],
  variants: readonly RackVariant[],
): Record<string, ModelPercentiles> {
  const variantsByModel = new Map<string, RackVariant[]>();
  for (const variant of variants) {
    const list = variantsByModel.get(variant.model_slug) ?? [];
    list.push(variant);
    variantsByModel.set(variant.model_slug, list);
  }

  const capacities: number[] = [];
  const maxHeights = new Map<string, number>();
  const maxDepths = new Map<string, number>();
  const minPrices = new Map<string, number>();

  for (const model of models) {
    if (model.weight_capacity_kg !== null) {
      capacities.push(model.weight_capacity_kg);
    }
    const modelVariants = variantsByModel.get(model.slug) ?? [];
    if (modelVariants.length > 0) {
      maxHeights.set(model.slug, Math.max(...modelVariants.map((variant) => variant.height_mm)));
      maxDepths.set(model.slug, Math.max(...modelVariants.map((variant) => variant.depth_mm)));
      const priced = modelVariants
        .map((variant) => variant.msrp_cents)
        .filter((price): price is number => price !== null);
      if (priced.length > 0) {
        minPrices.set(model.slug, Math.min(...priced));
      }
    }
  }

  const allMaxHeights = [...maxHeights.values()];
  const allMaxDepths = [...maxDepths.values()];
  const allMinPrices = [...minPrices.values()];

  const result: Record<string, ModelPercentiles> = {};
  for (const model of models) {
    const height = maxHeights.get(model.slug);
    const depth = maxDepths.get(model.slug);
    const price = minPrices.get(model.slug);

    result[model.slug] = {
      model_slug: model.slug,
      weight_capacity_percentile:
        model.weight_capacity_kg !== null ? computePercentileRank(model.weight_capacity_kg, capacities) : null,
      max_height_percentile: height !== undefined ? computePercentileRank(height, allMaxHeights) : null,
      max_depth_percentile: depth !== undefined ? computePercentileRank(depth, allMaxDepths) : null,
      min_price_percentile: price !== undefined ? computePercentileRank(price, allMinPrices) : null,
      peer_count: models.length,
    };
  }

  return result;
}
