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
import { compareCompatibilityLevels, evaluateCompatibility, type CompatibilityResult } from "./evaluate.js";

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
  };
}

export interface RecommendAlternativesResult {
  readonly targetBrandHasAffiliate: boolean;
  readonly shouldPromoteAlternatives: boolean;
  readonly alternativeRacks: readonly RecommendedRackAlternative[];
  readonly compatibleAttachments: readonly RecommendedUniversalAttachment[];
}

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
 * 为无公开联盟品牌（如 Eleiko / REP）推荐同管材/相近规格的有联盟现货平替架与高兼容度通用配件。
 */
export function recommendAlternatives(input: RecommendAlternativesInput): RecommendAlternativesResult {
  const maxRacks = input.options?.maxRacks ?? 4;
  const maxAttachments = input.options?.maxAttachments ?? 6;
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

    if (region !== undefined && brand.regions.includes(region)) {
      score += 15;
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
    if (right.similarityScore !== left.similarityScore) {
      return right.similarityScore - left.similarityScore;
    }
    return left.model.name.localeCompare(right.model.name);
  });

  // 2. High-compatibility universal affiliate attachments for the target rack
  const attachmentCandidates: RecommendedUniversalAttachment[] = [];
  for (const attachment of input.catalog.attachments) {
    if (attachment.availability !== "current" || attachment.brand_slug === input.targetBrand.slug) {
      continue;
    }
    const brand = brandBySlug.get(attachment.brand_slug);
    if (!brand?.has_affiliate) {
      continue;
    }
    if (region !== undefined && !attachment.regions.includes(region)) {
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

  attachmentCandidates.sort((left, right) => {
    const levelDiff = compareCompatibilityLevels(left.evaluation.level, right.evaluation.level);
    if (levelDiff !== 0) {
      return levelDiff;
    }
    // Prefer non-warning or lower-friction attachments first
    const leftHasWarning = left.evaluation.safetyWarningCode !== null ? 1 : 0;
    const rightHasWarning = right.evaluation.safetyWarningCode !== null ? 1 : 0;
    if (leftHasWarning !== rightHasWarning) {
      return leftHasWarning - rightHasWarning;
    }
    return left.attachment.name.localeCompare(right.attachment.name);
  });

  // Promote category diversity among top recommended attachments
  const selectedAttachments: RecommendedUniversalAttachment[] = [];
  const seenCategories = new Set<string>();
  const deferred: RecommendedUniversalAttachment[] = [];

  for (const candidate of attachmentCandidates) {
    if (selectedAttachments.length >= maxAttachments) {
      break;
    }
    if (!seenCategories.has(candidate.attachment.category)) {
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

  return {
    targetBrandHasAffiliate: input.targetBrand.has_affiliate,
    shouldPromoteAlternatives: !input.targetBrand.has_affiliate,
    alternativeRacks: rackCandidates.slice(0, maxRacks),
    compatibleAttachments: selectedAttachments,
  };
}
