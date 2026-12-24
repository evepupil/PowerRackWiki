import {
  formatFeetInches,
  formatHoleDiameter,
  formatLength,
  formatMmAsFractionInches,
  formatPriceCents,
  formatWeight,
  mmToInches,
  roundTo,
  type Locale,
  type UnitSystem,
} from "@powerrack/catalog";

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
    return `${nominal} (${String(f)} × ${String(s)} mm)`;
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
