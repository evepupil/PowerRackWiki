import type {
  Attachment,
  AttachmentCategory,
  AvailabilityStatus,
  CompatibilityLevel,
  CompatibilityOverride,
  MountType,
  RackModel,
  RackSeries,
  Region,
  StructureType,
} from "@powerrack/catalog";
import {
  compareCompatibilityLevels,
  evaluateCompatibility,
  type CompatibilityResult,
  type EvaluateCompatibilityOptions,
} from "./evaluate";

export interface RepresentativeRackSelection {
  readonly model: RackModel | undefined;
  readonly proprietaryCount: number;
  readonly totalCount: number;
  readonly allProprietary: boolean;
}

const STRUCTURE_PRIORITY: Record<StructureType, number> = {
  four_post: 0,
  six_post: 1,
  half_rack: 2,
  wall_mount: 3,
  flat_foot: 4,
  folding_wall: 5,
};

function sortStandardRepresentativeCandidates(models: readonly RackModel[]): RackModel[] {
  return [...models].sort((left, right) => {
    const structDiff = STRUCTURE_PRIORITY[left.structure_type] - STRUCTURE_PRIORITY[right.structure_type];
    if (structDiff !== 0) {
      return structDiff;
    }
    const gussetDiff = (left.has_bottom_gusset ? 1 : 0) - (right.has_bottom_gusset ? 1 : 0);
    if (gussetDiff !== 0) {
      return gussetDiff;
    }
    return 0;
  });
}

/**
 * 在同系列架型中选取代表性标准通用架型（避开专有框架孤立项如 rogue-fm-6-twin、mikolo-anubis-2-0）。
 * 优先 current + 非专有架（按 four_post > six_post > half_rack > wall_mount > flat_foot > folding_wall），
 * 若无在售非专有架则退至任意非专有架；仅当全系列均为专有框架时返回首个架型并设 allProprietary: true。
 */
export function selectRepresentativeRackModel(
  series: RackSeries,
  models: readonly RackModel[],
): RepresentativeRackSelection {
  const seriesModels = models.filter((m) => m.series_id === series.id);
  const totalCount = seriesModels.length;
  const proprietaryCount = seriesModels.filter((m) => m.is_proprietary_frame).length;
  const allProprietary = totalCount > 0 && proprietaryCount === totalCount;

  if (totalCount === 0) {
    return {
      model: undefined,
      proprietaryCount: 0,
      totalCount: 0,
      allProprietary: false,
    };
  }

  const currentStandard = seriesModels.filter((m) => m.availability === "current" && !m.is_proprietary_frame);
  if (currentStandard.length > 0) {
    return {
      model: sortStandardRepresentativeCandidates(currentStandard)[0],
      proprietaryCount,
      totalCount,
      allProprietary: false,
    };
  }

  const anyStandard = seriesModels.filter((m) => !m.is_proprietary_frame);
  if (anyStandard.length > 0) {
    return {
      model: sortStandardRepresentativeCandidates(anyStandard)[0],
      proprietaryCount,
      totalCount,
      allProprietary: false,
    };
  }

  return {
    model: seriesModels[0],
    proprietaryCount,
    totalCount,
    allProprietary,
  };
}

export interface DiscoverAttachmentsFilter {
  readonly categories?: readonly AttachmentCategory[];
  readonly mountTypes?: readonly MountType[];
  readonly brandSlugs?: readonly string[];
  readonly region?: Region;
  readonly acceptShim?: boolean;
  readonly acceptAdapter?: boolean;
  readonly compatibleOnly?: boolean;
  readonly availability?: readonly AvailabilityStatus[];
  readonly searchQuery?: string;
}

export interface DiscoverAttachmentsInput {
  readonly rackSeries: RackSeries;
  readonly rackModel?: RackModel;
  readonly attachments: readonly Attachment[];
  readonly overrides?: readonly CompatibilityOverride[];
  readonly filter?: DiscoverAttachmentsFilter;
}

export interface DiscoveredAttachmentItem {
  readonly attachment: Attachment;
  readonly evaluation: CompatibilityResult;
  readonly sameBrand: boolean;
}

export interface DiscoverAttachmentCounts {
  readonly total: number;
  readonly L1_exact_fit: number;
  readonly L2_minor_play: number;
  readonly L3_adapter_required: number;
  readonly L4_incompatible: number;
  readonly compatibleCount: number;
}

