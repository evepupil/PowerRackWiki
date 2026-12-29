import {
  formatBrandProductName,
  formatHoleDiameter,
  formatLength,
  formatPriceCents,
  formatWeight,
  roundTo,
  type Attachment,
  type AttachmentCategory,
  type Brand,
  type CompatibilityLevel,
  type GenerationDiff,
  type Locale,
  type ModelPercentiles,
  type MountType,
  type RackModel,
  type RackSeries,
  type RackVariant,
  type StructureType,
  type UnitSystem,
} from "@powerrack/catalog";
import type { DiscoveredAttachmentItem, CompatibilityResult } from "@powerrack/rack-core";

export interface DetailInsightBlock {
  readonly id: string;
  readonly heading: string;
  readonly body: string;
}

export interface DetailInsightsResult {
  readonly sectionTitle: string;
  readonly blocks: readonly DetailInsightBlock[];
}

export interface AttachmentSeriesFitSummaryItem {
  readonly series: RackSeries;
  readonly seriesBrand: Brand | undefined;
  readonly representativeModel: RackModel | undefined;
  readonly proprietaryCount: number;
  readonly allProprietary: boolean;
  readonly evaluation: CompatibilityResult;
}

export interface PeerModelMetric {
  readonly slug: string;
  readonly name: string;
  readonly structure_type: StructureType;
  readonly maxDepthMm: number | null;
  readonly maxHeightMm: number | null;
  readonly minPriceCents: number | null;
  readonly currency: string | null;
}

export interface BuildRackInsightsInput {
  readonly locale: Locale;
  readonly brand: Brand;
  readonly series: RackSeries;
  readonly model: RackModel;
  readonly variants: readonly RackVariant[];
  readonly percentiles: ModelPercentiles | undefined;
  readonly discoveredAttachments: readonly DiscoveredAttachmentItem[];
  readonly brandMap: ReadonlyMap<string, Brand>;
  readonly peerBrandModels: readonly RackModel[];
  readonly peerModelMetrics?: readonly PeerModelMetric[] | undefined;
  readonly generationDiffs: readonly GenerationDiff[];
  readonly unitSystem: UnitSystem;
}

export interface BuildAttachmentInsightsInput {
  readonly locale: Locale;
  readonly brand: Brand;
  readonly attachment: Attachment;
  readonly seriesFitList: readonly AttachmentSeriesFitSummaryItem[];
  readonly unitSystem: UnitSystem;
  readonly peerBrandAttachments?: readonly Attachment[] | undefined;
}

const LOCALE_INTL_TAG: Record<Locale, string> = {
  en: "en-US",
  de: "de-DE",
  fr: "fr-FR",
  es: "es-ES",
  ja: "ja-JP",
  zh: "zh-CN",
};

const CATEGORY_LABELS: Record<Locale, Record<AttachmentCategory, string>> = {
  en: {
    j_cup: "J-Cups",
    spotter_arms: "spotter arms",
    safety_straps: "safety straps",
    dip_attachment: "dip bars",
    landmine: "landmines",
    weight_horn: "weight horns",
    jammer_arms: "lever arms",
    leg_roller: "leg rollers",
  },
  de: {
    j_cup: "J-Cups",
    spotter_arms: "Spotter-Arme",
    safety_straps: "Sicherheitsgurte",
    dip_attachment: "Dip-Barren",
    landmine: "Landmines",
    weight_horn: "Gewichtshörner",
    jammer_arms: "Lever Arms",
    leg_roller: "Beinpolster",
  },
  fr: {
    j_cup: "J-Cups",
    spotter_arms: "bras de sécurité",
    safety_straps: "sangles de sécurité",
    dip_attachment: "barres à dips",
    landmine: "landmines",
    weight_horn: "supports de disques",
    jammer_arms: "bras de levier",
    leg_roller: "rouleaux de jambes",
  },
  es: {
    j_cup: "J-Cups",
    spotter_arms: "brazos spotter",
    safety_straps: "correas de seguridad",
    dip_attachment: "barras de fondos",
    landmine: "landmines",
    weight_horn: "soportes de discos",
    jammer_arms: "brazos de palanca",
    leg_roller: "rodillos de pierna",
  },
  ja: {
    j_cup: "Jカップ",
    spotter_arms: "セーフティアーム",
    safety_straps: "セーフティストラップ",
    dip_attachment: "ディップバー",
    landmine: "ランドマイン",
    weight_horn: "ウェイトホーン",
    jammer_arms: "レバーアーム",
    leg_roller: "レッグローラー",
  },
  zh: {
    j_cup: "J型钩",
    spotter_arms: "保护臂",
    safety_straps: "安全带",
    dip_attachment: "双杠臂屈伸架",
    landmine: "地雷管",
    weight_horn: "杠铃片收纳杆",
    jammer_arms: "杠杆臂",
    leg_roller: "压腿海绵滚轴",
  },
};

const STRUCTURE_LABELS: Record<Locale, Record<StructureType, string>> = {
  en: {
    four_post: "4-post cage",
    six_post: "6-post storage cage",
    half_rack: "half rack",
    wall_mount: "wall-mounted frame",
    flat_foot: "flat-foot freestanding cage",
    folding_wall: "folding wall unit",
  },
  de: {
    four_post: "4-Pfosten-Käfig",
    six_post: "6-Pfosten-Rack",
    half_rack: "Half Rack",
    wall_mount: "Wand-Rack",
    flat_foot: "Flat-Foot-Gestell",
    folding_wall: "Klapp-Wandrack",
  },
  fr: {
    four_post: "cage 4 montants",
    six_post: "cage 6 montants",
    half_rack: "half rack",
    wall_mount: "structure murale",
    flat_foot: "cage flat-foot",
    folding_wall: "rack mural pliable",
  },
  es: {
    four_post: "jaula de 4 postes",
    six_post: "jaula de 6 postes",
    half_rack: "half rack",
    wall_mount: "rack de pared",
    flat_foot: "jaula flat-foot",
    folding_wall: "rack abatible de pared",
  },
  ja: {
    four_post: "4支柱ケージ",
    six_post: "6支柱ラック",
    half_rack: "ハーフラック",
    wall_mount: "壁固定フレーム",
    flat_foot: "フラットフット自立ケージ",
    folding_wall: "折りたたみ壁掛けラック",
  },
  zh: {
    four_post: "四柱全框",
    six_post: "六柱带收纳全框",
    half_rack: "半框深蹲架",
    wall_mount: "壁挂式框架",
    flat_foot: "平脚免打孔全框",
    folding_wall: "折叠壁挂架",
  },
};

const MOUNT_LABELS: Record<Locale, Record<MountType, string>> = {
  en: {
    pin_only: "pin-only",
    wrap_3_side: "3-sided wrap",
    wrap_4_side: "4-sided wrap",
    bolt_on: "bolt-on",
    keyhole: "keyhole slot",
    span_crossmember: "crossmember span",
    proprietary: "proprietary",
  },
  de: {
    pin_only: "Steckbolzen",
    wrap_3_side: "3-seitige Klammer",
    wrap_4_side: "4-seitige Vollklammer",
    bolt_on: "Schraubmontage",
    keyhole: "Schlüsselloch",
    span_crossmember: "Querstreben-Spannmaß",
    proprietary: "proprietär",
  },
  fr: {
    pin_only: "axe traversant seul",
    wrap_3_side: "étrier 3 faces",
    wrap_4_side: "manchon 4 faces",
    bolt_on: "boulonné",
    keyhole: "fente serrure",
    span_crossmember: "entretoise",
    proprietary: "propriétaire",
  },
  es: {
    pin_only: "solo pasador",
    wrap_3_side: "abrazadera 3 caras",
    wrap_4_side: "abrazadera 4 caras",
    bolt_on: "atornillado",
    keyhole: "ranura llave",
    span_crossmember: "travesaño",
    proprietary: "propietario",
  },
  ja: {
    pin_only: "ピン差し込み",
    wrap_3_side: "3面包み込み",
    wrap_4_side: "4面囲み",
    bolt_on: "ボルト固定",
    keyhole: "キーホール",
    span_crossmember: "クロスメンバー渡し",
    proprietary: "独自マウント",
  },
  zh: {
    pin_only: "单插销直插",
    wrap_3_side: "三面包覆卡扣",
    wrap_4_side: "四面全包套筒",
    bolt_on: "螺栓硬连接",
    keyhole: "钥匙孔卡槽",
    span_crossmember: "跨横梁内宽",
    proprietary: "专有接口",
  },
};

const LEVEL_SHORT: Record<CompatibilityLevel, string> = {
  L1_exact_fit: "L1",
  L2_minor_play: "L2",
  L3_adapter_required: "L3",
  L4_incompatible: "L4",
};

const PREFERRED_CATEGORIES_BY_STRUCTURE: Record<StructureType, readonly AttachmentCategory[]> = {
  four_post: [
    "j_cup",
    "safety_straps",
    "spotter_arms",
    "dip_attachment",
    "jammer_arms",
    "landmine",
    "weight_horn",
    "leg_roller",
  ],
  six_post: [
    "weight_horn",
    "safety_straps",
    "j_cup",
    "jammer_arms",
    "dip_attachment",
    "leg_roller",
    "spotter_arms",
    "landmine",
  ],
  half_rack: [
    "spotter_arms",
    "j_cup",
    "dip_attachment",
    "weight_horn",
    "landmine",
    "jammer_arms",
    "leg_roller",
    "safety_straps",
  ],
  wall_mount: [
    "j_cup",
    "spotter_arms",
    "dip_attachment",
    "landmine",
    "leg_roller",
    "weight_horn",
    "jammer_arms",
    "safety_straps",
  ],
  flat_foot: [
    "j_cup",
    "spotter_arms",
    "safety_straps",
    "dip_attachment",
    "weight_horn",
    "landmine",
    "leg_roller",
    "jammer_arms",
  ],
  folding_wall: [
    "j_cup",
    "spotter_arms",
    "dip_attachment",
    "landmine",
    "leg_roller",
    "jammer_arms",
    "weight_horn",
    "safety_straps",
  ],
};

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function fmtDim(mm: number, unitSystem: UnitSystem): string {
  return formatLength(mm, unitSystem, unitSystem === "metric" ? 0 : 1);
}

