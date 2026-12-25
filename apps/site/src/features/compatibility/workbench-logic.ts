import type {
  Attachment,
  Brand,
  CompatibilityOverride,
  Locale,
  RackModel,
  RackSeries,
  UnitSystem,
} from "@powerrack/catalog";
import { formatHoleDiameter, formatMmAsFractionInches, roundTo } from "@powerrack/catalog/units";
import {
  discoverCompatibleAttachments,
  evaluateCompatibility,
  formatLocalizedCompatibilityCopy,
  selectRepresentativeRackModel,
  type CompatibilityResult,
  type DiscoverAttachmentsFilter,
  type DiscoveredAttachmentItem,
  type RackDiffResult,
} from "@powerrack/rack-core/compatibility";
import { formatCompatibilityMarkdown } from "@powerrack/rack-core/share";

import type { CompatibilityCopy } from "./copy";

/**
 * 格式化系列展示名：当存在有意义的世代标签（如 PRx V1/V2）时保留世代，杜绝同名撞车与双重括号。
 */
export function formatSeriesDisplayLabel(brandName: string, series: RackSeries): string {
  const gen = series.generation.trim();
  const base = `${brandName} ${series.name}`.trim();
  if (
    gen.length === 0 ||
    gen.toLowerCase() === "current" ||
    gen.toLowerCase() === "custom" ||
    series.name.toLowerCase().includes(gen.toLowerCase())
  ) {
    return base;
  }
  return `${base} ${gen}`;
}

/**
 * 格式化下拉菜单中的系列选项：包含世代、管材真值与孔径，杜绝 `(25mm)` 嵌套括号。
 */
export function formatSeriesOptionLabel(
  brandName: string,
  series: RackSeries,
  unitSystem: UnitSystem,
  includeBrand = true,
): string {
  const gen = series.generation.trim();
  const title = includeBrand
    ? formatSeriesDisplayLabel(brandName, series)
    : gen.length > 0 && gen.toLowerCase() !== "current" && !series.name.toLowerCase().includes(gen.toLowerCase())
      ? `${series.name} ${gen}`
      : series.name;
  const tube = `${String(roundTo(series.tube_front_mm, 1))}×${String(roundTo(series.tube_side_mm, 1))} mm`;
  const hole = formatHoleDiameter(series.hole_diameter_mm, unitSystem);
  return `${title} — ${tube} · ${hole}`;
}

/**
 * 格式化立柱管材截面，杜绝 `3"×3" (75mm) (75 × 75 mm)` 双重括号。
 */
export function formatTubeCrossSectionClean(
  frontMm: number,
  sideMm: number,
  unitSystem: UnitSystem,
  nominal?: string,
): string {
  const f = roundTo(frontMm, 1);
  const s = roundTo(sideMm, 1);
  const mmText = `${String(f)} × ${String(s)} mm`;
  if (unitSystem === "metric") {
    return mmText;
  }
  const frontIn = formatMmAsFractionInches(frontMm);
  const sideIn = formatMmAsFractionInches(sideMm);
  const isTrueImperial = Math.abs(frontMm - 76.2) <= 0.1 || Math.abs(frontMm - 50.8) <= 0.1;
  if (isTrueImperial) {
    return `${frontIn} × ${sideIn} (${String(f)} mm)`;
  }
  const cleanNominal = nominal?.trim();
  if (cleanNominal !== undefined && cleanNominal.length > 0) {
    if (cleanNominal.toLowerCase().includes("mm")) {
      return cleanNominal;
    }
    return `${cleanNominal} (${mmText})`;
  }
  return `${frontIn} × ${sideIn} (${mmText})`;
}

/**
 * 为指定系列默认选取代表性具体架型（避开专有框架孤立项，全员专有系列选首个专有架）。
 */
export function resolveDefaultSeriesModel(
  series: RackSeries,
  seriesModels: readonly RackModel[],
): RackModel | undefined {
  return selectRepresentativeRackModel(series, seriesModels).model;
}

/**
 * 在发现模式结果集中解析当前展示的配件（未手动点选时默认回落至首个展示配件，确保 2D 图与 Reddit 导出一致）。
 */
