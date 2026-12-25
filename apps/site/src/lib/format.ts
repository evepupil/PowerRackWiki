import type { Locale, UnitSystem } from "@powerrack/catalog/locales";
import {
  formatFeetInches,
  formatHoleDiameter,
  formatLength,
  formatMmAsFractionInches,
  formatPriceCents,
  formatWeight,
  mmToInches,
  roundTo,
} from "@powerrack/catalog/units";

export interface LengthFormatOptions {
  readonly decimals?: number | undefined;
  readonly showCentimeters?: boolean | undefined;
}

const LOCALE_INTL_TAG: Record<Locale, string> = {
  en: "en-US",
  de: "de-DE",
  fr: "fr-FR",
  es: "es-ES",
  ja: "ja-JP",
  zh: "zh-CN",
};

/**
 * 统一长度格式化（支持 mm / cm / in）。
 */
export function formatLengthValue(mm: number, unitSystem: UnitSystem, options?: LengthFormatOptions): string {
  const decimals = options?.decimals ?? 1;
  if (unitSystem === "metric") {
    if (options?.showCentimeters === true) {
      return `${String(roundTo(mm / 10, decimals))} cm`;
    }
    return formatLength(mm, "metric", decimals);
  }
  return formatLength(mm, "imperial", decimals);
}

/**
 * 格式化深蹲架高度：英制显示英寸并附英尺英寸（如 90.3" (7'6")），公制显示毫米与厘米（如 2292 mm）。
 */
export function formatHeightDimension(
  mm: number,
  unitSystem: UnitSystem,
  options?: { readonly compact?: boolean | undefined },
): string {
  if (unitSystem === "metric") {
    const roundedMm = Math.round(mm);
    if (options?.compact === true) {
      return `${String(roundedMm)} mm`;
    }
    return `${String(roundedMm)} mm (${String(roundTo(mm / 10, 1))} cm)`;
  }
  const inches = roundTo(mmToInches(mm, 2), 1);
  if (options?.compact === true) {
    return `${String(inches)}"`;
  }
  return `${String(inches)}" (${formatFeetInches(mm)})`;
}

/**
 * 格式化深度尺寸。
 */
export function formatDepthDimension(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${String(Math.round(mm))} mm`;
  }
  return `${String(roundTo(mmToInches(mm, 2), 1))}"`;
}

/**
 * 格式化立柱方管截面：保留真实毫米区别，绝不把 76.2mm 与 75.0mm 混同。
 */
export function formatTubeCrossSection(
  frontMm: number,
  sideMm: number,
  unitSystem: UnitSystem,
  nominal?: string,
): string {
  const f = roundTo(frontMm, 1);
  const s = roundTo(sideMm, 1);
  if (unitSystem === "metric") {
    return `${String(f)} × ${String(s)} mm`;
  }
  const frontIn = formatMmAsFractionInches(frontMm);
  const sideIn = formatMmAsFractionInches(sideMm);
  const isTrueImperial = Math.abs(frontMm - 76.2) <= 0.1 || Math.abs(frontMm - 50.8) <= 0.1;
  if (isTrueImperial) {
    return `${frontIn} × ${sideIn} (${String(f)} mm)`;
  }
  if (nominal !== undefined && nominal.trim().length > 0) {
    const cleanNominal = nominal.replace(/\s*\([^)]*\)\s*$/, "").trim();
    const base = cleanNominal.length > 0 ? cleanNominal : nominal.trim();
    return `${base} (${String(f)} × ${String(s)} mm)`;
  }
  return `${frontIn} × ${sideIn} (${String(f)} × ${String(s)} mm)`;
}

/**
 * 格式化孔径 / 插销直径。
 */
export function formatHoleSize(mm: number, unitSystem: UnitSystem): string {
  return formatHoleDiameter(mm, unitSystem);
}

/**
 * 格式化主孔距与卧推加密孔距。
 */
export function formatHoleSpacing(mainMm: number, benchMm: number | null, unitSystem: UnitSystem): string {
  const mainLabel = unitSystem === "metric" ? `${String(roundTo(mainMm, 1))} mm` : formatMmAsFractionInches(mainMm);
  if (benchMm === null) {
    return mainLabel;
  }
  const benchLabel = unitSystem === "metric" ? `${String(roundTo(benchMm, 1))} mm` : formatMmAsFractionInches(benchMm);
  return `${mainLabel} / ${benchLabel}`;
}

/**
 * 格式化重量与承重（lb / kg）。
 */
export function formatWeightValue(kg: number, unitSystem: UnitSystem): string {
  return formatWeight(kg, unitSystem);
}

/**
 * 格式化单品 MSRP（美分/分转本地货币）；价格为空时返回 null。
 */
export function formatMsrp(cents: number | null, currency: string, locale: Locale = "en"): string | null {
  if (cents === null) {
    return null;
  }
  return formatPriceCents(cents, currency, LOCALE_INTL_TAG[locale]);
}

/**
 * 格式化多变体价格区间（如 "$1,099 – $1,475"）。
 */