function fmtHole(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${String(roundTo(mm, 2))} mm`;
  }
  return `${formatHoleDiameter(mm, "imperial")} (${String(roundTo(mm, 2))} mm)`;
}

function fmtTube(frontMm: number, sideMm: number, unitSystem: UnitSystem): string {
  const f = roundTo(frontMm, 1);
  const s = roundTo(sideMm, 1);
  if (unitSystem === "metric") {
    return `${String(f)}×${String(s)} mm`;
  }
  return `${String(f)}×${String(s)} mm`;
}

function fmtPriceRange(variants: readonly RackVariant[], locale: Locale): string | null {
  const priced = variants.filter((v): v is RackVariant & { readonly msrp_cents: number } => v.msrp_cents !== null);
  if (priced.length === 0) return null;
  const currency = priced[0]?.currency ?? "USD";
  const same = priced.filter((v) => v.currency === currency);
  const min = Math.min(...same.map((v) => v.msrp_cents));
  const max = Math.max(...same.map((v) => v.msrp_cents));
  const tag = LOCALE_INTL_TAG[locale];
  const minText = formatPriceCents(min, currency, tag);
  if (min === max) return minText;
  return `${minText}–${formatPriceCents(max, currency, tag)}`;
}

function summarizeVariantEnvelopes(
  variants: readonly RackVariant[],
  unitSystem: UnitSystem,
): {
  readonly summaryList: string;
  readonly minH: number | null;
  readonly maxH: number | null;
  readonly minD: number | null;
  readonly maxD: number | null;
  readonly maxFootprint: number | null;
  readonly colors: readonly string[];
} {
  if (variants.length === 0) {
    return { summaryList: "", minH: null, maxH: null, minD: null, maxD: null, maxFootprint: null, colors: [] };
  }
  const seenSize = new Set<string>();
  const sizeParts: string[] = [];
  const colorSet = new Set<string>();
  let minH = Infinity;
  let maxH = -Infinity;
  let minD = Infinity;
  let maxD = -Infinity;
  let maxFootprint = -Infinity;

  const sorted = [...variants].sort((a, b) => a.height_mm - b.height_mm || a.depth_mm - b.depth_mm);
  for (const v of sorted) {
    if (v.height_mm < minH) minH = v.height_mm;
    if (v.height_mm > maxH) maxH = v.height_mm;
    if (v.depth_mm < minD) minD = v.depth_mm;
    if (v.depth_mm > maxD) maxD = v.depth_mm;
    if (v.footprint_depth_mm !== undefined && v.footprint_depth_mm !== null && v.footprint_depth_mm > maxFootprint) {
      maxFootprint = v.footprint_depth_mm;
    }
    for (const c of v.colors) {
      if (c.trim().length > 0) colorSet.add(c.trim());
    }
    const key = `${String(Math.round(v.height_mm))}x${String(Math.round(v.depth_mm))}`;
    if (!seenSize.has(key) && sizeParts.length < 6) {
      seenSize.add(key);
      const fp =
        v.footprint_depth_mm !== undefined &&
        v.footprint_depth_mm !== null &&
        Math.abs(v.footprint_depth_mm - v.depth_mm) > 5
          ? ` [fp ${fmtDim(v.footprint_depth_mm, unitSystem)}]`
          : "";
      sizeParts.push(`${fmtDim(v.height_mm, unitSystem)}×${fmtDim(v.depth_mm, unitSystem)}${fp}`);
    }
  }

  return {
    summaryList: sizeParts.join(", "),
    minH: Number.isFinite(minH) ? minH : null,
    maxH: Number.isFinite(maxH) ? maxH : null,
    minD: Number.isFinite(minD) ? minD : null,
    maxD: Number.isFinite(maxD) ? maxD : null,
    maxFootprint: Number.isFinite(maxFootprint) ? maxFootprint : null,
    colors: [...colorSet],
  };
}

function classifyRackTierEn(p: ModelPercentiles | undefined): string[] {
  if (!p) return [];
  const notes: string[] = [];
  if (p.max_height_percentile !== null) {
    if (p.max_height_percentile <= 25) notes.push("low-ceiling bay friendly");
    else if (p.max_height_percentile >= 75) notes.push("tall commercial clearance");
  }
  if (p.max_depth_percentile !== null) {
    if (p.max_depth_percentile <= 25) notes.push("compact shallow depth");
    else if (p.max_depth_percentile >= 75) notes.push("deep walk-in interior");
  }
  if (p.weight_capacity_percentile !== null) {
    if (p.weight_capacity_percentile >= 75) notes.push("heavy-load rating");
    else if (p.weight_capacity_percentile <= 25) notes.push("entry load tier");
  }
  if (p.min_price_percentile !== null) {
    if (p.min_price_percentile <= 25) notes.push("budget-oriented pricing");
    else if (p.min_price_percentile >= 75) notes.push("premium tier pricing");
  }
  return notes;
}

/**
 * 为指定深蹲架筛选结构类型相关且跨品牌多样的已兼容配件（用于详情页预览卡与文案解读复用）。
 */
export function selectDiverseCompatibleAttachmentItems(
  items: readonly DiscoveredAttachmentItem[],
  structureType: StructureType,
  slugSeed: string,
  maxItems = 6,
): readonly DiscoveredAttachmentItem[] {
  const compatibleCrossBrand = items.filter(
    (entry) => entry.evaluation.level !== "L4_incompatible" && !entry.sameBrand,
  );
  const pool =
    compatibleCrossBrand.length >= 3
      ? compatibleCrossBrand
      : items.filter((entry) => entry.evaluation.level !== "L4_incompatible");

  const hash = stableHash(slugSeed);
  const preferredOrder = PREFERRED_CATEGORIES_BY_STRUCTURE[structureType];
  const scored = pool.map((entry) => {
    const catRank = preferredOrder.indexOf(entry.attachment.category);
    const levelRank =
      entry.evaluation.level === "L1_exact_fit" ? 0 : entry.evaluation.level === "L2_minor_play" ? 1 : 2;
    const itemHash = stableHash(`${slugSeed}:${entry.attachment.slug}`) % 997;
    // Allow sibling models sharing the same series to surface varied cross-brand compatible options
    return {
      entry,
      score: levelRank * 400 + (catRank === -1 ? 99 : catRank) * 20 + itemHash,
    };
  });
  scored.sort((a, b) => a.score - b.score);

  const pickedBrands = new Set<string>();
  const pickedCats = new Set<AttachmentCategory>();
  const picked: DiscoveredAttachmentItem[] = [];
  const startOffset = scored.length > maxItems * 2 ? hash % Math.min(8, scored.length - maxItems) : 0;

  for (let pass = 0; pass < 2 && picked.length < maxItems; pass += 1) {
    for (let i = startOffset; i < scored.length && picked.length < maxItems; i += 1) {
      const candidate = scored[i]?.entry;
      if (!candidate || picked.includes(candidate)) continue;
      const newBrand = !pickedBrands.has(candidate.attachment.brand_slug);
      const newCat = !pickedCats.has(candidate.attachment.category);
      if (pass === 0 && !(newBrand && newCat)) continue;
      picked.push(candidate);
      pickedBrands.add(candidate.attachment.brand_slug);
      pickedCats.add(candidate.attachment.category);
    }
  }

  for (let i = 0; i < scored.length && picked.length < maxItems; i += 1) {
    const candidate = scored[i]?.entry;
    if (candidate && !picked.includes(candidate)) {
      picked.push(candidate);
    }
  }

  return picked;
}

function pickDiverseCompatibleAttachments(
  items: readonly DiscoveredAttachmentItem[],
  brandMap: ReadonlyMap<string, Brand>,
  structureType: StructureType,
  slugSeed: string,
  maxItems = 6,
): {
  readonly pickedLabels: readonly string[];
  readonly uniqueBrandCount: number;
  readonly categoryCounts: ReadonlyArray<readonly [AttachmentCategory, number]>;
  readonly shimValues: readonly number[];
  readonly counts: Record<CompatibilityLevel, number>;
} {
  const counts: Record<CompatibilityLevel, number> = {
    L1_exact_fit: 0,
    L2_minor_play: 0,
    L3_adapter_required: 0,
    L4_incompatible: 0,
  };
  const brandSet = new Set<string>();
  const catMap = new Map<AttachmentCategory, number>();
  const shimSet = new Set<number>();

  for (const item of items) {
    counts[item.evaluation.level] += 1;
    if (item.evaluation.level !== "L4_incompatible") {
      brandSet.add(item.attachment.brand_slug);
      catMap.set(item.attachment.category, (catMap.get(item.attachment.category) ?? 0) + 1);
      if (item.evaluation.recommendedShimMm !== null) {
        shimSet.add(item.evaluation.recommendedShimMm);
      }
    }
  }

  const picked = selectDiverseCompatibleAttachmentItems(items, structureType, slugSeed, maxItems);

  const pickedLabels = picked.map((entry) => {
    const bName = brandMap.get(entry.attachment.brand_slug)?.name ?? entry.attachment.brand_slug;
    const fullName = formatBrandProductName(bName, entry.attachment.name);
    const levelTag = LEVEL_SHORT[entry.evaluation.level];
    const shimPart =
      entry.evaluation.recommendedShimMm !== null ? ` +${String(entry.evaluation.recommendedShimMm)}mm` : "";
    return `${fullName} (${levelTag}${shimPart})`;
  });

  const categoryCounts = [...catMap.entries()].sort((a, b) => b[1] - a[1]);
  const shimValues = [...shimSet].sort((a, b) => a - b).slice(0, 3);

  return {
    pickedLabels,
    uniqueBrandCount: brandSet.size,
    categoryCounts,
    shimValues,
    counts,
  };
}

function getSeriesDisplayName(series: RackSeries, brandMap?: ReadonlyMap<string, Brand>): string {
  const bName = brandMap?.get(series.brand_slug)?.name ?? series.brand_slug;
  return formatBrandProductName(bName, series.name);
}

function buildRackGeometryBlock(input: BuildRackInsightsInput): DetailInsightBlock {
  const { locale, brand, series, model, variants, unitSystem } = input;
  const fullName = formatBrandProductName(brand.name, model.name);
  const env = summarizeVariantEnvelopes(variants, unitSystem);
  const tube = fmtTube(series.tube_front_mm, series.tube_side_mm, unitSystem);
  const hole = fmtHole(series.hole_diameter_mm, unitSystem);
  const clearance = `+${series.hole_clearance_mm.toFixed(2)} mm`;
  const spacing = fmtDim(series.hole_spacing_main_mm, unitSystem);
  const bench = series.hole_spacing_bench_mm !== null ? fmtDim(series.hole_spacing_bench_mm, unitSystem) : null;
  const struct = STRUCTURE_LABELS[locale][model.structure_type];
  const priceRange = fmtPriceRange(variants, locale);
  const insideW = model.inside_width_mm !== null ? fmtDim(model.inside_width_mm, unitSystem) : null;
  const outsideW = model.outside_width_mm !== null ? fmtDim(model.outside_width_mm, unitSystem) : null;
  const cap = model.weight_capacity_kg !== null ? formatWeight(model.weight_capacity_kg, unitSystem) : null;
  const steel =
    series.steel_gauge !== undefined && series.steel_gauge.length > 0
      ? series.wall_thickness_mm !== undefined &&
        !series.steel_gauge.includes(String(roundTo(series.wall_thickness_mm, 1)))
        ? `${series.steel_gauge} (${String(series.wall_thickness_mm)} mm)`
        : series.steel_gauge
      : series.wall_thickness_mm !== undefined
        ? `${String(series.wall_thickness_mm)} mm`
        : null;
  const colorSample = env.colors.slice(0, 4).join(", ");
  const hasKeyhole = series.has_keyhole_slots && series.keyhole_pin_mm !== null;
  const keyholeText = hasKeyhole && series.keyhole_pin_mm !== null ? fmtHole(series.keyhole_pin_mm, unitSystem) : null;
  const vIdx = stableHash(model.slug) % 4;

  switch (locale) {
    case "en": {
      const parts: string[] = [];
      if (vIdx === 0) {
        parts.push(
          `Built as a ${struct}, ${fullName} pairs ${tube} uprights${steel ? ` (${steel} steel)` : ""} with ${hole} perforations (${clearance} hole clearance) across ${String(series.hole_faces)} faces at ${spacing} pitch${bench ? `, tightening to ${bench} through the bench zone` : ""}.`,
        );
      } else if (vIdx === 1) {
        parts.push(
          `${model.name} uses the ${series.name} tube standard: ${tube} steel columns${steel ? ` rated at ${steel}` : ""}, drilled ${series.hole_faces}-way with ${hole} holes (${clearance} tolerance) every ${spacing}${bench ? ` and ${bench} Westside spacing` : ""}.`,
        );
      } else if (vIdx === 2) {
        parts.push(
          `Structural base on the ${fullName}: ${String(series.hole_faces)}-sided ${hole} holes (${clearance} clearance) on ${tube} tubing${steel ? ` (${steel})` : ""}, spaced ${spacing} center-to-center${bench ? ` with ${bench} bench increments` : ""}.`,
        );
      } else {
        parts.push(
          `Core frame spec for ${model.name} (${series.name}): ${tube} steel posts${steel ? `, ${steel},` : ""} perforated on ${String(series.hole_faces)} sides with ${hole} holes (${clearance} tolerance) at ${spacing} centers${bench ? ` (${bench} bench section)` : ""}.`,
        );
      }
      if (keyholeText !== null) {
        parts.push(`Side faces add ${keyholeText} keyhole slots for strap-pin hardware.`);
      }
      if (insideW !== null || outsideW !== null) {
        const widths = [insideW ? `${insideW} inside` : null, outsideW ? `${outsideW} outside` : null]
          .filter(Boolean)
          .join(" / ");
        parts.push(vIdx % 2 === 0 ? `Width geometry measures ${widths}.` : `Span widths: ${widths}.`);
      }
      if (env.summaryList.length > 0) {
        const finishClause =
          env.colors.length > 0
            ? ` across ${String(env.colors.length)} finish${env.colors.length > 1 ? "es" : ""}${colorSample ? ` (${colorSample})` : ""}`
            : "";
        parts.push(
          vIdx % 2 === 0
            ? `Tracked size builds (${String(variants.length)} SKU${variants.length > 1 ? "s" : ""}): ${env.summaryList}${priceRange ? `, MSRP ${priceRange}` : ", MSRP unlisted"}${finishClause}.`
            : `Available ${model.name} configurations (${String(variants.length)}): ${env.summaryList}${priceRange ? ` — priced ${priceRange}` : " — price unlisted"}${finishClause}.`,
        );
      }
      const installNotes: string[] = [];
      if (cap) installNotes.push(`rated capacity ${cap}`);
      installNotes.push(model.anchor_required ? "requires floor bolting" : "freestanding without floor bolts");
      if (model.has_bottom_gusset)
        installNotes.push(`bottom gusset blocks ${String(model.gusset_blocked_holes)} lowest holes`);
      if (model.is_proprietary_frame) installNotes.push("uses a proprietary cross-member/frame architecture");
      if (model.release_year !== undefined && model.release_year !== null)
        installNotes.push(`release year ${String(model.release_year)}`);
      parts.push(
        vIdx % 2 === 0
          ? `Frame constraints: ${installNotes.join("; ")}.`
          : `Load & mounting notes: ${installNotes.join(", ")}.`,
      );

      return {
        id: "geometry",
        heading: vIdx % 2 === 0 ? `${model.name} geometry & sizes` : `${model.name} upright & footprint`,
        body: parts.join(" "),
      };
    }
    case "de": {
      const parts: string[] = [];
      if (vIdx === 0) {
        parts.push(
          `Als ${struct} kombiniert das ${fullName} ${tube}-Pfosten${steel ? ` (${steel})` : ""} mit ${hole}-Bohrungen (${clearance} Spiel) an ${String(series.hole_faces)} Seiten im Raster ${spacing}${bench ? `, im Bankdrückbereich verengt auf ${bench}` : ""}.`,
        );
      } else if (vIdx === 1) {
        parts.push(
          `Die Serie ${series.name} beim ${model.name} setzt auf ${String(series.hole_faces)}-seitige ${hole}-Löcher (${clearance} Toleranz) in ${tube}-Stahlprofilen${steel ? ` (${steel})` : ""} mit ${spacing} Hauptabstand${bench ? ` und ${bench} Bankzone` : ""}.`,
        );
      } else if (vIdx === 2) {
        parts.push(
          `Konstruktionsbasis des ${model.name} (${series.name}): ${tube}-Vierkantrohr${steel ? `, ${steel}` : ""}, gelocht auf ${String(series.hole_faces)} Seiten mit ${hole} im ${spacing}-Schritt${bench ? ` (Bankzone ${bench})` : ""}.`,
        );
      } else {
        parts.push(
          `${fullName} nutzt als ${struct} das Raster ${spacing}${bench ? ` / ${bench}` : ""} mit ${hole}-Lochung (${clearance} Spiel) an ${tube}-Pfosten${steel ? ` (${steel})` : ""}.`,
        );
      }
      if (keyholeText !== null) parts.push(`Zusätzliche Schlüsselloch-Schlitze (${keyholeText}) sitzen seitlich.`);
      if (insideW !== null || outsideW !== null) {
        parts.push(
          `${vIdx % 2 === 0 ? "Breitenmaße" : "Lichte Weite"}: ${[insideW ? `${insideW} innen` : null, outsideW ? `${outsideW} außen` : null].filter(Boolean).join(" / ")}.`,
        );
      }
      if (env.summaryList.length > 0) {
        parts.push(
          `${vIdx % 2 === 0 ? "Gelistete Größen" : "Verfügbare Formate"} (${String(variants.length)} Varianten): ${env.summaryList}${priceRange ? `, UVP ${priceRange}` : ""}${colorSample ? `, Farben ${colorSample}` : ""}.`,
        );
      }
      const notes: string[] = [];
      if (cap) notes.push(`Belastbarkeit ${cap}`);
      notes.push(model.anchor_required ? "Bodenverankerung erforderlich" : "freistehend nutzbar");
      if (model.has_bottom_gusset) notes.push(`Knotenblech sperrt ${String(model.gusset_blocked_holes)} untere Löcher`);
      if (model.is_proprietary_frame) notes.push("proprietärer Rahmenaufbau");
      parts.push(`${vIdx % 2 === 0 ? "Rahmendaten" : "Montagehinweis"}: ${notes.join(", ")}.`);
      return {
        id: "geometry",
        heading: vIdx % 2 === 0 ? `${model.name}: Profil & Baugrößen` : `${model.name} Rahmenmaße`,
        body: parts.join(" "),
      };
    }
    case "fr": {
      const parts: string[] = [];
      if (vIdx === 0) {
        parts.push(
          `Conçu en ${struct}, le ${fullName} associe des montants ${tube}${steel ? ` (${steel})` : ""} à un perçage ${String(series.hole_faces)} faces de ${hole} (jeu ${clearance}) au pas de ${spacing}${bench ? `, resserré à ${bench} en zone développé couché` : ""}.`,
        );
      } else if (vIdx === 1) {
        parts.push(
          `Sur le ${model.name} (${series.name}), les colonnes ${tube}${steel ? ` (${steel})` : ""} reçoivent des trous de ${hole} (${clearance}) sur ${String(series.hole_faces)} côtés espacés de ${spacing}${bench ? ` et ${bench} au banc` : ""}.`,
        );
      } else {
        parts.push(
          `Architecture du ${fullName} : ${struct} à tubes ${tube}${steel ? ` en ${steel}` : ""}, perçage ${String(series.hole_faces)} faces ${hole} (${clearance}), pas principal ${spacing}${bench ? ` / ${bench} zone couché` : ""}.`,
        );
      }
      if (keyholeText !== null) parts.push(`Des fentes serrure latérales (${keyholeText}) complètent le profil.`);
      if (insideW !== null || outsideW !== null) {
        parts.push(
          `${vIdx % 2 === 0 ? "Largeurs" : "Gabarit latéral"} : ${[insideW ? `${insideW} interne` : null, outsideW ? `${outsideW} externe` : null].filter(Boolean).join(" / ")}.`,
        );
      }
      if (env.summaryList.length > 0) {
        parts.push(
          `${vIdx % 2 === 0 ? "Formats répertoriés" : "Versions disponibles"} (${String(variants.length)} déclinaisons) : ${env.summaryList}${priceRange ? `, tarif ${priceRange}` : ""}${colorSample ? `, finitions : ${colorSample}` : ""}.`,
        );
      }
      const notes: string[] = [];
      if (cap) notes.push(`charge ${cap}`);
      notes.push(model.anchor_required ? "ancrage au sol requis" : "autoportant");
      if (model.has_bottom_gusset) notes.push(`gousset bloquant ${String(model.gusset_blocked_holes)} trous bas`);
      if (model.is_proprietary_frame) notes.push("châssis propriétaire");
      parts.push(`${vIdx % 2 === 0 ? "Contraintes" : "Installation"} : ${notes.join(" ; ")}.`);
      return {
        id: "geometry",
        heading: vIdx % 2 === 0 ? `${model.name} : profil et formats` : `Châssis ${model.name}`,
        body: parts.join(" "),
      };
    }
    case "es": {
      const parts: string[] = [];
      if (vIdx === 0) {
        parts.push(
          `Como ${struct}, el ${fullName} monta postes ${tube}${steel ? ` (${steel})` : ""} con perforaciones de ${hole} (holgura ${clearance}) en ${String(series.hole_faces)} caras cada ${spacing}${bench ? `, reduciendo a ${bench} en zona de banca` : ""}.`,
        );
      } else if (vIdx === 1) {
        parts.push(
          `El ${model.name} (${series.name}) emplea perfiles ${tube}${steel ? ` (${steel})` : ""} perforados en ${String(series.hole_faces)} lados con paso ${spacing}${bench ? ` y ${bench} en banca` : ""} y orificios de ${hole} (${clearance}).`,
        );
      } else {
        parts.push(
          `Base estructural del ${fullName}: ${struct} de tubo ${tube}${steel ? ` (${steel})` : ""}, agujero ${hole} (${clearance}) a ${spacing}${bench ? ` / ${bench}` : ""} en ${String(series.hole_faces)} caras.`,
        );
      }
      if (keyholeText !== null) parts.push(`Incluye ranuras tipo llave laterales de ${keyholeText}.`);
      if (insideW !== null || outsideW !== null) {
        parts.push(
          `${vIdx % 2 === 0 ? "Anchos" : "Cotación transversal"}: ${[insideW ? `${insideW} interior` : null, outsideW ? `${outsideW} exterior` : null].filter(Boolean).join(" / ")}.`,
        );
      }
      if (env.summaryList.length > 0) {
        parts.push(
          `${vIdx % 2 === 0 ? "Tamaños" : "Configuraciones"} (${String(variants.length)} variantes): ${env.summaryList}${priceRange ? `, PVP ${priceRange}` : ""}${colorSample ? `, acabados: ${colorSample}` : ""}.`,
        );
      }
      const notes: string[] = [];
      if (cap) notes.push(`carga ${cap}`);
      notes.push(model.anchor_required ? "requiere anclaje al suelo" : "autoportante");
      if (model.has_bottom_gusset)
        notes.push(`cartela bloquea ${String(model.gusset_blocked_holes)} orificios inferiores`);
      if (model.is_proprietary_frame) notes.push("bastidor propietario");
      parts.push(`${vIdx % 2 === 0 ? "Instalación" : "Requisitos"}: ${notes.join(", ")}.`);
      return {
        id: "geometry",
        heading: vIdx % 2 === 0 ? `${model.name}: perfil y medidas` : `Estructura ${model.name}`,
        body: parts.join(" "),
      };
    }
    case "ja": {
      const parts: string[] = [];
      if (vIdx === 0) {
        parts.push(
          `${fullName} は ${tube} 支柱${steel ? `（${steel}）` : ""}の ${struct}。${String(series.hole_faces)} 面に ${hole} 穴（余裕 ${clearance}）を ${spacing} 間隔で加工し${bench ? `、ベンチ域は ${bench} の細ピッチです。` : "ています。"}`,
        );
      } else if (vIdx === 1) {
        parts.push(
          `${series.name} 準拠の ${model.name}：${hole} 穴（${clearance}）・${String(series.hole_faces)} 面開口の ${tube} 鋼材${steel ? ` ${steel}` : ""}を使い、${spacing} 基準${bench ? `（ベンチ部 ${bench}）` : ""}で展開します。`,
        );
      } else if (vIdx === 2) {
        parts.push(
          `フレーム寸法データ（${model.name}）：${struct}／角パイプ ${tube}${steel ? ` ${steel}` : ""}／穴径 ${hole}／${String(series.hole_faces)} 面／ピッチ ${spacing}${bench ? `・${bench}` : ""}。`,
        );
      } else {
        parts.push(
          `${fullName} の骨組は ${tube}${steel ? `（${steel}）` : ""}。${spacing} 刻み${bench ? `（一部 ${bench}）` : ""}の ${hole} 孔を ${String(series.hole_faces)} 面に備える ${struct} です。`,
        );
      }
      if (keyholeText !== null) parts.push(`側面に ${keyholeText} キーホール付き。`);
      if (insideW !== null || outsideW !== null) {
        parts.push(
          [insideW ? `内幅 ${insideW}` : null, outsideW ? `外幅 ${outsideW}` : null].filter(Boolean).join("・") + "。",
        );
      }
      if (env.summaryList.length > 0) {
        parts.push(
          `全 ${String(variants.length)} 構成：${env.summaryList}${priceRange ? `（${priceRange}）` : ""}${colorSample ? `・色 ${colorSample}` : ""}。`,
        );
      }
      const notes: string[] = [];
      if (cap) notes.push(`耐荷重 ${cap}`);
      notes.push(model.anchor_required ? "床アンカー要" : "自立運用可");
      if (model.has_bottom_gusset) notes.push(`下部補強板で下 ${String(model.gusset_blocked_holes)} 穴不可`);
      if (model.is_proprietary_frame) notes.push("独自構造");
      parts.push(notes.join("／") + "。");
      return {
        id: "geometry",
        heading: vIdx % 2 === 0 ? `${model.name} 断面と展開寸法` : `${model.name} フレーム仕様`,
        body: parts.join(""),
      };
    }
    case "zh": {
      const parts: string[] = [];
      if (vIdx === 0) {
        parts.push(
          `${fullName} 属于${struct}，立柱截面 ${tube}${steel ? `（${steel}）` : ""}，${String(series.hole_faces)} 面开孔，孔径 ${hole}（余量 ${clearance}），主孔距 ${spacing}${bench ? `，卧推区加密至 ${bench}` : ""}。`,
        );
      } else if (vIdx === 1) {
        parts.push(
          `${model.name} 基于 ${series.name} 管材打造：${tube} 方管${steel ? ` ${steel}` : ""}、${hole} 孔（公差 ${clearance}）、${String(series.hole_faces)} 面孔位、${spacing} 步距${bench ? `（含 ${bench} 卧推细孔）` : ""}。`,
        );
      } else if (vIdx === 2) {
        parts.push(
          `机身核心尺寸：${model.name} 为${struct}，${String(series.hole_faces)} 面打孔 ${hole}，方管规格 ${tube}${steel ? `/${steel}` : ""}，孔中心距 ${spacing}${bench ? ` 与 ${bench}` : ""}。`,
        );
      } else {
        parts.push(
          `结构概述——${fullName} 采用 ${tube} 钢柱${steel ? `（${steel}）` : ""}，配 ${hole} 孔径与 ${spacing} 主距${bench ? `（胸推段 ${bench}）` : ""}，${String(series.hole_faces)} 向开孔。`,
        );
      }
      if (keyholeText !== null) parts.push(`侧壁另开 ${keyholeText} 钥匙孔。`);
      if (insideW !== null || outsideW !== null) {
        parts.push(
          [insideW ? `净内宽 ${insideW}` : null, outsideW ? `总外宽 ${outsideW}` : null].filter(Boolean).join("，") +
            "。",
        );
      }
      if (env.summaryList.length > 0) {
        parts.push(
          `实录 ${String(variants.length)} 个高深配置：${env.summaryList}${priceRange ? `，价位 ${priceRange}` : "，暂无公开标价"}${colorSample ? `，可选 ${colorSample}` : ""}。`,
        );
      }
      const notes: string[] = [];
      if (cap) notes.push(`额定承重 ${cap}`);
      notes.push(model.anchor_required ? "必须打膨胀螺栓或墙固定" : "平放自立免打孔");
      if (model.has_bottom_gusset) notes.push(`底加强筋遮挡 ${String(model.gusset_blocked_holes)} 孔`);
      if (model.is_proprietary_frame) notes.push("专有非标框架");
      if (model.release_year !== undefined && model.release_year !== null)
        notes.push(`${String(model.release_year)} 款`);
      parts.push(notes.join("，") + "。");
      return {
        id: "geometry",
        heading: vIdx % 2 === 0 ? `${model.name} 管材与孔距` : `${model.name} 规格尺寸盘点`,
        body: parts.join(""),
      };
    }
  }
}

function buildRackCompatBlock(input: BuildRackInsightsInput): DetailInsightBlock {
  const { locale, series, model, discoveredAttachments, brandMap } = input;
  const pick = pickDiverseCompatibleAttachments(discoveredAttachments, brandMap, model.structure_type, model.slug, 6);
  const compatTotal = pick.counts.L1_exact_fit + pick.counts.L2_minor_play + pick.counts.L3_adapter_required;
  const topCats = pick.categoryCounts
    .slice(0, 4)
    .map(([cat, count]) => `${CATEGORY_LABELS[locale][cat]} (${String(count)})`)
    .join(", ");
  const shimStr = pick.shimValues.map((v) => `${String(v)} mm`).join(" / ");
  const examples = pick.pickedLabels.join(", ");
  const tubeMm = `${String(roundTo(series.tube_front_mm, 1))}×${String(roundTo(series.tube_side_mm, 1))} mm`;
  const holeMm = `${String(roundTo(series.hole_diameter_mm, 2))} mm`;

  const isTrue3x3 = Math.abs(series.tube_front_mm - 76.2) <= 0.2 && Math.abs(series.tube_side_mm - 76.2) <= 0.2;
  const isMetric75 = Math.abs(series.tube_front_mm - 75) <= 0.2 && Math.abs(series.tube_side_mm - 75) <= 0.2;

  const vIdx = stableHash(model.slug) % 4;
  switch (locale) {
    case "en": {
      const lines: string[] = [];
      if (vIdx === 0) {
        lines.push(
          `Across ${String(discoveredAttachments.length)} tracked attachments, ${model.name} accepts ${String(compatTotal)} models from ${String(pick.uniqueBrandCount)} brands: ${String(pick.counts.L1_exact_fit)} L1 exact fit, ${String(pick.counts.L2_minor_play)} L2 with slight play, ${String(pick.counts.L3_adapter_required)} L3 via adapter, and ${String(pick.counts.L4_incompatible)} L4 incompatible.`,
        );
        if (topCats.length > 0) lines.push(`Largest compatible groups: ${topCats}.`);
        if (examples.length > 0)
          lines.push(
            `Notable verified matches for this ${STRUCTURE_LABELS.en[model.structure_type]} include ${examples}.`,
          );
      } else if (vIdx === 1) {
        lines.push(
          `${String(pick.uniqueBrandCount)} brands contribute ${String(compatTotal)} usable accessories for ${model.name} out of ${String(discoveredAttachments.length)} evaluated (${String(pick.counts.L1_exact_fit)} direct L1, ${String(pick.counts.L2_minor_play)} shimmed L2, ${String(pick.counts.L3_adapter_required)} adapted L3; ${String(pick.counts.L4_incompatible)} excluded).`,
        );
        if (examples.length > 0)
          lines.push(`Cross-brand picks suited to a ${STRUCTURE_LABELS.en[model.structure_type]}: ${examples}.`);
        if (topCats.length > 0) lines.push(`Category counts: ${topCats}.`);
      } else if (vIdx === 2) {
        lines.push(
          `Interchange matrix on ${tubeMm} (${holeMm}) yields ${String(pick.counts.L1_exact_fit)} L1, ${String(pick.counts.L2_minor_play)} L2, and ${String(pick.counts.L3_adapter_required)} L3 options (${String(compatTotal)} total across ${String(pick.uniqueBrandCount)} brands; ${String(pick.counts.L4_incompatible)} fail fit checks).`,
        );
        if (topCats.length > 0) lines.push(`Deepest attachment pools cover ${topCats}.`);
        if (examples.length > 0) lines.push(`Sample tested fits: ${examples}.`);
      } else {
        lines.push(
          `Total verified attachment ecosystem for ${model.name}: ${String(compatTotal)}/${String(discoveredAttachments.length)} items from ${String(pick.uniqueBrandCount)} makers — broken down as ${String(pick.counts.L1_exact_fit)} exact (L1), ${String(pick.counts.L2_minor_play)} minor play (L2), ${String(pick.counts.L3_adapter_required)} adapter (L3), and ${String(pick.counts.L4_incompatible)} incompatible (L4).`,
        );
        if (examples.length > 0) lines.push(`Standout compatible gear: ${examples}.`);
        if (topCats.length > 0) lines.push(`Top hardware categories: ${topCats}.`);
      }
      if (pick.shimValues.length > 0) {
        lines.push(
          vIdx % 2 === 0
            ? `Where L2 play occurs, add ${shimStr} UHMW shims per side to stabilize bracket yaw.`
            : `Shimming L2 wraps with ${shimStr} UHMW per side removes lateral slop.`,
        );
      }
      if (isTrue3x3) {
        lines.push(
          `True 76.2 mm posts reject narrower 75 mm metric wrap brackets, while loose-fitting 76.2 mm accessories require shimming on 75 mm racks.`,
        );
      } else if (isMetric75) {
        lines.push(
          `Metric 75 mm columns clear 76.2 mm imperial wrap brackets with roughly +1.2 mm side gap (+0.45 mm UHMW per side), whereas 75 mm-only brackets stay tighter.`,
        );
      }
      if (model.is_proprietary_frame) {
        lines.push(
          `Because ${model.name} uses a proprietary frame layout, confirm clearance for cross-members and cable trolleys before ordering third-party wrap hardware.`,
        );
      }
      return {
        id: "compat",
        heading: vIdx % 2 === 0 ? `Cross-brand fit on ${tubeMm} (${holeMm})` : `${model.name} attachment interchange`,
        body: lines.join(" "),
      };
    }
    case "de": {
      const lines: string[] = [];
      if (vIdx % 2 === 0) {
        lines.push(
          `Von ${String(discoveredAttachments.length)} geprüften Zubehörteilen passen ${String(compatTotal)} von ${String(pick.uniqueBrandCount)} Marken auf das ${model.name}: ${String(pick.counts.L1_exact_fit)}× L1 exakt, ${String(pick.counts.L2_minor_play)}× L2 mit leichtem Spiel, ${String(pick.counts.L3_adapter_required)}× L3 mit Adapter (${String(pick.counts.L4_incompatible)}× L4 inkompatibel).`,
        );
        if (topCats.length > 0) lines.push(`Stärkste Kategorien: ${topCats}.`);
        if (examples.length > 0) lines.push(`Konkrete Treffer: ${examples}.`);
      } else {
        lines.push(
          `${String(pick.uniqueBrandCount)} Marken liefern für das ${model.name} insgesamt ${String(compatTotal)} nutzbare Optionen (L1: ${String(pick.counts.L1_exact_fit)}, L2: ${String(pick.counts.L2_minor_play)}, L3: ${String(pick.counts.L3_adapter_required)} / ${String(discoveredAttachments.length)} getestet).`,
        );
        if (examples.length > 0) lines.push(`Auswahl geprüfter Teile: ${examples}.`);
        if (topCats.length > 0) lines.push(`Schwerpunkte: ${topCats}.`);
      }
      if (pick.shimValues.length > 0) lines.push(`UHMW-Ausgleich bei L2: ${shimStr} je Seite.`);
      if (isMetric75) lines.push(`Auf 75-mm-Pfosten sitzen 76,2-mm-Zoll-Klammern mit ca. +1,2 mm Spalt.`);
      return {
        id: "compat",
        heading: vIdx % 2 === 0 ? `Kompatibilität an ${tubeMm}-Pfosten` : `${model.name}: Zubehör-Tausch`,
        body: lines.join(" "),
      };
    }
    case "fr": {
      const lines: string[] = [];
      if (vIdx % 2 === 0) {
        lines.push(
          `Sur ${String(discoveredAttachments.length)} accessoires suivis, ${String(compatTotal)} modèles issus de ${String(pick.uniqueBrandCount)} marques se montent sur le ${model.name} : ${String(pick.counts.L1_exact_fit)} L1 exacts, ${String(pick.counts.L2_minor_play)} L2 avec jeu, ${String(pick.counts.L3_adapter_required)} L3 adaptateur (${String(pick.counts.L4_incompatible)} exclus).`,
        );
        if (topCats.length > 0) lines.push(`Catégories principales : ${topCats}.`);
        if (examples.length > 0) lines.push(`Références vérifiées : ${examples}.`);
      } else {
        lines.push(
          `${model.name} ouvre l'accès à ${String(compatTotal)} accessoires (${String(pick.uniqueBrandCount)} fabricants) : L1=${String(pick.counts.L1_exact_fit)}, L2=${String(pick.counts.L2_minor_play)}, L3=${String(pick.counts.L3_adapter_required)}.`,
        );
        if (examples.length > 0) lines.push(`Exemples compatibles : ${examples}.`);
        if (topCats.length > 0) lines.push(`Familles dominantes : ${topCats}.`);
      }
      if (pick.shimValues.length > 0) lines.push(`Cales UHMW conseillées en L2 : ${shimStr} / face.`);
      return {
        id: "compat",
        heading: vIdx % 2 === 0 ? `Compatibilité ${tubeMm} (${holeMm})` : `Écosystème ${model.name}`,
        body: lines.join(" "),
      };
    }
    case "es": {
      const lines: string[] = [];
      if (vIdx % 2 === 0) {
        lines.push(
          `De ${String(discoveredAttachments.length)} accesorios evaluados, ${String(compatTotal)} de ${String(pick.uniqueBrandCount)} marcas encajan en el ${model.name}: ${String(pick.counts.L1_exact_fit)} L1 exactos, ${String(pick.counts.L2_minor_play)} L2 con holgura, ${String(pick.counts.L3_adapter_required)} L3 con adaptador (${String(pick.counts.L4_incompatible)} incompatibles).`,
        );
        if (topCats.length > 0) lines.push(`Grupos principales: ${topCats}.`);
        if (examples.length > 0) lines.push(`Modelos verificados: ${examples}.`);
      } else {
        lines.push(
          `${String(pick.uniqueBrandCount)} fabricantes suman ${String(compatTotal)} piezas compatibles para ${model.name} (L1 ${String(pick.counts.L1_exact_fit)}, L2 ${String(pick.counts.L2_minor_play)}, L3 ${String(pick.counts.L3_adapter_required)}).`,
        );
        if (examples.length > 0) lines.push(`Muestras válidas: ${examples}.`);
        if (topCats.length > 0) lines.push(`Categorías líderes: ${topCats}.`);
      }
      if (pick.shimValues.length > 0) lines.push(`Calzos UHMW en L2: ${shimStr} por lado.`);
      return {
        id: "compat",
        heading: vIdx % 2 === 0 ? `Compatibilidad en ${tubeMm} (${holeMm})` : `Intercambio en ${model.name}`,
        body: lines.join(" "),
      };
    }
    case "ja": {
      const lines: string[] = [];
      if (vIdx === 0) {
        lines.push(
          `収録 ${String(discoveredAttachments.length)} 点のうち ${model.name} 対応は ${String(pick.uniqueBrandCount)} 社・計 ${String(compatTotal)} 点（L1=${String(pick.counts.L1_exact_fit)} / L2=${String(pick.counts.L2_minor_play)} / L3=${String(pick.counts.L3_adapter_required)} / 非適合 ${String(pick.counts.L4_incompatible)}）。`,
        );
        if (topCats.length > 0) lines.push(`カテゴリ内訳：${topCats}。`);
        if (examples.length > 0) lines.push(`適合候補：${examples}。`);
      } else if (vIdx === 1) {
        lines.push(
          `${tubeMm}・${holeMm} 穴の互換判定：${String(pick.counts.L1_exact_fit)} 件が直付 L1、${String(pick.counts.L2_minor_play)} 件がシム L2、${String(pick.counts.L3_adapter_required)} 件が変換 L3（計 ${String(pick.uniqueBrandCount)} ブランド ${String(compatTotal)} 件）。`,
        );
        if (examples.length > 0) lines.push(`代表例：${examples}。`);
        if (topCats.length > 0) lines.push(`多い種別：${topCats}。`);
      } else {
        lines.push(
          `${model.name} で使える他社・自社パーツは ${String(compatTotal)}/${String(discoveredAttachments.length)} 件。L1 直装 ${String(pick.counts.L1_exact_fit)}、L2 微差 ${String(pick.counts.L2_minor_play)}、L3 アダプター ${String(pick.counts.L3_adapter_required)} です。`,
        );
        if (examples.length > 0) lines.push(`ピックアップ：${examples}。`);
      }
      if (pick.shimValues.length > 0) lines.push(`L2 は片側 ${shimStr} シムで調整可。`);
      return {
        id: "compat",
        heading: vIdx % 2 === 0 ? `${model.name} 他社パーツ適合` : `${tubeMm} 穴径 ${holeMm} 互換結果`,
        body: lines.join(""),
      };
    }
    case "zh": {
      const lines: string[] = [];
      if (vIdx === 0) {
        lines.push(
          `全库 ${String(discoveredAttachments.length)} 款配件中，${model.name} 可用 ${String(pick.uniqueBrandCount)} 个品牌的 ${String(compatTotal)} 款：L1 直装 ${String(pick.counts.L1_exact_fit)}、L2 垫片 ${String(pick.counts.L2_minor_play)}、L3 变径 ${String(pick.counts.L3_adapter_required)}、不兼容 ${String(pick.counts.L4_incompatible)}。`,
        );
        if (topCats.length > 0) lines.push(`高频品类：${topCats}。`);
        if (examples.length > 0) lines.push(`实测示例：${examples}。`);
      } else if (vIdx === 1) {
        lines.push(
          `${tubeMm}（${holeMm}）生态覆盖 ${String(pick.uniqueBrandCount)} 品牌共 ${String(compatTotal)} 款配件，其中 ${String(pick.counts.L1_exact_fit)} 款直接卡入，${String(pick.counts.L2_minor_play)} 款需 UHMW 垫片，${String(pick.counts.L3_adapter_required)} 款需套筒。`,
        );
        if (examples.length > 0) lines.push(`推荐优先查看：${examples}。`);
      } else {
        lines.push(
          `配件互换统计（${model.name}）：L1=${String(pick.counts.L1_exact_fit)}、L2=${String(pick.counts.L2_minor_play)}、L3=${String(pick.counts.L3_adapter_required)}、L4=${String(pick.counts.L4_incompatible)}，横跨 ${String(pick.uniqueBrandCount)} 个品牌。`,
        );
        if (topCats.length > 0) lines.push(`分布：${topCats}。`);
        if (examples.length > 0) lines.push(`抽样直通：${examples}。`);
      }
      if (pick.shimValues.length > 0) lines.push(`L2 单侧垫片参考：${shimStr}。`);
      if (isTrue3x3) lines.push(`76.2 mm 立柱无法套入 75 mm U型卡扣。`);
      else if (isMetric75) lines.push(`75 mm 立柱套 76.2 mm 配件会留 +1.2 mm 间隙。`);
      return {
        id: "compat",
        heading: vIdx % 2 === 0 ? `${model.name} 配件兼容汇总` : `${tubeMm} 跨品牌适配`,
        body: lines.join(""),
      };
    }
  }
}

