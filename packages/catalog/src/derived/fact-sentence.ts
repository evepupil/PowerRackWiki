import type { Locale, UnitSystem } from "../i18n/locales";
import type { Attachment } from "../schema/attachment";
import type { Brand } from "../schema/brand";
import type { RackModel, RackSeries, RackVariant } from "../schema/rack";
import { formatHoleDiameter, formatLength, formatMmAsFractionInches, formatWeight, roundTo } from "../units/convert";
import { formatBrandProductName } from "./brand-name";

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

function formatTubeForSentence(frontMm: number, sideMm: number, unitSystem: UnitSystem, nominal?: string): string {
  const f = roundTo(frontMm, 1);
  const s = roundTo(sideMm, 1);
  const mmText = `${String(f)}×${String(s)} mm`;
  if (unitSystem === "metric") {
    return mmText;
  }
  const cleanNominal = nominal?.trim();
  if (cleanNominal !== undefined && cleanNominal.length > 0) {
    if (cleanNominal.toLowerCase().includes("mm")) {
      return cleanNominal;
    }
    return `${cleanNominal} (${mmText})`;
  }
  return `${formatMmAsFractionInches(frontMm)}×${formatMmAsFractionInches(sideMm)} (${mmText})`;
}

function formatHoleForSentence(holeMm: number, unitSystem: UnitSystem): string {
  const roundedMm = roundTo(holeMm, 2);
  if (unitSystem === "metric") {
    return `${String(roundedMm)} mm`;
  }
  const imperial = formatHoleDiameter(holeMm, "imperial");
  return `${imperial} (${String(roundedMm)} mm)`;
}

function formatSpacingForSentence(spacingMm: number, unitSystem: UnitSystem): string {
  const roundedMm = roundTo(spacingMm, 1);
  if (unitSystem === "metric") {
    return `${String(roundedMm)} mm`;
  }
  return `${formatMmAsFractionInches(spacingMm)} (${String(roundedMm)} mm)`;
}

function formatSeriesQualifier(series: RackSeries): string {
  const gen = series.generation.trim();
  if (gen.length === 0 || gen.toLowerCase() === "current" || series.name.toLowerCase().includes(gen.toLowerCase())) {
    return series.name;
  }
  return `${series.name} ${gen}`;
}

function formatHeightRange(variants: readonly RackVariant[], unitSystem: UnitSystem): string | null {
  const heights = variants.map((v) => v.height_mm).sort((a, b) => a - b);
  if (heights.length === 0) {
    return null;
  }
  const minH = heights[0];
  const maxH = heights[heights.length - 1];
  if (minH === undefined || maxH === undefined) {
    return null;
  }
  if (Math.abs(maxH - minH) < 1) {
    return formatLength(minH, unitSystem, 1);
  }
  return `${formatLength(minH, unitSystem, 1)}–${formatLength(maxH, unitSystem, 1)}`;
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
  const tubeDisplay = formatTubeForSentence(
    series.tube_front_mm,
    series.tube_side_mm,
    unitSystem,
    series.tube_width_nominal,
  );
  const holeDisplay = formatHoleDiameter(series.hole_diameter_mm, unitSystem);
  const spacingDisplay = formatLength(series.hole_spacing_main_mm, unitSystem, 1);
  const heightRangeDisplay = formatHeightRange(variants, unitSystem) ?? "undisclosed";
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
  const fullName = formatBrandProductName(params.brandName, params.modelName);
  return `${fullName} (${params.seriesName} ${params.generation}) uses ${params.tubeDisplay} uprights with ${params.holeDisplay} holes on ${String(params.holeFaces)} faces spaced ${params.spacingDisplay} on center; heights ${params.heightRangeDisplay}, rated to ${params.weightCapacityDisplay} (verified ${params.verifiedDate}).`;
}

/**
 * 生成六语言地道自然的单品深蹲架事实摘要句（公制模式下绝不输出重复数值）。
 */
