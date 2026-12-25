"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  FilterXIcon,
  InfoIcon,
  SearchIcon,
  ShieldAlertIcon,
  WrenchIcon,
  XCircleIcon,
} from "lucide-react";
import type {
  Attachment,
  AttachmentCategory,
  CompatibilityLevel,
  Locale,
  MountType,
  RackModel,
  RackSeries,
  Region,
} from "@powerrack/catalog";
import { REGIONS } from "@powerrack/catalog/locales";
import { roundTo } from "@powerrack/catalog/units";
import {
  discoverCompatibleAttachments,
  formatLocalizedCompatibilityCopy,
  formatLocalizedHoleFaces,
  type CompatibilityResult,
  type DiscoveredAttachmentItem,
} from "@powerrack/rack-core/compatibility";

const ATTACHMENT_CATEGORIES: readonly AttachmentCategory[] = [
  "j_cup",
  "spotter_arms",
  "safety_straps",
  "dip_attachment",
  "landmine",
  "weight_horn",
  "jammer_arms",
  "leg_roller",
];

const COMPATIBILITY_LEVELS: readonly CompatibilityLevel[] = [
  "L1_exact_fit",
  "L2_minor_play",
  "L3_adapter_required",
  "L4_incompatible",
];

const MOUNT_TYPES: readonly MountType[] = [
  "pin_only",
  "wrap_3_side",
  "wrap_4_side",
  "bolt_on",
  "keyhole",
  "span_crossmember",
  "proprietary",
];

import { TubeCrossSectionSvg } from "@/components/blueprint";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { cn } from "@/components/ui/cn";
import {
  getAllAttachments,
  getAllBrands,
  getAllCompatibilityOverrides,
  getAllSeries,
  getBrandBySlug,
  getModelsBySeries,
  getSeriesByBrand,
} from "@/lib/catalog-data";
import { useTranslator } from "@/lib/i18n-context";
import { useUnits } from "@/lib/unit-context";

import type { CompatibilityCopy } from "./copy";
import {
  formatSeriesDisplayLabel,
  formatSeriesOptionLabel,
  formatTubeCrossSectionClean,
  resolveActiveDiscoverItem,
  resolveDefaultSeriesModel,
} from "./workbench-logic";

export interface DiscoverPanelProps {
  readonly locale: Locale;
  readonly copy: CompatibilityCopy;
  readonly selectedSeries: RackSeries;
  readonly selectedModel: RackModel | undefined;
  readonly inspectedAttachmentSlug: string | undefined;
  readonly searchQuery: string;
  readonly selectedCategories: readonly AttachmentCategory[];
  readonly selectedMountTypes: readonly MountType[];
  readonly selectedRegion: Region | undefined;
  readonly acceptShim: boolean;
  readonly acceptAdapter: boolean;
  readonly compatibleOnly: boolean;
  readonly onSelectSeries: (seriesId: string) => void;
  readonly onSelectModel: (modelSlug: string | undefined) => void;
  readonly onSelectInspectAttachment: (attachmentSlug: string) => void;
  readonly onSearchQueryChange: (query: string) => void;
  readonly onToggleCategory: (category: AttachmentCategory) => void;
  readonly onClearCategories: () => void;
  readonly onToggleMountType: (mountType: MountType) => void;
  readonly onSelectRegion: (region: Region | undefined) => void;
  readonly onToggleAcceptShim: () => void;
  readonly onToggleAcceptAdapter: () => void;
  readonly onToggleCompatibleOnly: () => void;
  readonly onResetFilters: () => void;
}