function buildRackPositioningBlock(input: BuildRackInsightsInput): DetailInsightBlock | null {
  const {
    locale,
    brand,
    model,
    variants,
    percentiles,
    peerBrandModels,
    peerModelMetrics,
    generationDiffs,
    unitSystem,
  } = input;
  const peers = peerBrandModels.filter((m) => m.slug !== model.slug).slice(0, 4);
  const hasPct = percentiles !== undefined;
  const hasDiff = generationDiffs.length > 0;
  if (!hasPct && peers.length === 0 && !hasDiff) return null;

  const myMaxDepth = variants.length > 0 ? Math.max(...variants.map((v) => v.depth_mm)) : null;
  const myMaxHeight = variants.length > 0 ? Math.max(...variants.map((v) => v.height_mm)) : null;
  const metricBySlug = new Map((peerModelMetrics ?? []).map((m) => [m.slug, m]));
  const siblingDeltaNote = (() => {
    if (myMaxDepth === null && myMaxHeight === null) return null;
    const closest = (peerModelMetrics ?? [])
      .filter((p) => p.slug !== model.slug)
      .find((p) => {
        const dDiff = myMaxDepth !== null && p.maxDepthMm !== null ? Math.abs(myMaxDepth - p.maxDepthMm) : 0;
        const hDiff = myMaxHeight !== null && p.maxHeightMm !== null ? Math.abs(myMaxHeight - p.maxHeightMm) : 0;
        return dDiff >= 25 || hDiff >= 25;
      });
    if (!closest) return null;
    const parts: string[] = [];
    if (myMaxDepth !== null && closest.maxDepthMm !== null && Math.abs(myMaxDepth - closest.maxDepthMm) >= 25) {
      const diff = roundTo(myMaxDepth - closest.maxDepthMm, 0);
      parts.push(
        locale === "zh"
          ? `最大深度较 ${closest.name} ${diff > 0 ? "多" : "少"} ${fmtDim(Math.abs(diff), unitSystem)}`
          : locale === "ja"
            ? `${closest.name} 比で最大奥行 ${diff > 0 ? "+" : "-"}${fmtDim(Math.abs(diff), unitSystem)}`
            : `${fmtDim(Math.abs(diff), unitSystem)} ${diff > 0 ? "deeper" : "shallower"} than ${closest.name} (${fmtDim(myMaxDepth, unitSystem)} vs ${fmtDim(closest.maxDepthMm, unitSystem)})`,
      );
    }
    if (myMaxHeight !== null && closest.maxHeightMm !== null && Math.abs(myMaxHeight - closest.maxHeightMm) >= 25) {
      const diff = roundTo(myMaxHeight - closest.maxHeightMm, 0);
      parts.push(
        locale === "zh"
          ? `最高高度较 ${closest.name} ${diff > 0 ? "高" : "低"} ${fmtDim(Math.abs(diff), unitSystem)}`
          : locale === "ja"
            ? `${closest.name} 比で最大全高 ${diff > 0 ? "+" : "-"}${fmtDim(Math.abs(diff), unitSystem)}`
            : `${fmtDim(Math.abs(diff), unitSystem)} ${diff > 0 ? "taller" : "shorter"} than ${closest.name}`,
      );
    }
    return parts.length > 0 ? parts.join("; ") : null;
  })();

  const pctItems: string[] = [];
  if (percentiles) {
    if (percentiles.weight_capacity_percentile !== null)
      pctItems.push(`capacity P${String(Math.round(percentiles.weight_capacity_percentile))}`);
    if (percentiles.max_height_percentile !== null)
      pctItems.push(`height P${String(Math.round(percentiles.max_height_percentile))}`);
    if (percentiles.max_depth_percentile !== null)
      pctItems.push(`depth P${String(Math.round(percentiles.max_depth_percentile))}`);
    if (percentiles.min_price_percentile !== null)
      pctItems.push(`price P${String(Math.round(percentiles.min_price_percentile))}`);
  }

  const peerNames = peers
    .map((p) => {
      const m = metricBySlug.get(p.slug);
      const dims =
        m && m.maxHeightMm !== null && m.maxDepthMm !== null
          ? `, ${fmtDim(m.maxHeightMm, unitSystem)}×${fmtDim(m.maxDepthMm, unitSystem)}`
          : "";
      return `${p.name} (${STRUCTURE_LABELS[locale][p.structure_type]}${dims})`;
    })
    .join(", ");
  const diffLines = generationDiffs.flatMap((d) =>
    d.changes
      .slice(0, 3)
      .map(
        (c) =>
          `${d.previous_generation}→${d.current_generation} ${c.field}: ${c.previous} → ${c.current} (${c.compatibility_impact})`,
      ),
  );

  const pIdx = stableHash(`${model.slug}:pos`) % 3;
  switch (locale) {
    case "en": {
      const lines: string[] = [];
      if (percentiles && pctItems.length > 0) {
        const tierNotes = classifyRackTierEn(percentiles);
        if (pIdx === 0) {
          lines.push(
            `Ranked against n=${String(percentiles.peer_count)} verified racks, ${model.name} sits at ${pctItems.join(", ")}${tierNotes.length > 0 ? ` (${tierNotes.join(", ")})` : ""}.`,
          );
        } else if (pIdx === 1) {
          lines.push(
            `Catalog percentiles for ${model.name} (n=${String(percentiles.peer_count)}): ${pctItems.join(" · ")}${tierNotes.length > 0 ? ` — ${tierNotes.join("; ")}` : ""}.`,
          );
        } else {
          lines.push(
            `Compared across ${String(percentiles.peer_count)} database racks, standings read ${pctItems.join(", ")}${tierNotes.length > 0 ? `, reflecting ${tierNotes.join(" and ")}` : ""}.`,
          );
        }
      }
      if (siblingDeltaNote) {
        lines.push(
          pIdx === 0
            ? `Dimension delta inside the ${brand.name} lineup: ${siblingDeltaNote}.`
            : `Vs. adjacent ${brand.name} frames: ${siblingDeltaNote}.`,
        );
      }
      if (peers.length > 0) {
        lines.push(
          pIdx === 0
            ? `Neighboring ${brand.name} options to cross-check: ${peerNames}.`
            : pIdx === 1
              ? `Other ${brand.name} builds worth comparing: ${peerNames}.`
              : `Same-brand alternatives: ${peerNames}.`,
        );
      }
      if (diffLines.length > 0) {
        lines.push(`Series revision deltas to watch: ${diffLines.join("; ")}.`);
      }
      return {
        id: "positioning",
        heading: pIdx === 1 ? `${brand.name} lineup & percentile rank` : `Benchmarks & ${brand.name} lineup`,
        body: lines.join(" "),
      };
    }
    case "de": {
      const lines: string[] = [];
      if (percentiles && pctItems.length > 0) {
        lines.push(
          pIdx === 0
            ? `Im Vergleich zu n=${String(percentiles.peer_count)} Racks liegt das ${model.name} bei ${pctItems.join(", ")}.`
            : `Perzentile über ${String(percentiles.peer_count)} Modelle: ${pctItems.join(" · ")}.`,
        );
      }
      if (siblingDeltaNote)
        lines.push(`${pIdx === 0 ? "Maßdifferenz" : "Unterschied"} im Sortiment: ${siblingDeltaNote}.`);
      if (peers.length > 0) lines.push(`${pIdx === 0 ? "Weitere" : "Ähnliche"} ${brand.name}-Modelle: ${peerNames}.`);
      if (diffLines.length > 0) lines.push(`Generationsänderungen: ${diffLines.join("; ")}.`);
      return {
        id: "positioning",
        heading: pIdx % 2 === 0 ? `Einordnung & ${brand.name}-Sortiment` : `${brand.name} Modellvergleich`,
        body: lines.join(" "),
      };
    }
    case "fr": {
      const lines: string[] = [];
      if (percentiles && pctItems.length > 0) {
        lines.push(
          pIdx === 0
            ? `Face à n=${String(percentiles.peer_count)} racks vérifiés, le ${model.name} se place à ${pctItems.join(", ")}.`
            : `Centiles sur ${String(percentiles.peer_count)} références : ${pctItems.join(" · ")}.`,
        );
      }
      if (siblingDeltaNote)
        lines.push(`${pIdx === 0 ? "Écart face à la gamme" : "Différence interne"} : ${siblingDeltaNote}.`);
      if (peers.length > 0) lines.push(`${pIdx === 0 ? "Autres modèles" : "Variantes"} ${brand.name} : ${peerNames}.`);
      if (diffLines.length > 0) lines.push(`Évolutions de série : ${diffLines.join(" ; ")}.`);
      return {
        id: "positioning",
        heading: pIdx % 2 === 0 ? `Positionnement & gamme ${brand.name}` : `Repères ${brand.name}`,
        body: lines.join(" "),
      };
    }
    case "es": {
      const lines: string[] = [];
      if (percentiles && pctItems.length > 0) {
        lines.push(
          pIdx === 0
            ? `Entre n=${String(percentiles.peer_count)} racks verificados, el ${model.name} se sitúa en ${pctItems.join(", ")}.`
            : `Percentiles sobre ${String(percentiles.peer_count)} modelos: ${pctItems.join(" · ")}.`,
        );
      }
      if (siblingDeltaNote)
        lines.push(`${pIdx === 0 ? "Diferencia dentro de la gama" : "Salto de tamaño"}: ${siblingDeltaNote}.`);
      if (peers.length > 0)
        lines.push(`${pIdx === 0 ? "Modelos vecinos de" : "Opciones cercanas de"} ${brand.name}: ${peerNames}.`);
      if (diffLines.length > 0) lines.push(`Cambios de generación: ${diffLines.join("; ")}.`);
      return {
        id: "positioning",
        heading: pIdx % 2 === 0 ? `Posición y catálogo ${brand.name}` : `Comparativa ${brand.name}`,
        body: lines.join(" "),
      };
    }
    case "ja": {
      const lines: string[] = [];
      if (percentiles && pctItems.length > 0) {
        lines.push(
          pIdx === 0
            ? `全 ${String(percentiles.peer_count)} 機種中の順位は ${pctItems.join("、")}。`
            : pIdx === 1
              ? `データベース ${String(percentiles.peer_count)} 台比：${pctItems.join("・")}。`
              : `${model.name} の位置づけ（n=${String(percentiles.peer_count)}）：${pctItems.join(" / ")}。`,
        );
      }
      if (siblingDeltaNote) lines.push(`${pIdx === 0 ? "同ブランド差" : "寸法比較"}：${siblingDeltaNote}。`);
      if (peers.length > 0) lines.push(`${pIdx === 0 ? "同門候補" : "関連機種"}：${peerNames}。`);
      if (diffLines.length > 0) lines.push(`世代差：${diffLines.join(" / ")}。`);
      return {
        id: "positioning",
        heading: pIdx === 0 ? `${model.name} の位置づけ` : `${brand.name} 比較候補`,
        body: lines.join(""),
      };
    }
    case "zh": {
      const lines: string[] = [];
      if (percentiles && pctItems.length > 0) {
        lines.push(
          pIdx === 0
            ? `对比全库 ${String(percentiles.peer_count)} 款架型：${pctItems.join("、")}。`
            : pIdx === 1
              ? `${model.name} 分位（n=${String(percentiles.peer_count)}）：${pctItems.join(" / ")}。`
              : `全库排名快照（${String(percentiles.peer_count)} 款）：${pctItems.join("，")}。`,
        );
      }
      if (siblingDeltaNote) lines.push(`${pIdx === 0 ? "同门尺寸差" : "兄弟对比"}：${siblingDeltaNote}。`);
      if (peers.length > 0) lines.push(`${pIdx === 0 ? "相邻型号" : "同牌可选"}：${peerNames}。`);
      if (diffLines.length > 0) lines.push(`代际改动：${diffLines.join("；")}。`);
      return {
        id: "positioning",
        heading: pIdx === 0 ? `${brand.name} 兄弟型号定位` : `${model.name} 全库分位`,
        body: lines.join(""),
      };
    }
  }
}

