import {
  roundTo,
  type Attachment,
  type Brand,
  type CompatibilityOverride,
  type RackModel,
  type RackSeries,
  type RackVariant,
  type Region,
} from "@powerrack/catalog";
import { compareCompatibilityLevels, evaluateCompatibility, type CompatibilityResult } from "./evaluate";

export type AlternativeMatchReason =
  | "exact_tube_match"
  | "close_tube_spec"
  | "exact_hole_diameter"
  | "same_hole_spacing"
  | "same_hole_faces"
  | "same_structure_type"
  | "available_in_region";

export interface RecommendedRackAlternative {
  readonly brand: Brand;
  readonly series: RackSeries;
  readonly model: RackModel;
  readonly lowestPriceVariant: RackVariant | null;
  readonly similarityScore: number;
  readonly tubeDeltaFrontMm: number;
  readonly holeDiameterDeltaMm: number;
  readonly matchReasons: readonly AlternativeMatchReason[];
}

export interface RecommendedUniversalAttachment {
  readonly brand: Brand;
  readonly attachment: Attachment;
  readonly evaluation: CompatibilityResult;
}

export interface RecommendedUniversalAccessory {
  readonly brand: Brand;
  readonly attachment: Attachment;
  readonly isRackIndependent: boolean;
}

export interface RecommendAlternativesInput {
  readonly targetBrand: Brand;
  readonly targetSeries: RackSeries;
  readonly targetModel?: RackModel;
  readonly catalog: {
    readonly brands: readonly Brand[];
    readonly rackSeries: readonly RackSeries[];
    readonly rackModels: readonly RackModel[];
    readonly rackVariants?: readonly RackVariant[];
    readonly attachments: readonly Attachment[];
    readonly overrides?: readonly CompatibilityOverride[];
  };
  readonly options?: {
    readonly region?: Region;
    readonly maxRacks?: number;
    readonly maxAttachments?: number;
    readonly maxUniversalAccessories?: number;
    /** 即使目标品牌有联盟，当用户在海外大区查看北美独售品牌时也可强制推荐当地平替 */
    readonly forcePromote?: boolean;
  };
}

export interface RecommendAlternativesResult {
  readonly targetBrandHasAffiliate: boolean;
  readonly shouldPromoteAlternatives: boolean;
  readonly alternativeRacks: readonly RecommendedRackAlternative[];
  readonly compatibleAttachments: readonly RecommendedUniversalAttachment[];
  /** 不依赖立柱插销的全架通用护具/奥杆配件（如 Gymreapers、AbMat，mount_type: "proprietary", pin_count: 0） */
  readonly universalAccessories: readonly RecommendedUniversalAccessory[];
}

export interface RecommendAttachmentAlternativesInput {
  readonly targetBrand: Brand;
  readonly targetAttachment: Attachment;
  readonly catalog: {
    readonly brands: readonly Brand[];
    readonly attachments: readonly Attachment[];
  };
  readonly options?: {
    readonly region?: Region;
    readonly maxAlternatives?: number;
    readonly maxUniversal?: number;
    readonly forcePromote?: boolean;
  };
}

export interface RecommendedAttachmentAlternative {
  readonly brand: Brand;
  readonly attachment: Attachment;
  readonly sameCategory: boolean;
  readonly isUniversalAccessoryBrand: boolean;
  readonly availableInRegion: boolean;
}

export interface RecommendAttachmentAlternativesResult {
  readonly targetBrandHasAffiliate: boolean;
  readonly shouldPromoteAlternatives: boolean;
  readonly sameCategoryAlternatives: readonly RecommendedAttachmentAlternative[];
  readonly universalAccessories: readonly RecommendedAttachmentAlternative[];
}

const UNIVERSAL_ACCESSORY_BRAND_SLUGS = new Set(["griffin-fitness", "darko-lifting", "gymreapers", "abmat"]);

function findLowestPriceVariant(modelSlug: string, variants: readonly RackVariant[]): RackVariant | null {
  const matching = variants.filter((variant) => variant.model_slug === modelSlug);
  if (matching.length === 0) {
    return null;
  }
  const sorted = [...matching].sort((left, right) => {
    const leftPrice = left.msrp_cents ?? Number.POSITIVE_INFINITY;
    const rightPrice = right.msrp_cents ?? Number.POSITIVE_INFINITY;
    return leftPrice - rightPrice;
  });
  return sorted[0] ?? null;
}

/**
 * 为无公开联盟品牌（如 Eleiko / REP）或海外跨境无本地直售品牌推荐同管材/相近规格的有联盟现货平替架与高兼容度通用配件。
 */