export function resolveActiveDiscoverItem(
  items: readonly DiscoveredAttachmentItem[],
  inspectedAttachmentSlug: string | undefined,
): DiscoveredAttachmentItem | undefined {
  if (inspectedAttachmentSlug !== undefined) {
    const matched = items.find((item) => item.attachment.slug === inspectedAttachmentSlug);
    if (matched !== undefined) {
      return matched;
    }
  }
  return items[0];
}

export interface DiscoverMarkdownBuildInput {
  readonly rackSeries: RackSeries;
  readonly rackModel: RackModel | undefined;
  readonly rackBrand: Brand | undefined;
  readonly attachments: readonly Attachment[];
  readonly brandsBySlug: ReadonlyMap<string, Brand>;
  readonly overrides: readonly CompatibilityOverride[];
  readonly filter: DiscoverAttachmentsFilter;
  readonly inspectedAttachmentSlug: string | undefined;
  readonly unitSystem: UnitSystem;
  readonly shareUrl: string;
}

/**
 * 为发现模式生成 Reddit Markdown 兼容表：未手动点选配件时自动回落至当前首屏展示的默认首个配件。
 */
export function buildDiscoverRedditMarkdown(input: DiscoverMarkdownBuildInput): string {
  const discovery = discoverCompatibleAttachments({
    rackSeries: input.rackSeries,
    ...(input.rackModel !== undefined ? { rackModel: input.rackModel } : {}),
    attachments: input.attachments,
    overrides: input.overrides,
    filter: input.filter,
  });

  const activeItem = resolveActiveDiscoverItem(discovery.items, input.inspectedAttachmentSlug);
  if (activeItem === undefined) {
    return input.shareUrl;
  }

  const rackBrandName = input.rackBrand?.name ?? input.rackSeries.brand_slug;
  const rackName =
    input.rackModel !== undefined
      ? `${rackBrandName} ${input.rackModel.name}`
      : formatSeriesDisplayLabel(rackBrandName, input.rackSeries);
  const attBrand = input.brandsBySlug.get(activeItem.attachment.brand_slug);
  const attachmentName = `${attBrand?.name ?? activeItem.attachment.brand_slug} ${activeItem.attachment.name}`;

  const result = evaluateCompatibility(input.rackSeries, activeItem.attachment, {
    ...(input.rackModel !== undefined ? { rackModel: input.rackModel } : {}),
    overrides: input.overrides,
  });

  return formatCompatibilityMarkdown({
    kind: "pair",
    rackName,
    attachmentName,
    result,
    unitSystem: input.unitSystem,
    shareUrl: input.shareUrl,
  });
}

/**
 * 为 A vs B 对比模式生成 Reddit Markdown 兼容表。
 */
export function buildDiffRedditMarkdown(diff: RackDiffResult, unitSystem: UnitSystem, shareUrl: string): string {
  return formatCompatibilityMarkdown({
    kind: "diff",
    diff,
    unitSystem,
    shareUrl,
  });
}

/**
 * 为 Diff 探针单元格生成完整、并列、零短路吞字且 100% 本地化的改造建议列表。
 * 当同时存在变径衬套（adapterNote）和 UHMW 垫片（recommendedShimMm）时，两项同时并列输出！
 */
export function formatProbeGuidanceLines(
  evaluation: CompatibilityResult,
  locale: Locale,
  unitSystem: UnitSystem,
  copy: CompatibilityCopy,
): readonly string[] {
  const localized = formatLocalizedCompatibilityCopy(evaluation, locale, unitSystem);
  const lines: string[] = [];

  if (evaluation.recommendedShimMm !== null) {
    lines.push(`${copy.uhmwShortPrefix} ${String(evaluation.recommendedShimMm)} ${copy.perSideUnit}`);
  }
  if (localized.adapterNote !== null) {
    lines.push(localized.adapterNote);
  }
  if (evaluation.holeSpacingDriftMm !== null && evaluation.holeSpacingDriftMm > 1.5) {
    lines.push(`${copy.driftShortLabel} ${String(roundTo(evaluation.holeSpacingDriftMm, 2))} mm`);
  }
  if (lines.length === 0) {
    lines.push(localized.explanation);
  }
  return lines;
}