function buildRackClearanceBlock(input: BuildRackInsightsInput): DetailInsightBlock {
  const { locale, model, variants, unitSystem } = input;
  const maxHeightMm = variants.length > 0 ? Math.max(...variants.map((v) => v.height_mm)) : null;
  const minDepthMm = variants.length > 0 ? Math.min(...variants.map((v) => v.depth_mm)) : null;
  const maxDepthMm = variants.length > 0 ? Math.max(...variants.map((v) => v.depth_mm)) : null;
  const outsideW = model.outside_width_mm;
  const minRoomWidthMm = outsideW !== null ? Math.max(3050, Math.round(outsideW + 1000)) : 3050;
  const barLoadSideMm = outsideW !== null ? Math.round((minRoomWidthMm - outsideW) / 2) : 900;
  const recCeilingMm = maxHeightMm !== null ? Math.round(maxHeightMm + 305) : null;
  const nameLower = `${model.slug} ${model.name}`.toLowerCase();
  const isSpaceSaving = nameLower.includes("space-saving") || nameLower.includes("space saving");
  const isDualCable =
    nameLower.includes("dual-cable") || nameLower.includes("dual cable") || nameLower.includes("trainer");
  const isModular = nameLower.includes("modular");
  const isStainless = nameLower.includes("stainless");

  const structAdvice: Record<Locale, Record<StructureType, string>> = {
    en: {
      folding_wall:
        "Hinged wall-mount geometry lets you collapse uprights toward the wall stringer after training; verify stud-center spacing, floor flatness for pivoting feet, and unobstructed fold arc.",
      wall_mount: isSpaceSaving
        ? "Short-depth wall-anchored uprights minimize bay projection while transferring racking torque into structural wall studs or masonry anchors."
        : "Fixed wall-anchored uprights trade mobility for compact depth, keeping floor walkways open while needing rigid stringer mounting.",
      flat_foot:
        "Wide flat-foot base skids keep the frame freestanding without drilling concrete; avoid side-loaded heavy unracks on uneven rubber tiles.",
      six_post:
        "Rear storage uprights counterbalance walk-in front lifts once loaded with plates, turning the cage into a self-contained lifting bay.",
      four_post:
        "Enclosed 4-post catch geometry keeps failed squats inside the frame footprint; check bolting clearance if skipping rear weight wings.",
      half_rack:
        "Open-front uprights eliminate overhead cage boxing for tall presses, while spotter-arm drops rely on rear stability or floor bolting.",
    },
    de: {
      folding_wall:
        "Klapp-Wandmontage spart Stellfläche nach dem Training; Wanddübel, ebener Boden und freier Schwenkbereich sind entscheidend.",
      wall_mount: isSpaceSaving
        ? "Kompakte Wandbefestigung spart Raumtiefe und leitet Kippmomente direkt in tragendes Mauerwerk oder Holzbalken ab."
        : "Fest verschraubte Wandpfosten ersetzen Bodenanker und lassen den vorderen Trainingsraum frei.",
      flat_foot: "Breite Flat-Foot-Kufen stehen ohne Bodenbohrungen stabil; auf ebenen Gummimatten ausrichten.",
      six_post:
        "Die hinteren Speicherpfosten wirken mit Hantelscheiben als Gegengewicht und erhöhen die Standfestigkeit merklich.",
      four_post:
        "Geschlossener 4-Pfosten-Käfig fängt Fehlversuche sicher im Innenraum ab; Tiefe passend zur Schrägbank wählen.",
      half_rack:
        "Offene Front ermöglicht freies Überkopfdrücken; lange Spotter-Arme belasten das Gestell über Hebelwirkung nach vorn.",
    },
    fr: {
      folding_wall:
        "Les bras articulés replient les montants contre la paroi ; contrôlez la planéité du sol, les fixations murales et l'arc d'ouverture.",
      wall_mount: isSpaceSaving
        ? "Faible encombrement mural : la charge est reprise par la traverse fixée dans les montants porteurs ou le béton."
        : "Fixation murale fixe privilégiant la compacité et libérant la circulation au sol.",
      flat_foot:
        "Patins larges autoportants sans perçage de dalle ; pose conseillée sur sol rigide et parfaitement plat.",
      six_post: "Les deux montants arrière stockent les disques et lestent l'ensemble contre tout basculement frontal.",
      four_post: "Cage fermée retenant la barre en cas d'échec ; vérifier la profondeur interne avec un banc incliné.",
      half_rack:
        "Accès frontal dégagé pour le développé militaire ; attention au couple frontal exercé sur les bras de sécurité.",
    },
    es: {
      folding_wall:
        "El sistema abatible pliega los postes hacia la pared; exige suelo nivelado, travesaño estructural y arco libre de giro.",
      wall_mount: isSpaceSaving
        ? "Diseño mural de fondo reducido que descarga el par de apoyo directamente sobre el anclaje de pared."
        : "Anclaje mural fijo que libera metros útiles sin renunciar a postes completos.",
      flat_foot: "Base plana autoportante pensada para gimnasios sin permiso de perforar hormigón.",
      six_post: "Los postes traseros con discos actúan como contrapeso continuo y mejoran el aplomo en cargas altas.",
      four_post:
        "Jaula cerrada que contiene fallos dentro del perímetro; revisar profundidad si entrenas press inclinado.",
      half_rack:
        "Frente abierto ideal para techos o movimientos olímpicos; exige estabilidad trasera ante impactos en spotters.",
    },
    ja: {
      folding_wall:
        "壁面への折りたたみ機構により使用後は通路を確保可能。間柱ピッチ、床の水平、回転アームの干渉有無を事前確認します。",
      wall_mount: isSpaceSaving
        ? "省奥行の壁固定設計。ラック戻し時の前倒れモーメントを壁側アンカーで受けるため下地強度が要です。"
        : "据え置き壁固定タイプ。床の占有奥行きを抑えつつ安定したバー戻しが可能です。",
      flat_foot: "床へ穴あけ不要のフラットフット自立型。ゴムマットの段差を避けて水平を出します。",
      six_post: "後方2本のプレート収納支柱がカウンターウェイトとなり、高重量時の揺れを大きく抑えます。",
      four_post: "4面囲みの安全圏内でスクワット・ベンチが可能。インクラインベンチの可動域と奥行を確認します。",
      half_rack:
        "前方開放でオーバーヘッド動作が快適。セーフティアームへの落下荷重は転倒モーメントを生むため固定・加重を意識します。",
    },
    zh: {
      folding_wall: "铰链折叠贴墙可在训练后释放车库过道；安装前核对墙体龙骨间距、地面水平度以及前摆展开弧线净空。",
      wall_mount: isSpaceSaving
        ? "超短纵深壁挂结构省空间，将挂杠冲击力直接传导给承重墙膨胀螺栓，不依赖底脚面积。"
        : "固定壁挂贴墙方案，兼具短纵深与高刚性，适合无须频繁折叠收拢的窄Bay车库。",
      flat_foot: "加宽平脚底梁支持免打孔自立放置，适合租房或保护地坪涂层；需铺设平整橡胶地垫防止侧偏。",
      six_post: "后排储片双立柱在挂满杠铃片后充当天然配重，显著降低前侧出杠与大重量下落时的机身晃动。",
      four_post: "四柱闭合框架将失手砸杠限制在框内安全区；选购时结合斜板凳长度确认是否足够走入。",
      half_rack: "开放式前框不遮挡站姿推举与高翻视野，但保护臂承受前悬力矩，建议配齐后侧储片或地锚。",
    },
  };

  const extraTag = isDualCable
    ? {
        en: " Integrated dual-cable stacks add rear trolley depth and pulley travel clearance.",
        de: " Doppel-Kabelzugtürme benötigen zusätzlichen Platz hinter den Pfosten.",
        fr: " Les colonnes à câbles intégrées ajoutent du recul à l'arrière.",
        es: " Las poleas dobles añaden fondo trasero adicional.",
        ja: " デュアルケーブル機構分の背面クリアランスも確保します。",
        zh: " 双滑轮配重塔会额外占用后侧维护与走线空间。",
      }[locale]
    : isModular
      ? {
          en: " Modular cross-member layout supports future add-on bays and cable expansions.",
          de: " Modulare Querstreben erlauben spätere Erweiterungen.",
          fr: " Architecture modulaire compatible avec des extensions ultérieures.",
          es: " Bastidor modular preparado para ampliaciones.",
          ja: " モジュラー拡張前提のため将来の増設余地があります。",
          zh: " 模块化横梁方便后期按需拓展储片或滑轮模块。",
        }[locale]
      : isStainless
        ? {
            en: " Stainless steel finish resists chalk corrosion and knurled barbell abrasion long-term.",
            de: " Edelstahl-Oberfläche schützt dauerhaft vor Rost und Rändelungsabrieb.",
            fr: " Finition inox résistante à la magnésie et à l'abrasion.",
            es: " Acero inoxidable resistente a la corrosión.",
            ja: " ステンレス仕上げによりチョーク腐食やローレット傷に強い仕様です。",
            zh: " 不锈钢表层抗镁粉腐蚀与滚花剐蹭能力更强。",
          }[locale]
        : "";

  const baseAdvice = structAdvice[locale][model.structure_type] + extraTag;
  const minW = fmtDim(minRoomWidthMm, unitSystem);
  const sideClear = fmtDim(barLoadSideMm, unitSystem);
  const ceilText = recCeilingMm !== null ? fmtDim(recCeilingMm, unitSystem) : null;
  const depthText =
    minDepthMm !== null && maxDepthMm !== null
      ? Math.abs(maxDepthMm - minDepthMm) < 5
        ? fmtDim(maxDepthMm, unitSystem)
        : `${fmtDim(minDepthMm, unitSystem)}–${fmtDim(maxDepthMm, unitSystem)}`
      : null;

  switch (locale) {
    case "en":
      return {
        id: "clearance",
        heading: `${model.name} bay layout & structure`,
        body: `${baseAdvice} Planning a 2200 mm Olympic bar: reserve roughly ${minW} room width (~${sideClear} loading aisle outside each upright)${ceilText ? ` and ${ceilText} ceiling height for pull-ups` : ""}${depthText ? ` across ${depthText} rack depth` : ""}.`,
      };
    case "de":
      return {
        id: "clearance",
        heading: `Raummaß & Bauart (${model.name})`,
        body: `${baseAdvice} Für eine 2200-mm-Langhantel ca. ${minW} Raumbreite (${sideClear} je Seite)${ceilText ? ` und ${ceilText} Deckenhöhe` : ""} einplanen.`,
      };
    case "fr":
      return {
        id: "clearance",
        heading: `Encombrement & type (${model.name})`,
        body: `${baseAdvice} Avec une barre olympique de 2200 mm, prévoir environ ${minW} de largeur (${sideClear} par côté)${ceilText ? ` et ${ceilText} sous plafond` : ""}.`,
      };
    case "es":
      return {
        id: "clearance",
        heading: `Espacio y diseño (${model.name})`,
        body: `${baseAdvice} Con barra olímpica de 2200 mm conviene reservar ${minW} de ancho (${sideClear} por lado)${ceilText ? ` y ${ceilText} de altura libre` : ""}.`,
      };
    case "ja":
      return {
        id: "clearance",
        heading: `${model.name} 構造特性と設置クリアランス`,
        body: `${baseAdvice} 2200 mm オリンピックバー装填には部屋幅 ${minW} 前後（左右各 ${sideClear}）${ceilText ? `・天井高 ${ceilText} 以上` : ""}${depthText ? `（奥行 ${depthText}）` : ""}が目安です。`,
      };
    case "zh":
      return {
        id: "clearance",
        heading: `${model.name} 结构特点与摆放空间`,
        body: `${baseAdvice} 配合 2200 mm 标准奥杆装卸片，建议预留房间宽度约 ${minW}（单侧走道 ${sideClear}）${ceilText ? `、引体净高 ${ceilText}` : ""}${depthText ? `，机身进深 ${depthText}` : ""}。`,
      };
  }
}

