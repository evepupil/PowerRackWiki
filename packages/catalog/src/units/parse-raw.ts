import { inchesToMm, lbToKg, roundTo } from "./convert.js";

export interface ParsedTubeDimensions {
  readonly front_mm: number;
  readonly side_mm: number;
  readonly nominal: string;
  readonly sourceUnit: "imperial" | "metric";
}

export interface ParsedGauge {
  readonly gauge: number;
  readonly label: string;
  readonly wall_thickness_mm: number;
}

/**
 * 美式碳钢板材号（US Standard Steel Sheet Gauge）常见厚壁对照表（mm）。
 */
const STEEL_GAUGE_TO_MM: Record<number, number> = {
  7: 4.55,
  8: 4.18,
  9: 3.8,
  10: 3.42,
  11: 3.04,
  12: 2.66,
  13: 2.28,
  14: 1.9,
};

/**
 * 解析分数或小数英寸文本为精确毫米（如 `5/8"` -> 15.875, `11/16"` -> 17.4625, `1"` -> 25.4, `3"` -> 76.2）。
 * 严禁将 3" 近似成 75mm。
 */
export function parseFractionInchesToMm(raw: string): number | null {
  const cleaned = raw.trim().replace(/[″”]/g, '"').replace(/\s+/g, " ");

  // Mixed fraction e.g. 1 1/2" or 1-1/2 in
  const mixedMatch = /^(\d+)[\s-]+(\d+)\s*\/\s*(\d+)\s*(?:"|in(?:ch|ches)?)?$/i.exec(cleaned);
  if (mixedMatch !== null) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den === 0 || !Number.isFinite(whole) || !Number.isFinite(num)) {
      return null;
    }
    return inchesToMm(whole + num / den, 4);
  }

  // Pure fraction e.g. 5/8", 11/16 in
  const fractionMatch = /^(\d+)\s*\/\s*(\d+)\s*(?:"|in(?:ch|ches)?)?$/i.exec(cleaned);
  if (fractionMatch !== null) {
    const num = Number(fractionMatch[1]);
    const den = Number(fractionMatch[2]);
    if (den === 0 || !Number.isFinite(num)) {
      return null;
    }
    return inchesToMm(num / den, 4);
  }

  // Decimal inches e.g. 1", 3 in, 93.25"
  const decimalMatch = /^(\d+(?:\.\d+)?)\s*(?:"|in(?:ch|ches)?)$/i.exec(cleaned);
  if (decimalMatch !== null) {
    const inches = Number(decimalMatch[1]);
    if (!Number.isFinite(inches)) {
      return null;
    }
    return inchesToMm(inches, 4);
  }

  return null;
}

/**
 * 解析任意长度原话（支持 mm / cm / m / in / " / ft / 分数英寸）为精确毫米。
 */
export function parseRawLengthToMm(raw: string): number | null {
  const cleaned = raw.trim().replace(/[″”]/g, '"').replace(/[′’]/g, "'");

  // Feet + inches e.g. 7'9" or 8 ft 0 in
  const feetInchMatch = /^(\d+)\s*(?:'|ft)\s*(\d+(?:\.\d+)?)\s*(?:"|in)?$/i.exec(cleaned);
  if (feetInchMatch !== null) {
    const feet = Number(feetInchMatch[1]);
    const inches = Number(feetInchMatch[2]);
    if (!Number.isFinite(feet) || !Number.isFinite(inches)) {
      return null;
    }
    return inchesToMm(feet * 12 + inches, 2);
  }

  // Pure feet e.g. 8 ft, 8'
  const feetMatch = /^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)$/i.exec(cleaned);
  if (feetMatch !== null) {
    const feet = Number(feetMatch[1]);
    if (!Number.isFinite(feet)) {
      return null;
    }
    return inchesToMm(feet * 12, 2);
  }

  // Millimeters e.g. 75mm, 21 mm, 76.2mm
  const mmMatch = /^(\d+(?:\.\d+)?)\s*mm$/i.exec(cleaned);
  if (mmMatch !== null) {
    const mm = Number(mmMatch[1]);
    return Number.isFinite(mm) ? roundTo(mm, 4) : null;
  }

  // Centimeters e.g. 215 cm
  const cmMatch = /^(\d+(?:\.\d+)?)\s*cm$/i.exec(cleaned);
  if (cmMatch !== null) {
    const cm = Number(cmMatch[1]);
    return Number.isFinite(cm) ? roundTo(cm * 10, 4) : null;
  }

  // Meters e.g. 2.2 m
  const mMatch = /^(\d+(?:\.\d+)?)\s*m$/i.exec(cleaned);
  if (mMatch !== null) {
    const meters = Number(mMatch[1]);
    return Number.isFinite(meters) ? roundTo(meters * 1000, 2) : null;
  }

  return parseFractionInchesToMm(cleaned);
}

/**
 * 解析立柱截面原话（如 `3"x3"`, `3" × 3"`, `2x3"`, `75x75mm`, `70×70 mm`）。
 * 绝不把美制 3"×3" 近似成 75×75mm，严格保留 76.2×76.2mm。
 */
export function parseRawTubeSize(raw: string): ParsedTubeDimensions | null {
  const cleaned = raw.trim().replace(/[″”]/g, '"');

  const metricMatch = /^(\d+(?:\.\d+)?)\s*(?:mm)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*mm$/i.exec(cleaned);
  if (metricMatch !== null) {
    const front = Number(metricMatch[1]);
    const side = Number(metricMatch[2]);
    if (!Number.isFinite(front) || !Number.isFinite(side)) {
      return null;
    }
    return {
      front_mm: roundTo(front, 4),
      side_mm: roundTo(side, 4),
      nominal: `${String(front)}×${String(side)}mm`,
      sourceUnit: "metric",
    };
  }

  const imperialMatch = /^(\d+(?:\.\d+)?)\s*(?:"|in)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:"|in(?:ch|ches)?)$/i.exec(cleaned);
  if (imperialMatch !== null) {
    const frontIn = Number(imperialMatch[1]);
    const sideIn = Number(imperialMatch[2]);
    if (!Number.isFinite(frontIn) || !Number.isFinite(sideIn)) {
      return null;
    }
    return {
      front_mm: inchesToMm(frontIn, 4),
      side_mm: inchesToMm(sideIn, 4),
      nominal: `${String(frontIn)}"×${String(sideIn)}"`,
      sourceUnit: "imperial",
    };
  }

  return null;
}

/**
 * 解析钢材号（如 `11-gauge`, `11ga`, `14 gauge`）为精确壁厚毫米。
 */
export function parseSteelGauge(raw: string): ParsedGauge | null {
  const match = /\b(\d{1,2})\s*-?\s*(?:gauge|ga)\b/i.exec(raw.trim());
  if (match === null) {
    return null;
  }
  const gauge = Number(match[1]);
  const thickness = STEEL_GAUGE_TO_MM[gauge];
  if (thickness === undefined) {
    return null;
  }
  return {
    gauge,
    label: `${String(gauge)}-gauge`,
    wall_thickness_mm: thickness,
  };
}

/**
 * 解析承重文本（如 `1,000 lb`, `1000 lbs`, `600 kg`）为千克。
 */
export function parseRawWeightToKg(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, "");
  const kgMatch = /^(\d+(?:\.\d+)?)\s*kg$/i.exec(cleaned);
  if (kgMatch !== null) {
    const kg = Number(kgMatch[1]);
    return Number.isFinite(kg) ? roundTo(kg, 2) : null;
  }
  const lbMatch = /^(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)$/i.exec(cleaned);
  if (lbMatch !== null) {
    const lb = Number(lbMatch[1]);
    return Number.isFinite(lb) ? lbToKg(lb, 2) : null;
  }
  return null;
}