export function renderLevelBadge(level: CompatibilityLevel, label: string, size: "sm" | "lg" = "sm"): React.ReactNode {
  const iconClass = size === "lg" ? "size-4 shrink-0" : "size-3.5 shrink-0";
  const badgeClass = size === "lg" ? "px-3 py-1 text-sm font-semibold" : "px-2.5 py-0.5 text-xs font-medium";

  switch (level) {
    case "L1_exact_fit":
      return (
        <Badge variant="l1" className={badgeClass}>
          <CheckCircle2Icon className={iconClass} aria-hidden="true" />
          <span>{label}</span>
        </Badge>
      );
    case "L2_minor_play":
      return (
        <Badge variant="l2" className={badgeClass}>
          <AlertTriangleIcon className={iconClass} aria-hidden="true" />
          <span>{label}</span>
        </Badge>
      );
    case "L3_adapter_required":
      return (
        <Badge variant="l3" className={cn(badgeClass, "border-dotted border-[1.5px]")}>
          <WrenchIcon className={iconClass} aria-hidden="true" />
          <span>{label}</span>
        </Badge>
      );
    case "L4_incompatible":
      return (
        <Badge variant="l4" className={badgeClass}>
          <XCircleIcon className={iconClass} aria-hidden="true" />
          <span>{label}</span>
        </Badge>
      );
  }
}

interface AttachmentImageMeta {
  readonly src: string;
  readonly thumb_src: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly opaque: boolean;
  readonly background: string | null;
}

type AttachmentWithImageMeta = Attachment & {
  readonly image_meta?: AttachmentImageMeta | null | undefined;
};

function AttachmentThumbnail({
  attachment,
  sizeClass = "size-[68px]",
}: {
  readonly attachment: Attachment;
  readonly sizeClass?: string;
}) {
  const withMeta = attachment as AttachmentWithImageMeta;
  const meta = withMeta.image_meta ?? null;
  const thumbSrc = meta?.thumb_src ?? attachment.image_public_path ?? null;
  const isOpaque = meta?.opaque ?? false;
  const tileBg = meta?.background ?? null;
  const altText = meta?.alt ?? attachment.image_alt ?? attachment.name;

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-[var(--tile-bg,var(--tile))] dark:bg-tile",
        sizeClass,
      )}
      style={tileBg !== null ? ({ "--tile-bg": tileBg } as React.CSSProperties) : undefined}
    >
      {thumbSrc !== null && thumbSrc.length > 0 ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbSrc}
          alt={altText}
          loading="lazy"
          decoding="async"
          className={cn("h-full w-full dark:mix-blend-multiply", isOpaque ? "object-cover" : "object-contain p-1.5")}
        />
      ) : (
        <WrenchIcon className="size-5 text-muted-foreground/40" aria-hidden="true" />
      )}
    </div>
  );
}

function getEvidenceBadge(
  evaluation: CompatibilityResult,
  copy: CompatibilityCopy,
): {
  readonly label: string;
  readonly variant: "secondary" | "dimension" | "outline";
  readonly isOverride: boolean;
} {
  if (evaluation.evidenceOrigin === "override") {
    if (evaluation.overrideApplied?.confidence === "official_spec") {
      return { label: copy.evidenceOfficial, variant: "secondary", isOverride: true };
    }
    return { label: copy.evidenceCaliper, variant: "dimension", isOverride: true };
  }
  return { label: copy.evidenceGeometry, variant: "outline", isOverride: false };
}

