import type { CurrencyCode } from "../schema/brand";
import type { ModelPercentiles } from "../schema/bundle";
import type { RackModel, RackVariant } from "../schema/rack";
import { roundTo } from "../units/convert";

/**
 * 跨币种参考换算系数（统一折算为 USD 分口径，用于跨欧美/日/英目录起售价百分位排序）。
 */
const REFERENCE_FX_TO_USD: Record<CurrencyCode, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.65,
  JPY: 0.0065,
};

/**
 * 将不同币种的 MSRP（以 1/100 主币单位计）统一折算为 USD 参考分值。
 */
export function normalizePriceCentsToUsd(msrpCents: number, currency: CurrencyCode): number {
  const rate = REFERENCE_FX_TO_USD[currency];
  return Math.round(msrpCents * rate);
}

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
 * 计算每款架型在同库中的承重、最大高度、最大深度与起售价（统一折算为 USD 基准口径）百分位。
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
  const minPricesUsd = new Map<string, number>();

  for (const model of models) {
    if (model.weight_capacity_kg !== null) {
      capacities.push(model.weight_capacity_kg);
    }
    const modelVariants = variantsByModel.get(model.slug) ?? [];
    if (modelVariants.length > 0) {
      maxHeights.set(model.slug, Math.max(...modelVariants.map((variant) => variant.height_mm)));
      maxDepths.set(model.slug, Math.max(...modelVariants.map((variant) => variant.depth_mm)));
      const pricedUsd = modelVariants
        .filter((variant): variant is RackVariant & { readonly msrp_cents: number } => variant.msrp_cents !== null)
        .map((variant) => normalizePriceCentsToUsd(variant.msrp_cents, variant.currency));
      if (pricedUsd.length > 0) {
        minPricesUsd.set(model.slug, Math.min(...pricedUsd));
      }
    }
  }

  const allMaxHeights = [...maxHeights.values()];
  const allMaxDepths = [...maxDepths.values()];
  const allMinPrices = [...minPricesUsd.values()];

  const result: Record<string, ModelPercentiles> = {};
  for (const model of models) {
    const height = maxHeights.get(model.slug);
    const depth = maxDepths.get(model.slug);
    const price = minPricesUsd.get(model.slug);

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