export function buildRackEngineeringInsights(input: BuildRackInsightsInput): DetailInsightsResult {
  const sectionTitles: Record<Locale, string> = {
    en: `${input.model.name} Engineering Notes`,
    de: `${input.model.name}: Technische Einordnung`,
    fr: `${input.model.name} : notes techniques`,
    es: `${input.model.name}: notas técnicas`,
    ja: `${input.model.name} エンジニアリング概要`,
    zh: `${input.model.name} 工程参数解读`,
  };
  const blocks = [
    buildRackGeometryBlock(input),
    buildRackClearanceBlock(input),
    buildRackCompatBlock(input),
    buildRackPositioningBlock(input),
  ].filter((b): b is DetailInsightBlock => b !== null);

  return {
    sectionTitle: sectionTitles[input.locale],
    blocks,
  };
}

function getAttachmentSubtypeNote(locale: Locale, attachment: Attachment): string {
  const key = `${attachment.slug} ${attachment.name}`.toLowerCase();
  if (key.includes("monolift")) {
    return {
      en: "Counterweighted swing-away monolift arms clear the bar forward on lift-off, eliminating heavy walkouts and reducing torque shock during squats and bench.",
      de: "Gegengewichts-Monolift-Arme schwenken beim Ausheben weg und ersparen das Zurücktreten mit schwerer Hantel.",
      fr: "Bras monolift à contrepoids s'effaçant au dérackage pour limiter les pas de recul sous charge lourde.",
      es: "Brazos monolift contrapesados que se retraen al sacar la barra, evitando caminar con peso máximo.",
      ja: "カウンターウェイト式モノリフト機構により、重いバーを担いで下がるウォークアウトを不要にします。",
      zh: "配重式偏心吊钩（Monolift）在起杠瞬间自动回摆让位，省去大重量深蹲退步，也降低卧推出杠的肩部剪切力。",
    }[locale];
  }
  if (key.includes("roller")) {
    return {
      en: "Internal urethane/steel roller lets lifters slide bar knurling laterally for quick centering without lifting off the cup.",
      de: "Integrierte Rolle erlaubt seitliches Zentrieren der Langhantel im J-Cup ohne Anheben.",
      fr: "Rouleau intégré permettant de centrer la barre latéralement sans la soulever.",
      es: "Rodillo integrado para centrar la barra sin levantarla del soporte.",
      ja: "内蔵ローラーによりバーを持ち上げずに左右のセンター合わせが可能です。",
      zh: "滚轮托杯支持左右微调居中而不必整根抬起杠铃，可减少对滚花的反复磨损。",
    }[locale];
  }
  if (key.includes("sandwich")) {
    return {
      en: "Layered UHMW-sandwiched steel plates guard barbell knurling on three contact faces while keeping lip height shallow for smooth unracking.",
      de: "UHMW-Sandwich-Bauweise schützt die Rändelung an Front, Auflage und Rückseite.",
      fr: "Structure sandwich UHMW protégeant le moletage de la barre sur toutes les zones de contact.",
      es: "Diseño sándwich UHMW que protege el moleteado en las tres superficies de apoyo.",
      ja: "UHMW 樹脂を鋼板で挟むサンドイッチ構造が接触3面のローレットを保護します。",
      zh: "钢板夹 UHMW 三明治结构同时保护底托、背板和前唇三面，降低杠铃滚花磨损。",
    }[locale];
  }
  if (key.includes("leg-extension") || key.includes("leg extension")) {
    return {
      en: "Lever-driven leg extension hardware needs solid upright anchoring and front-clearance room for full knee extension arc.",
      de: "Hebelbasierte Beinstrecker erfordern sicheren Stand und freien Beinraum nach vorn.",
      fr: "Accessoire leg extension nécessitant un dégagement frontal complet et un rack bien lesté.",
      es: "Extensión de piernas con palanca frontal que exige estabilidad y espacio libre delante del poste.",
      ja: "レッグエクステンション機構のため前方の伸展スペースとラック本体の十分な安定性が必要です。",
      zh: "挂架式腿屈伸机构需要前方完整踢腿伸展净空，并在高负重时依赖主架体抗倾覆配重。",
    }[locale];
  }
  return "";
}