export function buildLocalizedRackFactSentence(
  locale: Locale,
  brand: Brand,
  series: RackSeries,
  model: RackModel,
  variants: readonly RackVariant[],
  unitSystem: UnitSystem,
  structureTypeLabel: string,
): string {
  const fullName = formatBrandProductName(brand.name, model.name);
  const seriesLabel = formatSeriesQualifier(series);
  const tube = formatTubeForSentence(series.tube_front_mm, series.tube_side_mm, unitSystem, series.tube_width_nominal);
  const hole = formatHoleForSentence(series.hole_diameter_mm, unitSystem);
  const spacing = formatSpacingForSentence(series.hole_spacing_main_mm, unitSystem);
  const benchSpacing =
    series.hole_spacing_bench_mm !== null ? formatSpacingForSentence(series.hole_spacing_bench_mm, unitSystem) : null;
  const heightRange = formatHeightRange(variants, unitSystem);
  const capacity = model.weight_capacity_kg !== null ? formatWeight(model.weight_capacity_kg, unitSystem) : null;
  const faces = String(series.hole_faces);

  switch (locale) {
    case "en": {
      const benchPart = benchSpacing !== null ? ` (${benchSpacing} bench zone)` : "";
      const extras: string[] = [];
      if (heightRange !== null) extras.push(`available in ${heightRange} height`);
      if (capacity !== null) extras.push(`rated to ${capacity}`);
      const tail = extras.length > 0 ? `; ${extras.join(", ")}` : "";
      return `${fullName} (${seriesLabel}) is a ${structureTypeLabel} built on ${tube} uprights with ${hole} holes on ${faces} faces spaced ${spacing} on center${benchPart}${tail}.`;
    }
    case "de": {
      const benchPart = benchSpacing !== null ? ` (${benchSpacing} im Bankdrückbereich)` : "";
      const extras: string[] = [];
      if (heightRange !== null) extras.push(`Bauhöhe ${heightRange}`);
      if (capacity !== null) extras.push(`Belastbarkeit bis ${capacity}`);
      const tail = extras.length > 0 ? `; ${extras.join(", ")}` : "";
      return `Das ${fullName} (${seriesLabel}) ist ein ${structureTypeLabel} mit ${tube}-Pfosten und ${hole}-Bohrungen an ${faces} Seiten im Abstand von ${spacing}${benchPart}${tail}.`;
    }
    case "fr": {
      const benchPart = benchSpacing !== null ? ` (${benchSpacing} en zone développé couché)` : "";
      const extras: string[] = [];
      if (heightRange !== null) extras.push(`hauteur ${heightRange}`);
      if (capacity !== null) extras.push(`charge maximale ${capacity}`);
      const tail = extras.length > 0 ? ` ; ${extras.join(", ")}` : "";
      return `Le ${fullName} (${seriesLabel}) est un ${structureTypeLabel} doté de montants ${tube}, percés sur ${faces} faces avec des trous de ${hole} espacés de ${spacing}${benchPart}${tail}.`;
    }
    case "es": {
      const benchPart = benchSpacing !== null ? ` (${benchSpacing} en zona de banca)` : "";
      const extras: string[] = [];
      if (heightRange !== null) extras.push(`altura de ${heightRange}`);
      if (capacity !== null) extras.push(`capacidad de carga de ${capacity}`);
      const tail = extras.length > 0 ? `; ${extras.join(", ")}` : "";
      return `El ${fullName} (${seriesLabel}) es un ${structureTypeLabel} con postes de ${tube} y orificios de ${hole} en ${faces} caras con un paso de ${spacing}${benchPart}${tail}.`;
    }
    case "ja": {
      const benchPart = benchSpacing !== null ? `・ベンチ部 ${benchSpacing}` : "";
      const extras: string[] = [];
      if (heightRange !== null) extras.push(`全高 ${heightRange}`);
      if (capacity !== null) extras.push(`耐荷重 ${capacity}`);
      const tail = extras.length > 0 ? `（${extras.join("、")}）` : "";
      return `${fullName}（${seriesLabel}）は、${tube} 支柱に ${faces} 面 ${hole} 穴（穴ピッチ ${spacing}${benchPart}）を採用した ${structureTypeLabel} です${tail}。`;
    }
    case "zh": {
      const benchPart = benchSpacing !== null ? `（卧推区加密孔距 ${benchSpacing}）` : "";
      const extras: string[] = [];
      if (heightRange !== null) extras.push(`高度规格 ${heightRange}`);
      if (capacity !== null) extras.push(`标称承重 ${capacity}`);
      const tail = extras.length > 0 ? `，${extras.join("，")}` : "";
      return `${fullName}（${seriesLabel}）是一款${structureTypeLabel}，采用 ${tube} 立柱，${faces} 面开孔，孔径 ${hole}、主孔距 ${spacing}${benchPart}${tail}。`;
    }
  }
}