export function formatMsrpRange(
  variants: readonly { readonly msrp_cents: number | null; readonly currency: string }[],
  locale: Locale = "en",
): string | null {
  const priced = variants.filter(
    (item): item is { readonly msrp_cents: number; readonly currency: string } => item.msrp_cents !== null,
  );
  if (priced.length === 0) {
    return null;
  }
  const primaryCurrency = priced[0]?.currency ?? "USD";
  const sameCurrency = priced.filter((item) => item.currency === primaryCurrency);
  let min = sameCurrency[0]?.msrp_cents ?? 0;
  let max = min;
  for (const item of sameCurrency) {
    if (item.msrp_cents < min) min = item.msrp_cents;
    if (item.msrp_cents > max) max = item.msrp_cents;
  }
  const minText = formatMsrp(min, primaryCurrency, locale);
  if (minText === null) {
    return null;
  }
  if (min === max) {
    return minText;
  }
  const maxText = formatMsrp(max, primaryCurrency, locale);
  return maxText !== null ? `${minText} – ${maxText}` : minText;
}

const CURRENCY_BY_REGION: Readonly<Record<string, string>> = {
  NA: "USD",
  EU: "EUR",
  UK: "GBP",
  JP: "JPY",
};

/** 静态参考汇率（基准 USD = 1.0），仅用于切换大区时提供参考币种折算估算 */
const USD_PER_UNIT: Readonly<Record<string, number>> = {
  USD: 1,
  EUR: 1.09,
  GBP: 1.27,
  JPY: 1 / 152,
  CAD: 0.73,
  AUD: 0.65,
  SEK: 0.095,
};

export interface RegionalPriceResult {
  readonly formatted: string;
  readonly targetCurrency: string;
  readonly sourceCurrency: string;
  readonly isConverted: boolean;
  readonly originalFormatted: string;
}

function convertCentsCurrency(cents: number, fromCurrency: string, toCurrency: string): number {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return cents;
  const fromUsd = USD_PER_UNIT[from];
  const toUsd = USD_PER_UNIT[to];
  if (fromUsd === undefined || toUsd === undefined) return cents;
  const converted = (cents * fromUsd) / toUsd;
  if (to === "JPY") {
    return Math.round(converted / 10000) * 10000;
  }
  return Math.round(converted / 500) * 500;
}

/**
 * 按当前选定购物大区（NA/EU/UK/JP）联动展示参考价与目标币种。
 * 若原币种与大区主币种一致，直接输出官方原价；否则换算为近似参考币种并加注 `≈`。
 */
export function formatRegionalPriceRange(
  minCents: number | null,
  maxCents: number | null,
  sourceCurrency: string,
  region: string,
  locale: Locale = "en",
): RegionalPriceResult | null {
  if (minCents === null) return null;
  const upperSource = sourceCurrency.toUpperCase();
  const targetCurrency = CURRENCY_BY_REGION[region] ?? upperSource;
  const effMax = maxCents ?? minCents;

  const origMin = formatMsrp(minCents, upperSource, locale);
  if (origMin === null) return null;
  const origMax = effMax !== minCents ? formatMsrp(effMax, upperSource, locale) : null;
  const originalFormatted = origMax !== null ? `${origMin} – ${origMax}` : origMin;

  if (
    upperSource === targetCurrency ||
    USD_PER_UNIT[upperSource] === undefined ||
    USD_PER_UNIT[targetCurrency] === undefined
  ) {
    return {
      formatted: originalFormatted,
      targetCurrency: upperSource,
      sourceCurrency: upperSource,
      isConverted: false,
      originalFormatted,
    };
  }

  const convMin = convertCentsCurrency(minCents, upperSource, targetCurrency);
  const convMax = convertCentsCurrency(effMax, upperSource, targetCurrency);
  const minText = formatMsrp(convMin, targetCurrency, locale);
  if (minText === null) return null;
  const maxText = convMax !== convMin ? formatMsrp(convMax, targetCurrency, locale) : null;
  const formatted = maxText !== null ? `≈ ${minText} – ${maxText}` : `≈ ${minText}`;

  return {
    formatted,
    targetCurrency,
    sourceCurrency: upperSource,
    isConverted: true,
    originalFormatted,
  };
}

/**
 * 提取多变体主币种的价格上下限（美分/分），供 RegionBuyCard 大区币种联动使用。
 */
export function extractMsrpRangeData(
  variants: readonly { readonly msrp_cents: number | null; readonly currency: string }[],
): { readonly minCents: number; readonly maxCents: number; readonly currency: string } | null {
  const priced = variants.filter(
    (item): item is { readonly msrp_cents: number; readonly currency: string } => item.msrp_cents !== null,
  );
  if (priced.length === 0) return null;
  const currency = priced[0]?.currency ?? "USD";
  const sameCurrency = priced.filter((item) => item.currency === currency);
  let minCents = sameCurrency[0]?.msrp_cents ?? 0;
  let maxCents = minCents;
  for (const item of sameCurrency) {
    if (item.msrp_cents < minCents) minCents = item.msrp_cents;
    if (item.msrp_cents > maxCents) maxCents = item.msrp_cents;
  }
  return { minCents, maxCents, currency };
}

/**
 * 格式化单向公差差值（强制带正负号与两位毫米小数，如 "+1.20 mm" / "-0.50 mm"）。
 */
export function formatToleranceDeltaMm(deltaMm: number, unitSystem?: UnitSystem): string {
  const rounded = roundTo(deltaMm, 2);
  const sign = rounded > 0 ? "+" : rounded < 0 ? "-" : "";
  const absMm = Math.abs(rounded).toFixed(2);
  const mmText = `${sign}${absMm} mm`;
  if (unitSystem === "imperial") {
    const absIn = Math.abs(mmToInches(rounded, 3)).toFixed(3);
    return `${sign}${absIn}" (${mmText})`;
  }
  return mmText;
}

export { formatFeetInches };