function getCategoryMechanicNote(
  locale: Locale,
  category: AttachmentCategory,
  isSafety: boolean,
  attachment?: Attachment,
): string {
  const subtype = attachment ? getAttachmentSubtypeNote(locale, attachment) : "";
  const map: Record<Locale, Record<AttachmentCategory, string>> = {
    en: {
      j_cup:
        "Bracket side-wall play directly affects bar wobble during unracking, so snug wrap width matters as much as pin diameter.",
      spotter_arms:
        "Dual-pin cantilevered spotter arms amplify hole-spacing drift across long vertical spans under eccentric drops.",
      safety_straps:
        "Straps span front-to-back inside the cage, so post clearance, hitch-pin fit, and internal depth all govern drop height.",
      dip_attachment:
        "Leverage loads torque the mounting bracket downward; tight side clearances prevent rocking mid-set.",
      landmine:
        "Single-pin pivots tolerate minor hole slop better than load-bearing racks, making adapter sleeves viable.",
      weight_horn:
        "Storage pins carry static plate load and usually tolerate slight tube play without impacting lifting safety.",
      jammer_arms:
        "Pivoting lever arms combine high front-plate torque with fixed bracket height, magnifying cross-brand tube deltas.",
      leg_roller:
        "Rollers mount laterally along the front or side face; hole face count determines usable setup heights.",
    },
    de: {
      j_cup:
        "Seitenspiel an der U-Klammer spürt man sofort beim Ausheben der Hantel; Passform zählt ebenso wie der Bolzen.",
      spotter_arms:
        "Doppelbolzen-Spotter vergrößern Lochabstands-Abweichungen über die gesamte Spannweite bei harten Drops.",
      safety_straps:
        "Sicherheitsgurte laufen zwischen vorderem und hinterem Pfosten; Tiefe und Pin-Durchmesser bestimmen den Sitz.",
      dip_attachment:
        "Dip-Barren erzeugen hohe Hebelkräfte nach unten, weshalb enge Klammerpassung Wackeln verhindert.",
      landmine: "Einzelbolzen-Landmines vertragen etwas Spiel deutlich besser als tragende Sicherheitsbauteile.",
      weight_horn: "Gewichtshörner tragen statische Scheibenlasten und tolerieren geringes Profilspiel problemlos.",
      jammer_arms: "Lever Arms bringen starke Drehmomente an die Vorderfläche; exakte Rohrbreite reduziert Verkanten.",
      leg_roller: "Beinpolster benötigen freie Seiten- oder Frontlochungen für die gewünschte Einsteckhöhe.",
    },
    fr: {
      j_cup:
        "Le jeu latéral de l'étrier se ressent immédiatement au dérackage ; la largeur interne compte autant que l'axe.",
      spotter_arms: "Les bras à double axe amplifient tout écart de pas de perçage sur les impacts décentrés.",
      safety_straps:
        "Les sangles relient les montants avant et arrière : profondeur utile et diamètre de goupille dictent le montage.",
      dip_attachment:
        "Le porte-à-faux des barres à dips sollicite fortement l'étrier ; un serrage net limite le basculement.",
      landmine: "Une landmine à axe unique tolère mieux les jeux mineurs qu'un organe de sécurité porteur.",
      weight_horn: "Les supports de disques supportent une charge statique peu sensible aux légers jeux de tube.",
      jammer_arms: "Les bras de levier transmettent un couple élevé sur la face avant du montant.",
      leg_roller: "Les rouleaux exigent un perçage adapté sur la face avant ou latérale selon la hauteur visée.",
    },
    es: {
      j_cup: "La holgura lateral se nota al sacar la barra; el ajuste de la abrazadera importa tanto como el pasador.",
      spotter_arms:
        "Los brazos de doble pasador multiplican cualquier deriva de paso entre orificios bajo carga excéntrica.",
      safety_straps:
        "Las correas cruzan entre postes; tanto el pasador como la profundidad interior condicionan el montaje.",
      dip_attachment: "El par de palanca en fondos castiga la abrazadera; evitar holguras reduce el balanceo.",
      landmine: "Al no soportar impactos verticales, una landmine admite mejor casquillos adaptadores.",
      weight_horn: "Al ser carga estática, los soportes de discos toleran pequeñas diferencias de holgura.",
      jammer_arms: "Los brazos de palanca generan alto torque frontal sobre el poste.",
      leg_roller: "La orientación de la perforación define las alturas disponibles para bloquear las piernas.",
    },
    ja: {
      j_cup: "ラックアウト時のガタつきはピン径だけでなくブラケット内幅の遊びにも直結します。",
      spotter_arms: "2ピン式アームは穴ピッチの累積誤差がそのまま装着可否に影響するため要注意です。",
      safety_straps: "前後支柱間を跨ぐ構造上、ピン径に加えてラック内奥行と支柱間クリアランスを確認します。",
      dip_attachment: "てこ荷重が下向きにかかるため、側面ガタの少なさが安定性を大きく左右します。",
      landmine: "単ピン可動パーツのため、高荷重セーフティ類よりシムや変換スリーブの許容範囲が広めです。",
      weight_horn: "静荷重のプレート収納は、わずかな遊びがあっても安全性への影響は限定的です。",
      jammer_arms: "レバーアームは大きな回転モーメントが加わるため、支柱実寸の精度が重要です。",
      leg_roller: "設置高さの自由度は正面・側面の穴数（2面／4面）に依存します。",
    },
    zh: {
      j_cup: "J型钩的侧向框量会直接影响出杠晃动感，因此U型槽内宽精度与插销直径同样关键。",
      spotter_arms: "双插销悬臂保护臂在偏心砸杠下会放大上下孔距的累计漂移误差，跨品牌互换需严检孔距。",
      safety_straps: "安全带横跨前后立柱之间，既看插销口径，也受框架内径纵深影响。",
      dip_attachment: "双杠下压会产生明显倾覆力矩，包裹贴合度越高，训练中越不易前后点头晃动。",
      landmine: "地雷管属于低风险单销旋转件，相比承重保护件更能接受变径套筒或轻微间隙。",
      weight_horn: "静态挂片收纳对微量间隙容忍度较高，通常不构成训练安全风险。",
      jammer_arms: "杠杆臂推举承受较大前向扭矩，管材宽窄偏差会直接体现为摆动阻尼差异。",
      leg_roller: "压腿滚轴的安装朝向与可调高度取决于立柱正面/侧面的开孔面数。",
    },
  };
  const base = map[locale][category];
  const tail = subtype ? ` ${subtype}` : "";
  if (isSafety && locale === "en") {
    return `${base}${tail} Rated as a load-bearing safety component: verify full pin engagement before heavy sets.`;
  }
  if (isSafety && locale === "zh") {
    return `${base}${tail} 属承重安全件，大重量前需核对插销完全锁紧。`;
  }
  return `${base}${tail}`;
}