export function buildAttachmentFactSentenceParams(
  brand: Brand,
  attachment: Attachment,
  unitSystem: UnitSystem,
): AttachmentFactSentenceParams {
  const targetTubeDisplay =
    attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
      ? formatTubeForSentence(
          attachment.target_tube_front_mm,
          attachment.target_tube_side_mm,
          unitSystem,
          attachment.target_tube_nominal,
        )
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

/**
 * 生成六语言地道自然的单品配件事实摘要句（公制模式下绝不输出重复数值）。
 */
export function buildLocalizedAttachmentFactSentence(
  locale: Locale,
  brand: Brand,
  attachment: Attachment,
  unitSystem: UnitSystem,
  categoryLabel: string,
  mountTypeLabel: string,
): string {
  const fullName = formatBrandProductName(brand.name, attachment.name);
  const tube =
    attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
      ? formatTubeForSentence(
          attachment.target_tube_front_mm,
          attachment.target_tube_side_mm,
          unitSystem,
          attachment.target_tube_nominal,
        )
      : null;
  const pin =
    attachment.pin_diameter_mm !== null ? formatHoleForSentence(attachment.pin_diameter_mm, unitSystem) : null;
  const span =
    attachment.pin_count >= 2 && attachment.pin_center_span_mm !== null
      ? formatSpacingForSentence(attachment.pin_center_span_mm, unitSystem)
      : null;
  const insideWidth =
    attachment.target_inside_width_mm !== null ? formatLength(attachment.target_inside_width_mm, unitSystem, 1) : null;
  const capacity =
    attachment.weight_capacity_kg !== null ? formatWeight(attachment.weight_capacity_kg, unitSystem) : null;
  const pinCountStr = String(attachment.pin_count);

  switch (locale) {
    case "en": {
      const specs: string[] = [];
      if (tube !== null) specs.push(`sized for ${tube} uprights`);
      if (pin !== null) {
        specs.push(
          attachment.pin_count > 1
            ? `using ${pinCountStr}× ${pin} pins${span !== null ? ` on ${span} center spacing` : ""}`
            : `using a ${pin} pin`,
        );
      }
      if (insideWidth !== null) specs.push(`${insideWidth} target inside width`);
      if (capacity !== null) specs.push(`rated to ${capacity}`);
      const detail = specs.length > 0 ? `, ${specs.join(", ")}` : "";
      return `${fullName} is a ${mountTypeLabel} ${categoryLabel}${detail}.`;
    }
    case "de": {
      const specs: string[] = [];
      if (tube !== null) specs.push(`für ${tube}-Pfosten`);
      if (pin !== null) {
        specs.push(
          attachment.pin_count > 1
            ? `mit ${pinCountStr}× ${pin}-Bolzen${span !== null ? ` (${span} Lochabstand)` : ""}`
            : `mit ${pin}-Bolzen`,
        );
      }
      if (insideWidth !== null) specs.push(`Innenbreite ${insideWidth}`);
      if (capacity !== null) specs.push(`Belastbarkeit bis ${capacity}`);
      const detail = specs.length > 0 ? `, ${specs.join(", ")}` : "";
      return `${fullName} ist ein Zubehörteil der Kategorie ${categoryLabel} (${mountTypeLabel})${detail}.`;
    }
    case "fr": {
      const specs: string[] = [];
      if (tube !== null) specs.push(`conçu pour des montants de ${tube}`);
      if (pin !== null) {
        specs.push(
          attachment.pin_count > 1
            ? `avec ${pinCountStr} axes de ${pin}${span !== null ? ` espacés de ${span}` : ""}`
            : `avec un axe de ${pin}`,
        );
      }
      if (insideWidth !== null) specs.push(`largeur intérieure cible de ${insideWidth}`);
      if (capacity !== null) specs.push(`charge maximale de ${capacity}`);
      const detail = specs.length > 0 ? `, ${specs.join(", ")}` : "";
      return `${fullName} est un accessoire de type ${categoryLabel} à fixation ${mountTypeLabel}${detail}.`;
    }
    case "es": {
      const specs: string[] = [];
      if (tube !== null) specs.push(`diseñado para postes de ${tube}`);
      if (pin !== null) {
        specs.push(
          attachment.pin_count > 1
            ? `con ${pinCountStr} pasadores de ${pin}${span !== null ? ` con paso de ${span}` : ""}`
            : `con pasador de ${pin}`,
        );
      }
      if (insideWidth !== null) specs.push(`ancho interior objetivo de ${insideWidth}`);
      if (capacity !== null) specs.push(`capacidad de ${capacity}`);
      const detail = specs.length > 0 ? `, ${specs.join(", ")}` : "";
      return `${fullName} es un accesorio de ${categoryLabel} con montaje ${mountTypeLabel}${detail}.`;
    }
    case "ja": {
      const specs: string[] = [];
      if (tube !== null) specs.push(`${tube} 支柱対応`);
      if (pin !== null) {
        specs.push(
          attachment.pin_count > 1
            ? `${pin} ピン ×${pinCountStr}${span !== null ? `（ピン間 ${span}）` : ""}`
            : `${pin} ピン仕様`,
        );
      }
      if (insideWidth !== null) specs.push(`対応内幅 ${insideWidth}`);
      if (capacity !== null) specs.push(`耐荷重 ${capacity}`);
      const detail = specs.length > 0 ? `（${specs.join("・")}）` : "";
      return `${fullName} は、${mountTypeLabel}式の${categoryLabel}です${detail}。`;
    }
    case "zh": {
      const specs: string[] = [];
      if (tube !== null) specs.push(`适配 ${tube} 立柱`);
      if (pin !== null) {
        specs.push(
          attachment.pin_count > 1
            ? `配备 ${pinCountStr} 根 ${pin} 插销${span !== null ? `（中心跨距 ${span}）` : ""}`
            : `配备 ${pin} 插销`,
        );
      }
      if (insideWidth !== null) specs.push(`目标内宽 ${insideWidth}`);
      if (capacity !== null) specs.push(`标称承重 ${capacity}`);
      const detail = specs.length > 0 ? `，${specs.join("，")}` : "";
      return `${fullName} 是一款采用${mountTypeLabel}结构的${categoryLabel}${detail}。`;
    }
  }
}