export function recommendAlternatives(input: RecommendAlternativesInput): RecommendAlternativesResult {
  const maxRacks = input.options?.maxRacks ?? 4;
  const maxAttachments = input.options?.maxAttachments ?? 6;
  const maxUniversalAccessories = input.options?.maxUniversalAccessories ?? 4;
  const region = input.options?.region;

  const brandBySlug = new Map<string, Brand>();
  for (const brand of input.catalog.brands) {
    brandBySlug.set(brand.slug, brand);
  }

  const seriesById = new Map<string, RackSeries>();
  for (const series of input.catalog.rackSeries) {
    seriesById.set(series.id, series);
  }

  const variants = input.catalog.rackVariants ?? [];

  // 1. Score affiliate alternative racks
  const rackCandidates: RecommendedRackAlternative[] = [];
  for (const model of input.catalog.rackModels) {
    if (model.availability !== "current" || model.brand_slug === input.targetBrand.slug || model.is_proprietary_frame) {
      continue;
    }
    const brand = brandBySlug.get(model.brand_slug);
    const series = seriesById.get(model.series_id);
    if (brand === undefined || series === undefined || !brand.has_affiliate) {
      continue;
    }

    const tubeDiffFront = Math.abs(series.tube_front_mm - input.targetSeries.tube_front_mm);
    const tubeDiffSide = Math.abs(series.tube_side_mm - input.targetSeries.tube_side_mm);
    const maxTubeDiff = Math.max(tubeDiffFront, tubeDiffSide);
    const holeDiff = Math.abs(series.hole_diameter_mm - input.targetSeries.hole_diameter_mm);
    const spacingDiff = Math.abs(series.hole_spacing_main_mm - input.targetSeries.hole_spacing_main_mm);

    let score = 0;
    const matchReasons: AlternativeMatchReason[] = [];

    if (maxTubeDiff <= 0.2) {
      score += 40;
      matchReasons.push("exact_tube_match");
    } else if (maxTubeDiff <= 1.5) {
      score += 32;
      matchReasons.push("close_tube_spec");
    } else if (maxTubeDiff <= 6.5) {
      score += 18;
      matchReasons.push("close_tube_spec");
    } else if (maxTubeDiff <= 15) {
      score += 8;
    }

    if (holeDiff <= 0.3) {
      score += 30;
      matchReasons.push("exact_hole_diameter");
    } else if (holeDiff <= 2.2) {
      score += 18;
    } else if (holeDiff <= 5.5) {
      score += 8;
    }

    if (spacingDiff <= 1.0) {
      score += 12;
      matchReasons.push("same_hole_spacing");
    }

    if (series.hole_faces === input.targetSeries.hole_faces) {
      score += 6;
      matchReasons.push("same_hole_faces");
    }

    if (model.structure_type === input.targetModel?.structure_type) {
      score += 7;
      matchReasons.push("same_structure_type");
    }

    const inRegion = region !== undefined && brand.regions.includes(region);
    if (inRegion) {
      score += 28;
      matchReasons.push("available_in_region");
    }

    rackCandidates.push({
      brand,
      series,
      model,
      lowestPriceVariant: findLowestPriceVariant(model.slug, variants),
      similarityScore: roundTo(score, 2),
      tubeDeltaFrontMm: roundTo(series.tube_front_mm - input.targetSeries.tube_front_mm, 2),
      holeDiameterDeltaMm: roundTo(series.hole_diameter_mm - input.targetSeries.hole_diameter_mm, 2),
      matchReasons,
    });
  }

  rackCandidates.sort((left, right) => {
    const leftInRegion = left.matchReasons.includes("available_in_region") ? 1 : 0;
    const rightInRegion = right.matchReasons.includes("available_in_region") ? 1 : 0;
    if (region !== undefined && rightInRegion !== leftInRegion) {
      return rightInRegion - leftInRegion;
    }
    if (right.similarityScore !== left.similarityScore) {
      return right.similarityScore - left.similarityScore;
    }
    return left.model.name.localeCompare(right.model.name);
  });

  // 2. High-compatibility upright affiliate attachments + rack-independent universal accessories (e.g. Gymreapers, AbMat)
  const attachmentCandidates: RecommendedUniversalAttachment[] = [];
  const universalAccessoryCandidates: RecommendedUniversalAccessory[] = [];
  for (const attachment of input.catalog.attachments) {
    if (attachment.availability !== "current" || attachment.brand_slug === input.targetBrand.slug) {
      continue;
    }
    const brand = brandBySlug.get(attachment.brand_slug);
    if (!brand?.has_affiliate) {
      continue;
    }
    const matchesRegion = region === undefined || attachment.regions.includes(region);
    const isUniversalBrand = UNIVERSAL_ACCESSORY_BRAND_SLUGS.has(brand.slug);
    if (!matchesRegion && !isUniversalBrand) {
      continue;
    }

    // Rack-independent universal gym accessories (e.g. Gymreapers dip belt/straps, AbMat barbell bomb/split squat pad)
    // honestly carry mount_type: "proprietary", pin_count: 0 — surface them explicitly without upright pin filtering.
    if (isUniversalBrand && attachment.mount_type === "proprietary" && attachment.pin_count === 0) {
      universalAccessoryCandidates.push({
        brand,
        attachment,
        isRackIndependent: true,
      });
      continue;
    }

    const evaluation = evaluateCompatibility(input.targetSeries, attachment, {
      ...(input.targetModel !== undefined ? { rackModel: input.targetModel } : {}),
      ...(input.catalog.overrides !== undefined ? { overrides: input.catalog.overrides } : {}),
    });

    if (evaluation.level === "L4_incompatible") {
      continue;
    }

    attachmentCandidates.push({ brand, attachment, evaluation });
  }

  // Round-robin across universal accessory brands so both Gymreapers & AbMat are represented
  universalAccessoryCandidates.sort((a, b) => a.attachment.name.localeCompare(b.attachment.name));
  const selectedUniversalAccessories: RecommendedUniversalAccessory[] = [];
  const seenUniversalBrands = new Set<string>();
  const deferredUniversal: RecommendedUniversalAccessory[] = [];
  for (const cand of universalAccessoryCandidates) {
    if (selectedUniversalAccessories.length >= maxUniversalAccessories) break;
    if (!seenUniversalBrands.has(cand.brand.slug)) {
      seenUniversalBrands.add(cand.brand.slug);
      selectedUniversalAccessories.push(cand);
    } else {
      deferredUniversal.push(cand);
    }
  }
  for (const cand of deferredUniversal) {
    if (selectedUniversalAccessories.length >= maxUniversalAccessories) break;
    selectedUniversalAccessories.push(cand);
  }

  attachmentCandidates.sort((left, right) => {
    if (region !== undefined) {
      const leftInReg = left.attachment.regions.includes(region) ? 1 : 0;
      const rightInReg = right.attachment.regions.includes(region) ? 1 : 0;
      if (rightInReg !== leftInReg) {
        return rightInReg - leftInReg;
      }
    }
    const levelDiff = compareCompatibilityLevels(left.evaluation.level, right.evaluation.level);
    if (levelDiff !== 0) {
      return levelDiff;
    }
    const leftUniversal = UNIVERSAL_ACCESSORY_BRAND_SLUGS.has(left.brand.slug) ? 1 : 0;
    const rightUniversal = UNIVERSAL_ACCESSORY_BRAND_SLUGS.has(right.brand.slug) ? 1 : 0;
    if (rightUniversal !== leftUniversal) {
      return rightUniversal - leftUniversal;
    }
    const leftHasWarning = left.evaluation.safetyWarningCode !== null ? 1 : 0;
    const rightHasWarning = right.evaluation.safetyWarningCode !== null ? 1 : 0;
    if (leftHasWarning !== rightHasWarning) {
      return leftHasWarning - rightHasWarning;
    }
    return left.attachment.name.localeCompare(right.attachment.name);
  });

  // Promote brand & category diversity among top recommended upright attachments (ensuring Griffin & Darko both surface)
  const selectedAttachments: RecommendedUniversalAttachment[] = [];
  const seenAttBrands = new Set<string>();
  const seenCategories = new Set<string>();
  const deferred: RecommendedUniversalAttachment[] = [];

  for (const candidate of attachmentCandidates) {
    if (selectedAttachments.length >= maxAttachments) {
      break;
    }
    const isNewUniversalBrand =
      UNIVERSAL_ACCESSORY_BRAND_SLUGS.has(candidate.brand.slug) && !seenAttBrands.has(candidate.brand.slug);
    if (isNewUniversalBrand || !seenCategories.has(candidate.attachment.category)) {
      seenAttBrands.add(candidate.brand.slug);
      seenCategories.add(candidate.attachment.category);
      selectedAttachments.push(candidate);
    } else {
      deferred.push(candidate);
    }
  }
  for (const candidate of deferred) {
    if (selectedAttachments.length >= maxAttachments) {
      break;
    }
    selectedAttachments.push(candidate);
  }

  const isTargetMissingInRegion = region !== undefined && !input.targetBrand.regions.includes(region);
  const shouldPromote =
    input.options?.forcePromote === true || !input.targetBrand.has_affiliate || isTargetMissingInRegion;

  return {
    targetBrandHasAffiliate: input.targetBrand.has_affiliate,
    shouldPromoteAlternatives: shouldPromote,
    alternativeRacks: rackCandidates.slice(0, maxRacks),
    compatibleAttachments: selectedAttachments,
    universalAccessories: selectedUniversalAccessories,
  };
}