export function buildAttachmentEngineeringInsights(input: BuildAttachmentInsightsInput): DetailInsightsResult {
  const { locale, brand, attachment, seriesFitList, unitSystem, peerBrandAttachments = [] } = input;
  const fullName = formatBrandProductName(brand.name, attachment.name);
  const catLabel = CATEGORY_LABELS[locale][attachment.category];
  const mountLabel = MOUNT_LABELS[locale][attachment.mount_type];
  const vIdx = stableHash(attachment.slug) % 3;

  const targetTube =
    attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
      ? fmtTube(attachment.target_tube_front_mm, attachment.target_tube_side_mm, unitSystem)
      : null;
  const pin = attachment.pin_diameter_mm !== null ? fmtHole(attachment.pin_diameter_mm, unitSystem) : null;
  const span =
    attachment.pin_count >= 2 && attachment.pin_center_span_mm !== null
      ? fmtDim(attachment.pin_center_span_mm, unitSystem)
      : null;
  const insideW =
    attachment.target_inside_width_mm !== null ? fmtDim(attachment.target_inside_width_mm, unitSystem) : null;
  const cap = attachment.weight_capacity_kg !== null ? formatWeight(attachment.weight_capacity_kg, unitSystem) : null;
  const price =
    attachment.msrp_cents !== null
      ? formatPriceCents(attachment.msrp_cents, attachment.currency, LOCALE_INTL_TAG[locale])
      : null;

  const l1 = seriesFitList.filter((s) => s.evaluation.level === "L1_exact_fit");
  const l2 = seriesFitList.filter((s) => s.evaluation.level === "L2_minor_play");
  const l3 = seriesFitList.filter((s) => s.evaluation.level === "L3_adapter_required");
  const l4 = seriesFitList.filter((s) => s.evaluation.level === "L4_incompatible");

  const brandMap = new Map<string, Brand>();
  for (const entry of seriesFitList) {
    if (entry.seriesBrand) brandMap.set(entry.seriesBrand.slug, entry.seriesBrand);
  }

  const formatSeriesList = (list: readonly AttachmentSeriesFitSummaryItem[], limit: number, withShim = false) => {
    const ordered = [...list].sort((a, b) => {
      const ha = stableHash(`${attachment.slug}:${a.series.id}`) % 97;
      const hb = stableHash(`${attachment.slug}:${b.series.id}`) % 97;
      return ha - hb;
    });
    return ordered
      .slice(0, limit)
      .map((s) => {
        const name = getSeriesDisplayName(s.series, brandMap);
        if (withShim && s.evaluation.recommendedShimMm !== null) {
          return `${name} (+${String(s.evaluation.recommendedShimMm)} mm)`;
        }
        return name;
      })
      .join(", ");
  };

  const l4ReasonCounts = new Map<string, number>();
  for (const s of l4) {
    const code = s.evaluation.reasonCode;
    l4ReasonCounts.set(code, (l4ReasonCounts.get(code) ?? 0) + 1);
  }
  const topL4Reason = [...l4ReasonCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const l4BreakdownEn = topL4Reason.map(([r, c]) => `${String(c)} ${r.replaceAll("_", " ")}`).join(", ");

  const l1Names = formatSeriesList(l1, 5);
  const l2Names = formatSeriesList(l2, 4, true);
  const l3Names = formatSeriesList(l3, 3);
  const peers = peerBrandAttachments
    .filter((p) => p.slug !== attachment.slug)
    .sort(
      (a, b) => (stableHash(`${attachment.slug}:${a.slug}`) % 97) - (stableHash(`${attachment.slug}:${b.slug}`) % 97),
    )
    .slice(0, 3)
    .map((p) => formatBrandProductName(brand.name, p.name))
    .join(", ");
  const mechNote = getCategoryMechanicNote(locale, attachment.category, attachment.is_safety_critical, attachment);

  const sectionTitles: Record<Locale, string> = {
    en: `${attachment.name} Fit & Interface Analysis`,
    de: `${attachment.name}: Schnittstelle & Passform`,
    fr: `${attachment.name} : interface et compatibilité`,
    es: `${attachment.name}: interfaz y compatibilidad`,
    ja: `${attachment.name} 取付仕様と互換分析`,
    zh: `${attachment.name} 接口规格与适配分析`,
  };

  switch (locale) {
    case "en": {
      const geo: string[] = [];
      if (vIdx === 0) {
        geo.push(
          `${fullName} is a ${mountLabel} ${catLabel.toLowerCase()} accessory${targetTube ? ` engineered for ${targetTube} posts` : ""}${pin ? ` using ${String(attachment.pin_count)}× ${pin} hardware` : ""}${span ? ` at ${span} pin-center spacing` : ""}.`,
        );
      } else if (vIdx === 1) {
        geo.push(
          `Interface profile for ${attachment.name}: ${mountLabel} mount${targetTube ? `, ${targetTube} upright window` : ""}${pin ? `, ${pin} pin × ${String(attachment.pin_count)}` : ""}${span ? ` spanning ${span}` : ""}.`,
        );
      } else {
        geo.push(
          `Built by ${brand.name} with a ${mountLabel} bracket, ${attachment.name} targets ${targetTube ?? "general upright frames"}${pin ? ` with ${String(attachment.pin_count)} pin(s) at ${pin}` : ""}${span ? ` (${span} center-to-center)` : ""}.`,
        );
      }
      if (insideW) geo.push(`Required rack inside width: ${insideW}.`);
      const flags: string[] = [];
      if (attachment.uhmw_lined) flags.push("UHMW protective liner included");
      if (attachment.requires_4_sided_holes) flags.push("needs 4-sided hole pattern");
      if (attachment.downgrade_single_pin_ok) flags.push("allows single-pin downgrade");
      if (cap) flags.push(`rated ${cap}`);
      if (price) flags.push(`list ${price}`);
      flags.push(`regions: ${attachment.regions.join("/")}`);
      geo.push(`${flags.join("; ")}. ${mechNote}`);

      const fit: string[] = [];
      const fIdx = stableHash(`${attachment.slug}:fit`) % 4;
      if (fIdx === 0) {
        fit.push(
          `Evaluated against ${String(seriesFitList.length)} rack series: ${String(l1.length)} L1 exact, ${String(l2.length)} L2 slight play, ${String(l3.length)} L3 adapter, ${String(l4.length)} L4 incompatible.`,
        );
      } else if (fIdx === 1) {
        fit.push(
          `Out of ${String(seriesFitList.length)} tracked upright systems, ${attachment.name} achieves ${String(l1.length)} direct L1 fits, ${String(l2.length)} shimmed L2 fits, and ${String(l3.length)} L3 sleeve fits (${String(l4.length)} rejected).`,
        );
      } else if (fIdx === 2) {
        fit.push(
          `Compatibility tally (${String(seriesFitList.length)} series tested): L1=${String(l1.length)}, L2=${String(l2.length)}, L3=${String(l3.length)}, L4=${String(l4.length)}.`,
        );
      } else {
        fit.push(
          `Cross-brand scan across ${String(seriesFitList.length)} frames flags ${String(l4.length)} mismatches while clearing ${String(l1.length + l2.length + l3.length)} usable series (${String(l1.length)} L1, ${String(l2.length)} L2, ${String(l3.length)} L3).`,
        );
      }
      if (l1Names) {
        fit.push(
          fIdx % 2 === 0
            ? `Direct L1 matches include ${l1Names}${l1.length > 5 ? ` (+${String(l1.length - 5)} more)` : ""}.`
            : `Zero-modification L1 series: ${l1Names}${l1.length > 5 ? ` (+${String(l1.length - 5)} more)` : ""}.`,
        );
      }
      if (l2Names) fit.push(`L2 shim-friendly series: ${l2Names}.`);
      if (l3Names) fit.push(`L3 adapter options: ${l3Names}.`);
      if (l4BreakdownEn.length > 0) {
        fit.push(
          fIdx % 2 === 0 ? `Primary L4 blockers: ${l4BreakdownEn}.` : `Main rejection reasons: ${l4BreakdownEn}.`,
        );
      }
      if (peers) {
        fit.push(
          fIdx === 0
            ? `Related ${brand.name} hardware in this catalog: ${peers}.`
            : fIdx === 1
              ? `Other ${brand.name} attachments tracked: ${peers}.`
              : `Sibling ${brand.name} parts: ${peers}.`,
        );
      }

      return {
        sectionTitle: sectionTitles.en,
        blocks: [
          {
            id: "interface",
            heading: vIdx % 2 === 0 ? `${attachment.name} mount geometry` : `Hardware interface (${attachment.name})`,
            body: geo.join(" "),
          },
          {
            id: "series-fit",
            heading:
              fIdx % 2 === 0
                ? `Verified series across ${String(seriesFitList.length)} frames`
                : `${attachment.name} cross-series fit`,
            body: fit.join(" "),
          },
        ],
      };
    }
    case "de": {
      const fIdx = stableHash(`${attachment.slug}:de`) % 3;
      const geo = [
        fIdx === 0
          ? `${fullName} (${catLabel}, ${mountLabel})${targetTube ? ` ist für ${targetTube}-Pfosten ausgelegt` : ""}${pin ? ` mit ${String(attachment.pin_count)}× ${pin}-Bolzen` : ""}${span ? ` (${span} Lochmittenabstand)` : ""}.`
          : fIdx === 1
            ? `Schnittstelle des ${attachment.name}: ${mountLabel}, ${catLabel}${targetTube ? `, Zielprofil ${targetTube}` : ""}${pin ? `, Bolzen ${pin} ×${String(attachment.pin_count)}` : ""}.`
            : `${brand.name} liefert mit ${attachment.name} eine ${mountLabel}-Aufnahme${targetTube ? ` für ${targetTube}` : ""}${pin ? ` (${pin})` : ""}.`,
        [
          attachment.uhmw_lined ? "UHMW-Schutz" : null,
          cap ? `Belastbarkeit ${cap}` : null,
          price ? `UVP ${price}` : null,
          `Regionen: ${attachment.regions.join("/")}`,
        ]
          .filter(Boolean)
          .join(", ") + ".",
        mechNote,
      ];
      const fit = [
        fIdx === 0
          ? `Abgeglichen mit ${String(seriesFitList.length)} Rack-Serien: ${String(l1.length)}× L1 exakt, ${String(l2.length)}× L2 mit Spiel, ${String(l3.length)}× L3 mit Adapter, ${String(l4.length)}× L4 inkompatibel.`
          : `Kompatibilitätsbild (${String(seriesFitList.length)} Serien): L1=${String(l1.length)}, L2=${String(l2.length)}, L3=${String(l3.length)}, L4=${String(l4.length)}.`,
        l1Names ? `Direkt passend (L1): ${l1Names}.` : "",
        l2Names ? `Mit UHMW-Beilage (L2): ${l2Names}.` : "",
        l3Names ? `Mit Adapter (L3): ${l3Names}.` : "",
        peers ? `Weitere ${brand.name}-Teile: ${peers}.` : "",
      ].filter(Boolean);
      return {
        sectionTitle: sectionTitles.de,
        blocks: [
          {
            id: "interface",
            heading: fIdx % 2 === 0 ? `${attachment.name}: Aufnahme & Toleranz` : `Bauart (${attachment.name})`,
            body: geo.join(" "),
          },
          {
            id: "series-fit",
            heading:
              fIdx % 2 === 0 ? `Passung über ${String(seriesFitList.length)} Serien` : `${attachment.name} Rack-Check`,
            body: fit.join(" "),
          },
        ],
      };
    }
    case "fr": {
      const fIdx = stableHash(`${attachment.slug}:fr`) % 3;
      const geo = [
        fIdx === 0
          ? `${fullName} (${catLabel}, ${mountLabel})${targetTube ? ` cible des montants ${targetTube}` : ""}${pin ? ` avec ${String(attachment.pin_count)}× axe ${pin}` : ""}${span ? ` (entraxe ${span})` : ""}.`
          : fIdx === 1
            ? `Interface ${attachment.name} : ${mountLabel}${targetTube ? ` sur tube ${targetTube}` : ""}${pin ? `, axe ${pin} (×${String(attachment.pin_count)})` : ""}.`
            : `Signé ${brand.name}, ce ${catLabel.toLowerCase()} en ${mountLabel} s'installe${targetTube ? ` sur ${targetTube}` : ""}${pin ? ` (broche ${pin})` : ""}.`,
        [
          attachment.uhmw_lined ? "doublure UHMW" : null,
          cap ? `charge ${cap}` : null,
          price ? `prix ${price}` : null,
          `zones : ${attachment.regions.join("/")}`,
        ]
          .filter(Boolean)
          .join(", ") + ".",
        mechNote,
      ];
      const fit = [
        fIdx === 0
          ? `Testé sur ${String(seriesFitList.length)} séries : ${String(l1.length)} L1 exactes, ${String(l2.length)} L2 avec jeu, ${String(l3.length)} L3 adaptateur, ${String(l4.length)} incompatibles.`
          : `Bilan (${String(seriesFitList.length)} cadres) : L1=${String(l1.length)}, L2=${String(l2.length)}, L3=${String(l3.length)}, L4=${String(l4.length)}.`,
        l1Names ? `Séries L1 : ${l1Names}.` : "",
        l2Names ? `Séries L2 : ${l2Names}.` : "",
        l3Names ? `Séries L3 : ${l3Names}.` : "",
        peers ? `Autres pièces ${brand.name} : ${peers}.` : "",
      ].filter(Boolean);
      return {
        sectionTitle: sectionTitles.fr,
        blocks: [
          {
            id: "interface",
            heading: fIdx % 2 === 0 ? `${attachment.name} : interface mécanique` : `Fixation ${attachment.name}`,
            body: geo.join(" "),
          },
          {
            id: "series-fit",
            heading: fIdx % 2 === 0 ? `Séries compatibles (${String(seriesFitList.length)})` : `Bilan inter-marques`,
            body: fit.join(" "),
          },
        ],
      };
    }
    case "es": {
      const fIdx = stableHash(`${attachment.slug}:es`) % 3;
      const geo = [
        fIdx === 0
          ? `${fullName} (${catLabel}, ${mountLabel})${targetTube ? ` apunta a postes ${targetTube}` : ""}${pin ? ` con ${String(attachment.pin_count)}× pasador ${pin}` : ""}${span ? ` (paso ${span})` : ""}.`
          : fIdx === 1
            ? `Anclaje de ${attachment.name}: ${mountLabel}${targetTube ? `, perfil ${targetTube}` : ""}${pin ? `, pasador ${pin} ×${String(attachment.pin_count)}` : ""}.`
            : `${brand.name} fabrica este ${catLabel.toLowerCase()} de tipo ${mountLabel}${targetTube ? ` para ${targetTube}` : ""}.`,
        [
          attachment.uhmw_lined ? "protección UHMW" : null,
          cap ? `carga ${cap}` : null,
          price ? `PVP ${price}` : null,
          `regiones: ${attachment.regions.join("/")}`,
        ]
          .filter(Boolean)
          .join(", ") + ".",
        mechNote,
      ];
      const fit = [
        fIdx === 0
          ? `Contrastado con ${String(seriesFitList.length)} series: ${String(l1.length)} L1 exactas, ${String(l2.length)} L2 con holgura, ${String(l3.length)} L3 adaptador, ${String(l4.length)} incompatibles.`
          : `Resumen (${String(seriesFitList.length)} series): L1=${String(l1.length)}, L2=${String(l2.length)}, L3=${String(l3.length)}, L4=${String(l4.length)}.`,
        l1Names ? `L1 directas: ${l1Names}.` : "",
        l2Names ? `L2 con calzo: ${l2Names}.` : "",
        l3Names ? `L3 adaptador: ${l3Names}.` : "",
        peers ? `Otros ${brand.name}: ${peers}.` : "",
      ].filter(Boolean);
      return {
        sectionTitle: sectionTitles.es,
        blocks: [
          {
            id: "interface",
            heading: fIdx % 2 === 0 ? `${attachment.name}: geometría de anclaje` : `Montaje ${attachment.name}`,
            body: geo.join(" "),
          },
          {
            id: "series-fit",
            heading: fIdx % 2 === 0 ? `Series evaluadas (${String(seriesFitList.length)})` : `Cruce de series`,
            body: fit.join(" "),
          },
        ],
      };
    }
    case "ja": {
      const fIdx = stableHash(`${attachment.slug}:ja`) % 3;
      const geo = [
        fIdx === 0
          ? `${fullName}（${catLabel}・${mountLabel}）${targetTube ? `は ${targetTube} 向け` : ""}${pin ? `、${pin} ピン×${String(attachment.pin_count)}` : ""}${span ? `（間隔 ${span}）` : ""}。`
          : fIdx === 1
            ? `${attachment.name} 取付部：${mountLabel}／${catLabel}${targetTube ? `／対象 ${targetTube}` : ""}${pin ? `／ピン径 ${pin}` : ""}。`
            : `${brand.name} の ${catLabel}。${targetTube ?? "独自フレーム"}対応の ${mountLabel} 仕様です。`,
        [
          attachment.uhmw_lined ? "UHMW保護" : null,
          cap ? `耐荷重 ${cap}` : null,
          price ? `価格 ${price}` : null,
          `地域 ${attachment.regions.join("/")}`,
        ]
          .filter(Boolean)
          .join("・") + "。",
        mechNote,
      ];
      const fit = [
        fIdx === 0
          ? `全 ${String(seriesFitList.length)} 系列：L1=${String(l1.length)}、L2=${String(l2.length)}、L3=${String(l3.length)}、非適合 ${String(l4.length)}。`
          : `${String(seriesFitList.length)} 種類の支柱と比較し、直装 ${String(l1.length)}・シム ${String(l2.length)}・変換 ${String(l3.length)} 件適合。`,
        l1Names ? `L1例：${l1Names}。` : "",
        l2Names ? `L2例：${l2Names}。` : "",
        l3Names ? `L3例：${l3Names}。` : "",
        peers ? `同ブランド：${peers}。` : "",
      ].filter(Boolean);
      return {
        sectionTitle: sectionTitles.ja,
        blocks: [
          {
            id: "interface",
            heading: fIdx % 2 === 0 ? `${attachment.name} 取付構造` : `${catLabel} インターフェース`,
            body: geo.join(""),
          },
          {
            id: "series-fit",
            heading: fIdx % 2 === 0 ? `${String(seriesFitList.length)} 系列の適合数` : `支柱互換まとめ`,
            body: fit.join(""),
          },
        ],
      };
    }
    case "zh": {
      const fIdx = stableHash(`${attachment.slug}:zh`) % 4;
      const geo = [
        fIdx === 0
          ? `${fullName} 为${mountLabel}${catLabel}${targetTube ? `，对应 ${targetTube} 管材` : ""}${pin ? `，${String(attachment.pin_count)}×${pin} 插销` : ""}${span ? `（跨距 ${span}）` : ""}。`
          : fIdx === 1
            ? `接口概述（${attachment.name}）：${catLabel}／${mountLabel}${targetTube ? `／${targetTube}` : ""}${pin ? `／销径 ${pin}` : ""}。`
            : fIdx === 2
              ? `${brand.name} 推出的${catLabel}，采用${mountLabel}装卡${targetTube ? `，锁定 ${targetTube} 立柱` : ""}。`
              : `${attachment.name}：${targetTube ?? "专有管材"}${pin ? ` 配 ${pin}` : ""}，${mountLabel}方式安装。`,
        [
          attachment.uhmw_lined ? "含UHMW衬垫" : null,
          attachment.requires_4_sided_holes ? "需四面孔" : null,
          cap ? `承重 ${cap}` : null,
          price ? `标价 ${price}` : null,
          `区域 ${attachment.regions.join("/")}`,
        ]
          .filter(Boolean)
          .join("、") + "。",
        mechNote,
      ];
      const fit = [
        fIdx === 0
          ? `${String(seriesFitList.length)} 个系列实测：L1=${String(l1.length)}、L2=${String(l2.length)}、L3=${String(l3.length)}、L4=${String(l4.length)}。`
          : fIdx === 1
            ? `横向核验 ${String(seriesFitList.length)} 款架体，可装 ${String(l1.length + l2.length + l3.length)} 个（直装 ${String(l1.length)}、垫片 ${String(l2.length)}、套筒 ${String(l3.length)}）。`
            : fIdx === 2
              ? `适配分布：${String(l1.length)} 个直通，${String(l2.length)} 个微晃补垫，${String(l3.length)} 个变径，${String(l4.length)} 个不兼容。`
              : `与库内 ${String(seriesFitList.length)} 个系列比对后，L1 达 ${String(l1.length)} 个，不兼容 ${String(l4.length)} 个。`,
        l1Names ? `直装：${l1Names}。` : "",
        l2Names ? `垫片：${l2Names}。` : "",
        l3Names ? `套筒：${l3Names}。` : "",
        peers ? `同牌关联：${peers}。` : "",
      ].filter(Boolean);
      return {
        sectionTitle: sectionTitles.zh,
        blocks: [
          {
            id: "interface",
            heading: fIdx % 2 === 0 ? `${attachment.name} 力学与卡口` : `${catLabel} 接口要点`,
            body: geo.join(""),
          },
          {
            id: "series-fit",
            heading: fIdx % 2 === 0 ? `${String(seriesFitList.length)} 系列匹配结果` : `${attachment.name} 跨架兼容性`,
            body: fit.join(""),
          },
        ],
      };
    }
  }
}
