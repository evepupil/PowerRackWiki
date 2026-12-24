import type { UnitSystem } from "../i18n/locales.js";

export const MM_PER_INCH = 25.4;
export const INCHES_PER_FOOT = 12;
export const MM_PER_FOOT = MM_PER_INCH * INCHES_PER_FOOT; // 304.8
export const LB_PER_KG = 2.20462262185;

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function mmToInches(mm: number, decimals = 4): number {
  return roundTo(mm / MM_PER_INCH, decimals);
}

export function inchesToMm(inches: number, decimals = 4): number {
  return roundTo(inches * MM_PER_INCH, decimals);
}

export function mmToFeet(mm: number, decimals = 4): number {
  return roundTo(mm / MM_PER_FOOT, decimals);
}

export function feetToMm(feet: number, decimals = 2): number {
  return roundTo(feet * MM_PER_FOOT, decimals);
}

export function kgToLb(kg: number, decimals = 1): number {
  return roundTo(kg * LB_PER_KG, decimals);
}

export function lbToKg(lb: number, decimals = 2): number {
  return roundTo(lb / LB_PER_KG, decimals);
}

/**
 * 常用力量器械分数英寸真值对照表（精确到小数毫米，绝不把 3" 近似为 75mm）。
 */
const KNOWN_FRACTION_INCHES: readonly { readonly mm: number; readonly label: string }[] = [
  { mm: 12.7, label: '1/2"' },
  { mm: 15.875, label: '5/8"' },
  { mm: 17.4625, label: '11/16"' },
  { mm: 19.05, label: '3/4"' },
  { mm: 25.4, label: '1"' },
  { mm: 50.8, label: '2"' },
  { mm: 76.2, label: '3"' },
];

/**
 * 将毫米格式化为标准分数英寸（若命中常见美制分数容差 ≤ 0.05mm 则返回精确分数，否则返回小数英寸）。
 */
export function formatMmAsFractionInches(mm: number): string {
  for (const item of KNOWN_FRACTION_INCHES) {
    if (Math.abs(mm - item.mm) <= 0.05) {
      return item.label;
    }
  }
  const inches = mmToInches(mm, 2);
  return `${String(inches)}"`;
}

export function formatLength(mm: number, unitSystem: UnitSystem, decimals = 1): string {
  if (unitSystem === "metric") {
    return `${String(roundTo(mm, decimals))} mm`;
  }
  return `${String(mmToInches(mm, decimals))}"`;
}

export function formatHoleDiameter(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    const rounded = roundTo(mm, 2);
    return `${String(rounded)} mm`;
  }
  return formatMmAsFractionInches(mm);
}

export function formatFeetInches(mm: number): string {
  const totalInches = Math.round(mm / MM_PER_INCH);
  const feet = Math.floor(totalInches / INCHES_PER_FOOT);
  const inches = totalInches % INCHES_PER_FOOT;
  return `${String(feet)}'${String(inches)}"`;
}

export function formatWeight(kg: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${String(roundTo(kg, 1))} kg`;
  }
  return `${String(Math.round(kgToLb(kg, 0)))} lb`;
}

export function formatPriceCents(cents: number, currency: string, locale = "en"): string {
  const amount = cents / 100;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "JPY" ? 0 : 0,
  }).format(amount);
}