export interface DiscoverAttachmentsResult {
  readonly items: readonly DiscoveredAttachmentItem[];
  readonly grouped: Record<CompatibilityLevel, readonly DiscoveredAttachmentItem[]>;
  readonly counts: DiscoverAttachmentCounts;
}

function matchesSearchQuery(attachment: Attachment, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (normalized === "") {
    return true;
  }
  return (
    attachment.name.toLowerCase().includes(normalized) ||
    attachment.slug.toLowerCase().includes(normalized) ||
    attachment.brand_slug.toLowerCase().includes(normalized) ||
    (attachment.notes?.toLowerCase().includes(normalized) ?? false)
  );
}

/**
 * 模式 A：输入深蹲架系列/型号，对全量配件实时筛选、评估并按 L1 → L2 → L3 → L4 排序分组。
 */
export function discoverCompatibleAttachments(input: DiscoverAttachmentsInput): DiscoverAttachmentsResult {
  const filter = input.filter ?? {};
  const acceptShim = filter.acceptShim ?? true;
  const acceptAdapter = filter.acceptAdapter ?? true;
  const compatibleOnly = filter.compatibleOnly ?? false;

  const evalOptions: EvaluateCompatibilityOptions = {
    ...(input.rackModel !== undefined ? { rackModel: input.rackModel } : {}),
    ...(input.overrides !== undefined ? { overrides: input.overrides } : {}),
  };

  const items: DiscoveredAttachmentItem[] = [];

  for (const attachment of input.attachments) {
    if (
      filter.categories !== undefined &&
      filter.categories.length > 0 &&
      !filter.categories.includes(attachment.category)
    ) {
      continue;
    }
    if (
      filter.mountTypes !== undefined &&
      filter.mountTypes.length > 0 &&
      !filter.mountTypes.includes(attachment.mount_type)
    ) {
      continue;
    }
    if (
      filter.brandSlugs !== undefined &&
      filter.brandSlugs.length > 0 &&
      !filter.brandSlugs.includes(attachment.brand_slug)
    ) {
      continue;
    }
    if (filter.region !== undefined && !attachment.regions.includes(filter.region)) {
      continue;
    }
    if (
      filter.availability !== undefined &&
      filter.availability.length > 0 &&
      !filter.availability.includes(attachment.availability)
    ) {
      continue;
    }
    if (filter.searchQuery !== undefined && !matchesSearchQuery(attachment, filter.searchQuery)) {
      continue;
    }

    const evaluation = evaluateCompatibility(input.rackSeries, attachment, evalOptions);

    if (compatibleOnly && evaluation.level === "L4_incompatible") {
      continue;
    }
    if (!acceptShim && evaluation.level === "L2_minor_play") {
      continue;
    }
    if (!acceptAdapter && evaluation.level === "L3_adapter_required") {
      continue;
    }

    items.push({
      attachment,
      evaluation,
      sameBrand: attachment.brand_slug === input.rackSeries.brand_slug,
    });
  }

  items.sort((left, right) => {
    const levelDiff = compareCompatibilityLevels(left.evaluation.level, right.evaluation.level);
    if (levelDiff !== 0) {
      return levelDiff;
    }
    if (left.sameBrand !== right.sameBrand) {
      return left.sameBrand ? -1 : 1;
    }
    if (left.evaluation.evidenceOrigin !== right.evaluation.evidenceOrigin) {
      return left.evaluation.evidenceOrigin === "override" ? -1 : 1;
    }
    return left.attachment.name.localeCompare(right.attachment.name);
  });

  const grouped: Record<CompatibilityLevel, DiscoveredAttachmentItem[]> = {
    L1_exact_fit: [],
    L2_minor_play: [],
    L3_adapter_required: [],
    L4_incompatible: [],
  };

  for (const item of items) {
    grouped[item.evaluation.level].push(item);
  }

  const counts: DiscoverAttachmentCounts = {
    total: items.length,
    L1_exact_fit: grouped.L1_exact_fit.length,
    L2_minor_play: grouped.L2_minor_play.length,
    L3_adapter_required: grouped.L3_adapter_required.length,
    L4_incompatible: grouped.L4_incompatible.length,
    compatibleCount: grouped.L1_exact_fit.length + grouped.L2_minor_play.length + grouped.L3_adapter_required.length,
  };

  return { items, grouped, counts };
}