/**
 * 为无公开联盟品牌（或海外大区无本地直售）的配件详情页推荐同品类有联盟现货平替及通用高佣配件（Griffin / Darko / Gymreapers / AbMat）。
 */
export function recommendAttachmentAlternatives(
  input: RecommendAttachmentAlternativesInput,
): RecommendAttachmentAlternativesResult {
  const maxAlternatives = input.options?.maxAlternatives ?? 4;
  const maxUniversal = input.options?.maxUniversal ?? 4;
  const region = input.options?.region;

  const brandBySlug = new Map<string, Brand>(input.catalog.brands.map((b) => [b.slug, b]));
  const target = input.targetAttachment;

  const sameCatScored: { readonly entry: RecommendedAttachmentAlternative; readonly score: number }[] = [];
  const universalScored: { readonly entry: RecommendedAttachmentAlternative; readonly score: number }[] = [];

  for (const candidate of input.catalog.attachments) {
    if (
      candidate.availability !== "current" ||
      candidate.slug === target.slug ||
      candidate.brand_slug === input.targetBrand.slug
    ) {
      continue;
    }
    const brand = brandBySlug.get(candidate.brand_slug);
    if (!brand?.has_affiliate) {
      continue;
    }

    const availableInRegion = region === undefined || candidate.regions.includes(region);
    const isUniversalAccessoryBrand = UNIVERSAL_ACCESSORY_BRAND_SLUGS.has(brand.slug);
    const sameCategory = candidate.category === target.category;

    let score = availableInRegion ? 30 : 0;
    if (
      target.target_tube_front_mm !== null &&
      candidate.target_tube_front_mm !== null &&
      Math.abs(candidate.target_tube_front_mm - target.target_tube_front_mm) <= 1.5
    ) {
      score += 25;
    }
    if (
      target.pin_diameter_mm !== null &&
      candidate.pin_diameter_mm !== null &&
      Math.abs(candidate.pin_diameter_mm - target.pin_diameter_mm) <= 0.5
    ) {
      score += 20;
    }
    if (isUniversalAccessoryBrand) {
      score += 10;
    }

    const entry: RecommendedAttachmentAlternative = {
      brand,
      attachment: candidate,
      sameCategory,
      isUniversalAccessoryBrand,
      availableInRegion,
    };

    if (sameCategory) {
      sameCatScored.push({ entry, score });
    } else if (isUniversalAccessoryBrand) {
      universalScored.push({ entry, score });
    }
  }

  const sortScored = (
    a: { readonly entry: RecommendedAttachmentAlternative; readonly score: number },
    b: { readonly entry: RecommendedAttachmentAlternative; readonly score: number },
  ) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.entry.attachment.name.localeCompare(b.entry.attachment.name);
  };

  sameCatScored.sort(sortScored);
  universalScored.sort(sortScored);

  // Diversify across universal accessory brands (Griffin / Darko / Gymreapers / AbMat)
  const pickedUniversal: RecommendedAttachmentAlternative[] = [];
  const seenBrands = new Set<string>();
  const restUniversal: RecommendedAttachmentAlternative[] = [];
  for (const item of universalScored) {
    if (pickedUniversal.length >= maxUniversal) break;
    if (!seenBrands.has(item.entry.brand.slug)) {
      seenBrands.add(item.entry.brand.slug);
      pickedUniversal.push(item.entry);
    } else {
      restUniversal.push(item.entry);
    }
  }
  for (const entry of restUniversal) {
    if (pickedUniversal.length >= maxUniversal) break;
    pickedUniversal.push(entry);
  }

  const isTargetMissingInRegion = region !== undefined && !target.regions.includes(region);
  const shouldPromote =
    input.options?.forcePromote === true || !input.targetBrand.has_affiliate || isTargetMissingInRegion;

  return {
    targetBrandHasAffiliate: input.targetBrand.has_affiliate,
    shouldPromoteAlternatives: shouldPromote,
    sameCategoryAlternatives: sameCatScored.slice(0, maxAlternatives).map((s) => s.entry),
    universalAccessories: pickedUniversal,
  };
}