export function DiscoverPanel({
  locale,
  copy,
  selectedSeries,
  selectedModel,
  inspectedAttachmentSlug,
  searchQuery,
  selectedCategories,
  selectedMountTypes,
  selectedRegion,
  acceptShim,
  acceptAdapter,
  compatibleOnly,
  onSelectSeries,
  onSelectModel,
  onSelectInspectAttachment,
  onSearchQueryChange,
  onToggleCategory,
  onClearCategories,
  onToggleMountType,
  onSelectRegion,
  onToggleAcceptShim,
  onToggleAcceptAdapter,
  onToggleCompatibleOnly,
  onResetFilters,
}: DiscoverPanelProps) {
  const translator = useTranslator();
  const units = useUnits();

  const brands = getAllBrands();
  const allAttachments = getAllAttachments();
  const allOverrides = getAllCompatibilityOverrides();

  const brandSeriesList = React.useMemo(() => getSeriesByBrand(selectedSeries.brand_slug), [selectedSeries.brand_slug]);
  const seriesModels = React.useMemo(() => getModelsBySeries(selectedSeries.id), [selectedSeries.id]);
  const selectedBrand = getBrandBySlug(selectedSeries.brand_slug);
  const effectiveModel = React.useMemo(
    () => selectedModel ?? resolveDefaultSeriesModel(selectedSeries, seriesModels),
    [selectedModel, selectedSeries, seriesModels],
  );

  const discovery = React.useMemo(
    () =>
      discoverCompatibleAttachments({
        rackSeries: selectedSeries,
        ...(effectiveModel !== undefined ? { rackModel: effectiveModel } : {}),
        attachments: allAttachments,
        overrides: allOverrides,
        filter: {
          ...(selectedCategories.length > 0 ? { categories: selectedCategories } : {}),
          ...(selectedMountTypes.length > 0 ? { mountTypes: selectedMountTypes } : {}),
          ...(selectedRegion !== undefined ? { region: selectedRegion } : {}),
          acceptShim,
          acceptAdapter,
          compatibleOnly,
          ...(searchQuery.trim().length > 0 ? { searchQuery: searchQuery.trim() } : {}),
        },
      }),
    [
      selectedSeries,
      effectiveModel,
      allAttachments,
      allOverrides,
      selectedCategories,
      selectedMountTypes,
      selectedRegion,
      acceptShim,
      acceptAdapter,
      compatibleOnly,
      searchQuery,
    ],
  );

  const inspectedItem: DiscoveredAttachmentItem | undefined = React.useMemo(
    () => resolveActiveDiscoverItem(discovery.items, inspectedAttachmentSlug),
    [discovery.items, inspectedAttachmentSlug],
  );

  const inspectedLocalized = React.useMemo(
    () =>
      inspectedItem !== undefined
        ? formatLocalizedCompatibilityCopy(inspectedItem.evaluation, locale, units.unitSystem)
        : null,
    [inspectedItem, locale, units.unitSystem],
  );

  const handleBrandChange = (brandSlug: string) => {
    const nextList = getSeriesByBrand(brandSlug);
    const firstSeries = nextList[0] ?? getAllSeries()[0];
    if (firstSeries !== undefined) {
      onSelectSeries(firstSeries.id);
    }
  };

  const hasActiveFilters =
    selectedCategories.length > 0 ||
    selectedMountTypes.length > 0 ||
    selectedRegion !== undefined ||
    !acceptShim ||
    !acceptAdapter ||
    compatibleOnly ||
    searchQuery.trim().length > 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Top 2-column grid: Rack Selector & Specs on left, Live 2D Cross-Section Preview on right */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>{copy.yourRackHeading}</CardTitle>
          </CardHeader>
          <CardContent className="gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">{copy.brandLabel}</label>
                <Select value={selectedSeries.brand_slug} onValueChange={handleBrandChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {brands.map((brand) => (
                      <SelectItem key={brand.slug} value={brand.slug}>
                        {brand.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">{copy.seriesLabel}</label>
                <Select value={selectedSeries.id} onValueChange={onSelectSeries}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {brandSeriesList.map((series) => (
                      <SelectItem key={series.id} value={series.id}>
                        {formatSeriesOptionLabel(
                          selectedBrand?.name ?? series.brand_slug,
                          series,
                          units.unitSystem,
                          false,
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {seriesModels.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-muted-foreground">{copy.modelLabel}</label>
                <Select
                  value={effectiveModel?.slug ?? seriesModels[0]?.slug ?? ""}
                  onValueChange={(val) => onSelectModel(val)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {seriesModels.map((model) => (
                      <SelectItem key={model.slug} value={model.slug}>
                        {`${model.name}${model.has_bottom_gusset ? ` (${copy.flatFootGussetTag})` : ""}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {/* Upright true millimeter engineering spec grid */}
            <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-border bg-background/60 p-3 sm:grid-cols-4">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground">{copy.uprightTrueSpec}</div>
                <div className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                  {formatTubeCrossSectionClean(
                    selectedSeries.tube_front_mm,
                    selectedSeries.tube_side_mm,
                    units.unitSystem,
                    selectedSeries.tube_width_nominal,
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground">{copy.holeSpecLabel}</div>
                <div className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                  {units.formatHole(selectedSeries.hole_diameter_mm)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground">{copy.spacingSpecLabel}</div>
                <div className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                  {units.formatHoleSpacing(selectedSeries.hole_spacing_main_mm, selectedSeries.hole_spacing_bench_mm)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground">{copy.facesSpecLabel}</div>
                <div className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                  {formatLocalizedHoleFaces(selectedSeries.hole_faces, locale)}
                  {selectedSeries.has_keyhole_slots && selectedSeries.keyhole_pin_mm !== null
                    ? ` · ${copy.keyholeSpecLabel} ${units.formatHole(selectedSeries.keyhole_pin_mm)}`
                    : ""}
                </div>
              </div>
            </div>

            {/* Flat-foot bottom gusset note when applicable */}
            {effectiveModel?.has_bottom_gusset && effectiveModel.gusset_blocked_holes > 0 ? (
              <div className="flex items-start gap-2 rounded-lg border border-status-l2-stroke/50 bg-status-l2-bg/70 px-3 py-2 text-xs text-status-l2-fg">
                <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <span className="font-semibold">{copy.gussetNoticeHeading}: </span>
                  <span>
                    {`${effectiveModel.name} ${copy.gussetBlocksPrefix} ${String(effectiveModel.gusset_blocked_holes)} ${copy.gussetBlocksSuffix}.`}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Cross-tool links (pure internal wiki/tool navigation, zero affiliate buttons) */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {effectiveModel !== undefined ? (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link href={translator.path(`/space-simulator/?rack=${effectiveModel.slug}`)}>
                      {copy.simulateRackLink}
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={translator.path(`/racks/${effectiveModel.slug}/`)}>
                      {copy.viewRackSpecs}
                      <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Right: Pinned 2D Cross-Section Tolerance Diagram */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{copy.crossSectionPreviewTitle}</CardTitle>
              {inspectedItem !== undefined
                ? renderLevelBadge(inspectedItem.evaluation.level, copy.levels[inspectedItem.evaluation.level], "lg")
                : null}
            </div>
          </CardHeader>
          <CardContent className="gap-3">
            {inspectedItem !== undefined ? (
              <>
                <div className="flex items-center justify-between gap-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AttachmentThumbnail attachment={inspectedItem.attachment} sizeClass="size-10" />
                    <Link
                      href={translator.path(`/attachments/${inspectedItem.attachment.slug}/`)}
                      className="line-clamp-2 font-semibold text-foreground underline-offset-4 hover:underline"
                    >
                      {`${getBrandBySlug(inspectedItem.attachment.brand_slug)?.name ?? inspectedItem.attachment.brand_slug} ${inspectedItem.attachment.name}`}
                    </Link>
                  </div>
                  {getEvidenceBadge(inspectedItem.evaluation, copy).isOverride ? (
                    <Badge variant={getEvidenceBadge(inspectedItem.evaluation, copy).variant}>
                      {getEvidenceBadge(inspectedItem.evaluation, copy).label}
                    </Badge>
                  ) : null}
                </div>

                <TubeCrossSectionSvg
                  rackLabel={formatSeriesDisplayLabel(selectedBrand?.name ?? selectedSeries.brand_slug, selectedSeries)}
                  rackTubeFrontMm={selectedSeries.tube_front_mm}
                  rackTubeSideMm={selectedSeries.tube_side_mm}
                  targetLabel={inspectedItem.attachment.name}
                  targetTubeFrontMm={inspectedItem.attachment.target_tube_front_mm}
                  targetTubeSideMm={inspectedItem.attachment.target_tube_side_mm}
                  rackHoleDiameterMm={selectedSeries.hole_diameter_mm}
                  pinDiameterMm={inspectedItem.attachment.pin_diameter_mm}
                  level={inspectedItem.evaluation.level}
                  recommendedShimMm={inspectedItem.evaluation.recommendedShimMm}
                  unitSystem={units.unitSystem}
                  locale={locale}
                />

                <p className="text-xs leading-5 text-muted-foreground">{inspectedLocalized?.explanation ?? ""}</p>

                {inspectedItem.evaluation.recommendedShimMm !== null ? (
                  <div className="rounded-lg border border-dashed border-status-l2-stroke/70 bg-status-l2-bg/60 px-3 py-2 text-xs font-medium text-status-l2-fg tabular-nums">
                    {`${copy.shimAdvicePrefix} ${String(inspectedItem.evaluation.recommendedShimMm)} ${copy.shimPerSideSuffix}`}
                  </div>
                ) : null}

                {inspectedLocalized?.adapterNote !== null && inspectedLocalized !== null ? (
                  <div className="rounded-lg border border-dashed border-status-l3-stroke/60 bg-status-l3-bg/60 px-3 py-2 text-xs text-status-l3-fg">
                    {inspectedLocalized.adapterNote}
                  </div>
                ) : null}

                {/* MANDATORY UNCOLLAPSIBLE SAFETY NOTICE whenever safetyWarningCode !== null */}
                {inspectedItem.evaluation.safetyWarningCode !== null ? (
                  <div
                    role="alert"
                    data-safety-warning={inspectedItem.evaluation.safetyWarningCode}
                    className="flex items-start gap-2.5 rounded-lg border border-status-l3-stroke/70 bg-status-l3-bg px-3.5 py-2.5 text-xs leading-5 text-status-l3-fg"
                  >
                    <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="font-semibold">{copy.safetyNoticeHeading}</div>
                      <p className="mt-0.5">{translator.t("compat.safetyWarning")}</p>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                {copy.zeroMatchesTitle}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar Card */}
      <Card>
        <CardContent className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{copy.filtersHeading}</span>
              <Badge variant="outline" className="tabular-nums">
                {translator.t("compat.matches", { count: discovery.counts.total })}
              </Badge>
              <Badge variant="l1" className="tabular-nums">
                {`L1: ${String(discovery.counts.L1_exact_fit)}`}
              </Badge>
              <Badge variant="l2" className="tabular-nums">
                {`L2: ${String(discovery.counts.L2_minor_play)}`}
              </Badge>
              <Badge variant="l3" className="tabular-nums">
                {`L3: ${String(discovery.counts.L3_adapter_required)}`}
              </Badge>
              <Badge variant="l4" className="tabular-nums">
                {`L4: ${String(discovery.counts.L4_incompatible)}`}
              </Badge>
            </div>

            {hasActiveFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={onResetFilters}>
                <FilterXIcon className="size-3.5" aria-hidden="true" />
                <span>{copy.resetFilters}</span>
              </Button>
            ) : null}
          </div>

          {/* Search + Region + Tolerance toggles */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="pl-9"
              />
            </div>

            {/* Region selector */}
            <Select
              value={selectedRegion ?? "__all__"}
              onValueChange={(val) => onSelectRegion(val === "__all__" ? undefined : (val as Region))}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{copy.allRegions}</SelectItem>
                {REGIONS.map((region) => (
                  <SelectItem key={region} value={region}>
                    {copy.regions[region]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Tolerance acceptance pills */}
            <button
              type="button"
              aria-pressed={acceptShim}
              onClick={onToggleAcceptShim}
              className={cn(
                "h-9 rounded-full border px-3 text-xs font-medium transition-colors",
                acceptShim
                  ? "border-status-l2-stroke bg-status-l2-bg font-semibold text-status-l2-fg"
                  : "border-input bg-card text-muted-foreground hover:border-foreground",
              )}
            >
              {copy.acceptShimToggle}
            </button>

            <button
              type="button"
              aria-pressed={acceptAdapter}
              onClick={onToggleAcceptAdapter}
              className={cn(
                "h-9 rounded-full border px-3 text-xs font-medium transition-colors",
                acceptAdapter
                  ? "border-status-l3-stroke bg-status-l3-bg font-semibold text-status-l3-fg"
                  : "border-input bg-card text-muted-foreground hover:border-foreground",
              )}
            >
              {copy.acceptAdapterToggle}
            </button>

            <button
              type="button"
              aria-pressed={compatibleOnly}
              onClick={onToggleCompatibleOnly}
              className={cn(
                "h-9 rounded-full border px-3 text-xs font-medium transition-colors",
                compatibleOnly
                  ? "border-foreground bg-foreground font-semibold text-background"
                  : "border-input bg-card text-muted-foreground hover:border-foreground",
              )}
            >
              {copy.compatibleOnlyToggle}
            </button>
          </div>

          {/* 8 Attachment Category pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">{copy.categoryLabel}:</span>
            <button
              type="button"
              aria-pressed={selectedCategories.length === 0}
              onClick={onClearCategories}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs transition-colors",
                selectedCategories.length === 0
                  ? "border-foreground bg-foreground font-semibold text-background"
                  : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
              )}
            >
              {copy.allCategories}
            </button>
            {ATTACHMENT_CATEGORIES.map((category) => {
              const active = selectedCategories.includes(category);
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleCategory(category)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors",
                    active
                      ? "border-foreground bg-foreground font-semibold text-background"
                      : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                  )}
                >
                  {copy.categories[category]}
                </button>
              );
            })}
          </div>

          {/* Mount Type pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">{copy.mountTypeLabel}:</span>
            {MOUNT_TYPES.map((mountType) => {
              const active = selectedMountTypes.includes(mountType);
              return (
                <button
                  key={mountType}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleMountType(mountType)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors",
                    active
                      ? "border-foreground bg-foreground font-semibold text-background"
                      : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                  )}
                >
                  {copy.mountTypes[mountType]}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Empty state */}
      {discovery.counts.total === 0 ? (
        <Card className="items-center py-12 text-center">
          <p className="text-lg font-semibold text-foreground">{copy.zeroMatchesTitle}</p>
          <p className="max-w-md text-sm text-muted-foreground">{copy.zeroMatchesHint}</p>
          <Button type="button" variant="default" size="pill" onClick={onResetFilters}>
            {copy.resetFilters}
          </Button>
        </Card>
      ) : (
        /* Grouped L1 -> L2 -> L3 -> L4 results */
        <div className="flex flex-col gap-6">
          {COMPATIBILITY_LEVELS.map((level) => {
            const items = discovery.grouped[level];
            if (items.length === 0) {
              return null;
            }
            return (
              <section key={level} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2.5 border-b border-border pb-2">
                  {renderLevelBadge(level, copy.levels[level], "lg")}
                  <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                    {`(${String(items.length)})`}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {items.map((item) => {
                    const { attachment, evaluation, sameBrand } = item;
                    const attBrand = getBrandBySlug(attachment.brand_slug);
                    const evidence = getEvidenceBadge(evaluation, copy);
                    const localized = formatLocalizedCompatibilityCopy(evaluation, locale, units.unitSystem);
                    const isInspected = inspectedItem?.attachment.slug === attachment.slug;

                    const specMetaParts: string[] = [
                      attBrand?.name ?? attachment.brand_slug,
                      copy.categories[attachment.category],
                    ];
                    if (attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null) {
                      specMetaParts.push(
                        `${String(roundTo(attachment.target_tube_front_mm, 1))}×${String(roundTo(attachment.target_tube_side_mm, 1))} mm`,
                      );
                    }
                    if (attachment.pin_diameter_mm !== null) {
                      specMetaParts.push(
                        `${copy.pinShortLabel} ${units.formatHole(attachment.pin_diameter_mm)}${attachment.pin_count > 1 ? ` ×${String(attachment.pin_count)}` : ""}`,
                      );
                    }
                    if (evaluation.tubeDeltaFrontMm !== null) {
                      specMetaParts.push(`${copy.tubeDeltaLabel} ${units.formatDeltaMm(evaluation.tubeDeltaFrontMm)}`);
                    }

                    const hasShimHighlight = evaluation.recommendedShimMm !== null;
                    const hasDriftHighlight =
                      evaluation.holeSpacingDriftMm !== null && evaluation.holeSpacingDriftMm > 0.1;

                    return (
                      <div
                        key={attachment.slug}
                        className={cn(
                          "flex flex-col gap-2.5 rounded-xl border bg-card p-4 transition-colors",
                          isInspected
                            ? "border-foreground ring-1 ring-foreground/20"
                            : "border-border hover:border-foreground/40",
                        )}
                      >
                        {/* Card header: Real 68x68 product thumbnail + Title + Single L1-L4 badge */}
                        <div className="flex items-start gap-3">
                          <AttachmentThumbnail attachment={attachment} />

                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={translator.path(`/attachments/${attachment.slug}/`)}
                                className="line-clamp-2 text-[15px] leading-5 font-semibold text-foreground underline-offset-4 hover:underline"
                              >
                                {attachment.name}
                              </Link>
                              <div className="flex shrink-0 flex-col items-end gap-0.5">
                                {renderLevelBadge(evaluation.level, copy.levels[evaluation.level])}
                                {evidence.isOverride ? (
                                  <span className="text-[10px] font-medium text-muted-foreground">
                                    {evidence.label}
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            {/* Single high-contrast tabular-nums metadata line (replaces noisy chip soup) */}
                            <p className="text-xs leading-4 text-muted-foreground tabular-nums">
                              {specMetaParts.join(" · ")}
                            </p>

                            {/* Highlight ONLY critical shim or pin-drift engineering value when applicable */}
                            {hasShimHighlight || hasDriftHighlight ? (
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                                {hasShimHighlight ? (
                                  <span className="inline-flex items-center rounded-md bg-status-l2-bg px-1.5 py-0.5 text-[11px] font-semibold text-status-l2-fg">
                                    {`${copy.uhmwShortPrefix} +${String(evaluation.recommendedShimMm)} ${copy.perSideUnit}`}
                                  </span>
                                ) : null}
                                {hasDriftHighlight && evaluation.holeSpacingDriftMm !== null ? (
                                  <span
                                    className={cn(
                                      "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                                      evaluation.holeSpacingDriftMm > 1.5
                                        ? "bg-status-l4-bg text-status-l4-fg"
                                        : "bg-status-l2-bg text-status-l2-fg",
                                    )}
                                  >
                                    {`${copy.driftShortLabel} ${String(roundTo(evaluation.holeSpacingDriftMm, 2))} mm`}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </div>

                        {/* Concise localized explanation & adapter note */}
                        <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{localized.explanation}</p>
                        {localized.adapterNote !== null ? (
                          <div className="rounded-md border border-dashed border-status-l3-stroke/60 bg-status-l3-bg/60 px-2.5 py-1.5 text-xs text-status-l3-fg">
                            {localized.adapterNote}
                          </div>
                        ) : null}

                        {/* Flat-foot gusset note */}
                        {localized.gussetNote !== null ? (
                          <div className="flex items-start gap-1.5 rounded-md border border-status-l2-stroke/50 bg-status-l2-bg/50 px-2.5 py-1.5 text-xs text-status-l2-fg">
                            <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                            <span>{localized.gussetNote}</span>
                          </div>
                        ) : null}

                        {/* MANDATORY UNCOLLAPSIBLE SAFETY WARNING whenever safetyWarningCode !== null */}
                        {evaluation.safetyWarningCode !== null ? (
                          <div
                            role="alert"
                            data-safety-warning={evaluation.safetyWarningCode}
                            className="flex items-start gap-2 rounded-md border border-status-l3-stroke/70 bg-status-l3-bg px-2.5 py-2 text-xs leading-4 text-status-l3-fg"
                          >
                            <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              <strong className="font-semibold">{copy.safetyNoticeHeading}: </strong>
                              {translator.t("compat.safetyWarning")}
                            </span>
                          </div>
                        ) : null}

                        {/* Clean compact footer: Mount metadata + Inspect Diagram + Specs */}
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                          <span className="text-[11px] text-muted-foreground">
                            {`${copy.mountTypes[attachment.mount_type]}${sameBrand ? ` · ${copy.sameBrandBadge}` : ""}`}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant={isInspected ? "default" : "outline"}
                              size="xs"
                              onClick={() => onSelectInspectAttachment(attachment.slug)}
                            >
                              {isInspected ? copy.inspectingNow : copy.inspectCrossSection}
                            </Button>
                            <Button asChild variant="ghost" size="xs">
                              <Link href={translator.path(`/attachments/${attachment.slug}/`)}>
                                {copy.viewAttachmentLink}
                                <ExternalLinkIcon className="size-3" aria-hidden="true" />
                              </Link>
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
