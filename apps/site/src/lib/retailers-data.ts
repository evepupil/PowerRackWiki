import type { Region, RetailerEntry } from "@powerrack/catalog";

import rawRetailers from "../data/retailers.json";

const retailers = rawRetailers as unknown as readonly RetailerEntry[];

/**
 * 精简版分区域零售商读取器：仅静态导入独立的 `retailers.json`，
 * 专供 RegionBuyCard / AlternativesCard 等商业变现组件消费，绝不混入洁净工具页或全站长文包。
 */
export function getAllRetailers(): readonly RetailerEntry[] {
  return retailers;
}

export function getRetailers(region?: Region): readonly RetailerEntry[] {
  if (region === undefined) {
    return retailers;
  }
  return retailers.filter((retailer) => retailer.regions.includes(region));
}
