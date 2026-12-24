import type { UnitSystem } from "../i18n/locales.js";
import type { Attachment } from "../schema/attachment.js";
import type { Brand } from "../schema/brand.js";
import type { RackModel, RackSeries, RackVariant } from "../schema/rack.js";
import { formatHoleDiameter, formatLength, formatWeight } from "../units/convert.js";

export interface RackFactSentenceParams {
  readonly brandName: string;
  readonly modelName: string;
  readonly seriesName: string;
  readonly generation: string;
  readonly tubeDisplay: string;
  readonly holeDisplay: string;
  readonly spacingDisplay: string;
  readonly holeFaces: number;
  readonly heightRangeDisplay: string;
  readonly weightCapacityDisplay: string;
  readonly verifiedDate: string;
}

export interface AttachmentFactSentenceParams {
  readonly brandName: string;
  readonly attachmentName: string;
  readonly category: string;
  readonly mountType: string;
  readonly targetTubeDisplay: string;
  readonly pinDisplay: string;
  readonly pinCount: number;
  readonly verifiedDate: string;
}

/**
 * 拼装单品深蹲架事实句所需参数（可直接喂给 ICU 模板或直接合成英文事实句）。
 */
export function buildRackFactSentenceParams(
  brand: Brand,
  series: RackSeries,
  model: RackModel,
  variants: readonly RackVariant[],
  unitSystem: UnitSystem,
): RackFactSentenceParams {
  const tubeDisplay =
    unitSystem === "metric"
      ? `${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm`
      : `${series.tube_width_nominal} (${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm)`;

  const holeDisplay = formatHoleDiameter(series.hole_diameter_mm, unitSystem);
  const spacingDisplay = formatLength(series.hole_spacing_main_mm, unitSystem, 1);

  const heights = variants.map((v) => v.height_mm).sort((a, b) => a - b);
  let heightRangeDisplay = "undisclosed";
  if (heights.length === 1 && heights[0] !== undefined) {
    heightRangeDisplay = formatLength(heights[0], unitSystem, 1);
  } else if (heights.length > 1) {
    const minH = heights[0];
    const maxH = heights[heights.length - 1];
    if (minH !== undefined && maxH !== undefined) {
      heightRangeDisplay = `${formatLength(minH, unitSystem, 1)}–${formatLength(maxH, unitSystem, 1)}`;
    }
  }

  const weightCapacityDisplay =
    model.weight_capacity_kg !== null ? formatWeight(model.weight_capacity_kg, unitSystem) : "undisclosed";

  return {
    brandName: brand.name,
    modelName: model.name,
    seriesName: series.name,
    generation: series.generation,
    tubeDisplay,
    holeDisplay,
    spacingDisplay,
    holeFaces: series.hole_faces,
    heightRangeDisplay,
    weightCapacityDisplay,
    verifiedDate: model.last_verified_at,
  };
}

export function buildRackFactSentence(
  brand: Brand,
  series: RackSeries,
  model: RackModel,
  variants: readonly RackVariant[],
  unitSystem: UnitSystem,
): string {
  const params = buildRackFactSentenceParams(brand, series, model, variants, unitSystem);
  return `${params.brandName} ${params.modelName} (${params.seriesName} ${params.generation}) uses ${params.tubeDisplay} uprights with ${params.holeDisplay} holes on ${String(params.holeFaces)} faces spaced ${params.spacingDisplay} on center; heights ${params.heightRangeDisplay}, rated to ${params.weightCapacityDisplay} (verified ${params.verifiedDate}).`;
}

export function buildAttachmentFactSentenceParams(
  brand: Brand,
  attachment: Attachment,
  unitSystem: UnitSystem,
): AttachmentFactSentenceParams {
  const targetTubeDisplay =
    attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
      ? unitSystem === "metric"
        ? `${String(attachment.target_tube_front_mm)}×${String(attachment.target_tube_side_mm)} mm`
        : (attachment.target_tube_nominal ??
          `${String(attachment.target_tube_front_mm)}×${String(attachment.target_tube_side_mm)} mm`)
      : "universal / proprietary";

  const pinDisplay =
    attachment.pin_diameter_mm !== null ? formatHoleDiameter(attachment.pin_diameter_mm, unitSystem) : "none";

  return {
    brandName: brand.name,
    attachmentName: attachment.name,
    category: attachment.category,
    mountType: attachment.mount_type,
    targetTubeDisplay,
    pinDisplay,
    pinCount: attachment.pin_count,
    verifiedDate: attachment.last_verified_at,
  };
}
