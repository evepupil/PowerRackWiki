"use client";

import Link from "next/link";
import { CheckIcon, PlusIcon, RotateCcwIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { REGIONS, STRUCTURE_TYPES, type Locale, type Region, type StructureType } from "@powerrack/catalog";

import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from "@/components/ui";
import { getAllBrands, getAllModels, getAllSeries, getAllVariants } from "@/lib/data";
import { formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { useUnits } from "@/lib/unit-context";

import { classifyTubeEcosystem, getCatalogCopy, type TubeEcosystemBucket } from "./catalog-copy";
import { RackVisualPlaceholder } from "./RackVisualPlaceholder";

export interface RackCatalogFilterProps {
  readonly locale: Locale;
  readonly initialBrandSlug?: string | undefined;
}

type HoleBucket = "all" | "1_inch" | "5_8_inch" | "11_16_inch" | "21mm" | "17mm";
type SpacingBucket = "all" | "50_8mm" | "50mm" | "westside";
type HeightBucket = "all" | "low" | "mid" | "tall";
type DepthBucket = "all" | "shallow" | "mid" | "deep";

const MAX_COMPARE = 4;

function matchesHoleBucket(holeMm: number, bucket: HoleBucket): boolean {
  switch (bucket) {
    case "all":
      return true;
    case "1_inch":
      return holeMm >= 24.5;
    case "5_8_inch":
      return holeMm >= 15.5 && holeMm <= 16.5;
    case "11_16_inch":
      return holeMm >= 17.2 && holeMm <= 18.2;
    case "21mm":
      return holeMm >= 20.5 && holeMm <= 21.8;
    case "17mm":
      return holeMm >= 16.6 && holeMm <= 17.1;
  }
}

export function RackCatalogFilter({ locale, initialBrandSlug }: RackCatalogFilterProps) {
  const units = useUnits();
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);

  const [query, setQuery] = useState("");
  const [tubeBucket, setTubeBucket] = useState<TubeEcosystemBucket | "all">("all");
  const [holeBucket, setHoleBucket] = useState<HoleBucket>("all");
  const [spacingBucket, setSpacingBucket] = useState<SpacingBucket>("all");
  const [structureType, setStructureType] = useState<StructureType | "all">("all");
  const [heightBucket, setHeightBucket] = useState<HeightBucket>("all");
  const [depthBucket, setDepthBucket] = useState<DepthBucket>("all");
  const [regionFilter, setRegionFilter] = useState<Region | "all">("all");
  const [brandFilter, setBrandFilter] = useState<string>(initialBrandSlug ?? "all");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);

  const brands = getAllBrands();
  const models = getAllModels();
  const allSeries = getAllSeries();
  const allVariants = getAllVariants();

  const enrichedModels = useMemo(() => {
    const brandMap = new Map(brands.map((b) => [b.slug, b]));
    const seriesMap = new Map(allSeries.map((s) => [s.id, s]));
    const variantsMap = new Map<string, typeof allVariants extends readonly (infer T)[] ? T[] : never>();

    for (const v of allVariants) {
      const list = variantsMap.get(v.model_slug);
      if (list !== undefined) {
        list.push(v);
      } else {
        variantsMap.set(v.model_slug, [v]);
      }
    }

    return models.flatMap((model) => {
      const brand = brandMap.get(model.brand_slug);
      const series = seriesMap.get(model.series_id);
      if (brand === undefined || series === undefined) {
        return [];
      }
      const variants = variantsMap.get(model.slug) ?? [];
      const heights = variants.map((v) => v.height_mm);
      const depths = variants.map((v) => v.depth_mm);
      const minHeightMm = heights.length > 0 ? Math.min(...heights) : null;
      const maxHeightMm = heights.length > 0 ? Math.max(...heights) : null;
      const minDepthMm = depths.length > 0 ? Math.min(...depths) : null;
      const maxDepthMm = depths.length > 0 ? Math.max(...depths) : null;

      return [
        {
          model,
          brand,
          series,
          variants,
          tubeBucket: classifyTubeEcosystem(series.tube_front_mm, series.tube_side_mm),
          minHeightMm,
          maxHeightMm,
          minDepthMm,
          maxDepthMm,
          priceRange: formatMsrpRange(variants, locale),
        },
      ];
    });
  }, [allSeries, allVariants, brands, locale, models]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedModels.filter((item) => {
      if (q.length > 0) {
        const hay =
          `${item.brand.name} ${item.series.name} ${item.model.name} ${item.series.tube_width_nominal}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (brandFilter !== "all" && item.brand.slug !== brandFilter) return false;
      if (tubeBucket !== "all" && item.tubeBucket !== tubeBucket) return false;
      if (!matchesHoleBucket(item.series.hole_diameter_mm, holeBucket)) return false;
      if (spacingBucket === "50_8mm" && Math.abs(item.series.hole_spacing_main_mm - 50.8) > 0.3) return false;
      if (spacingBucket === "50mm" && Math.abs(item.series.hole_spacing_main_mm - 50) > 0.3) return false;
      if (spacingBucket === "westside" && item.series.hole_spacing_bench_mm === null) return false;
      if (structureType !== "all" && item.model.structure_type !== structureType) return false;
      if (regionFilter !== "all" && !item.brand.regions.includes(regionFilter)) return false;

      if (heightBucket !== "all") {
        if (item.variants.length === 0) return false;
        const ok = item.variants.some((v) => {
          if (heightBucket === "low") return v.height_mm <= 2085;
          if (heightBucket === "mid") return v.height_mm > 2085 && v.height_mm <= 2370;
          return v.height_mm > 2370;
        });
        if (!ok) return false;
      }

      if (depthBucket !== "all") {
        if (item.variants.length === 0) return false;
        const ok = item.variants.some((v) => {
          if (depthBucket === "shallow") return v.depth_mm <= 620;
          if (depthBucket === "mid") return v.depth_mm > 620 && v.depth_mm <= 820;
          return v.depth_mm > 820;
        });
        if (!ok) return false;
      }

      return true;
    });
  }, [
    brandFilter,
    depthBucket,
    enrichedModels,
    heightBucket,
    holeBucket,
    query,
    regionFilter,
    spacingBucket,
    structureType,
    tubeBucket,
  ]);

  const activeFilters = useMemo(() => {
    const pills: { readonly key: string; readonly label: string; readonly clear: () => void }[] = [];
    if (query.trim().length > 0) {
      pills.push({ key: "q", label: `${copy.common.clearSearch}: "${query.trim()}"`, clear: () => setQuery("") });
    }
    if (tubeBucket !== "all") {
      pills.push({ key: "tube", label: `${copy.filters.tubeEcosystem}`, clear: () => setTubeBucket("all") });
    }
    if (holeBucket !== "all") {
      pills.push({ key: "hole", label: `${copy.filters.holeDiameter}`, clear: () => setHoleBucket("all") });
    }
    if (spacingBucket !== "all") {
      pills.push({ key: "spacing", label: `${copy.filters.holeSpacing}`, clear: () => setSpacingBucket("all") });
    }
    if (structureType !== "all") {
      pills.push({
        key: "struct",
        label: copy.structureTypes[structureType],
        clear: () => setStructureType("all"),
      });
    }
    if (heightBucket !== "all") {
      pills.push({ key: "height", label: copy.filters.heightBucket, clear: () => setHeightBucket("all") });
    }
    if (depthBucket !== "all") {
      pills.push({ key: "depth", label: copy.filters.depthBucket, clear: () => setDepthBucket("all") });
    }
    if (regionFilter !== "all") {
      pills.push({
        key: "region",
        label: `${copy.filters.region}: ${regionFilter}`,
        clear: () => setRegionFilter("all"),
      });
    }
    if (brandFilter !== "all") {
      const bName = brands.find((b) => b.slug === brandFilter)?.name ?? brandFilter;
      pills.push({ key: "brand", label: `${copy.filters.brand}: ${bName}`, clear: () => setBrandFilter("all") });
    }
    return pills;
  }, [
    brandFilter,
    brands,
    copy.common.clearSearch,
    copy.filters.brand,
    copy.filters.depthBucket,
    copy.filters.heightBucket,
    copy.filters.holeDiameter,
    copy.filters.holeSpacing,
    copy.filters.region,
    copy.filters.tubeEcosystem,
    copy.structureTypes,
    depthBucket,
    heightBucket,
    holeBucket,
    query,
    regionFilter,
    spacingBucket,
    structureType,
    tubeBucket,
  ]);

  const resetAll = () => {
    setQuery("");
    setTubeBucket("all");
    setHoleBucket("all");
    setSpacingBucket("all");
    setStructureType("all");
    setHeightBucket("all");
    setDepthBucket("all");
    setRegionFilter("all");
    setBrandFilter("all");
  };

  const toggleCompare = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((item) => item !== slug);
      }
      if (prev.length >= MAX_COMPARE) {
        return prev;
      }
      return [...prev, slug];
    });
  };

  const selectedItems = useMemo(
    () => selectedSlugs.flatMap((slug) => enrichedModels.filter((item) => item.model.slug === slug)),
    [enrichedModels, selectedSlugs],
  );

  const tubeOptions: readonly { readonly value: TubeEcosystemBucket | "all"; readonly label: string }[] = [
    { value: "all", label: copy.common.all },
    { value: "true_3x3", label: copy.filters.tubeTrue3x3 },
    { value: "metric_75", label: copy.filters.tubeMetric75 },
    { value: "german_80", label: copy.filters.tubeGerman80 },
    { value: "swedish_70", label: copy.filters.tubeSwedish70 },
    { value: "rect_2x3", label: copy.filters.tube2x3 },
    { value: "small_2x2", label: copy.filters.tube2x2 },
  ];

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <Card className="py-4">
        <CardContent className="space-y-3.5 px-4 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.common.searchPlaceholderRacks}
                aria-label={copy.common.searchPlaceholderRacks}
                className="pl-9"
              />
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
                {copy.filters.showingResults}{" "}
                <strong className="text-foreground">
                  {String(filtered.length)} / {String(enrichedModels.length)}
                </strong>
              </span>
              {activeFilters.length > 0 ? (
                <Button type="button" variant="ghost" size="sm" onClick={resetAll}>
                  <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                  <span>{copy.common.resetFilters}</span>
                </Button>
              ) : null}
            </div>
          </div>

          {/* Tube ecosystem quick pills */}
          <div className="flex flex-wrap gap-1.5">
            {tubeOptions.map((opt) => {
              const active = tubeBucket === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTubeBucket(opt.value)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs leading-4 font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background font-semibold"
                      : "border-input bg-card text-foreground hover:border-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Granular dropdown filters */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <Select value={holeBucket} onValueChange={(v) => setHoleBucket(v as HoleBucket)}>
              <SelectTrigger size="sm" aria-label={copy.filters.holeDiameter}>
                <SelectValue placeholder={copy.filters.holeDiameter} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.holeDiameter}: {copy.common.all}
                </SelectItem>
                <SelectItem value="1_inch">1&quot; (25.4 / 26 mm)</SelectItem>
                <SelectItem value="5_8_inch">5/8&quot; (15.9 / 16 mm)</SelectItem>
                <SelectItem value="11_16_inch">11/16&quot; (17.5 mm)</SelectItem>
                <SelectItem value="21mm">21 mm (ATX)</SelectItem>
                <SelectItem value="17mm">17 mm (Strength Shop)</SelectItem>
              </SelectContent>
            </Select>

            <Select value={spacingBucket} onValueChange={(v) => setSpacingBucket(v as SpacingBucket)}>
              <SelectTrigger size="sm" aria-label={copy.filters.holeSpacing}>
                <SelectValue placeholder={copy.filters.holeSpacing} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.holeSpacing}: {copy.common.all}
                </SelectItem>
                <SelectItem value="50_8mm">2&quot; (50.8 mm)</SelectItem>
                <SelectItem value="50mm">50.0 mm</SelectItem>
                <SelectItem value="westside">{copy.filters.westsideBench}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={structureType} onValueChange={(v) => setStructureType(v as StructureType | "all")}>
              <SelectTrigger size="sm" aria-label={copy.filters.structureType}>
                <SelectValue placeholder={copy.filters.structureType} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.structureType}: {copy.common.all}
                </SelectItem>
                {STRUCTURE_TYPES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {copy.structureTypes[st]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={heightBucket} onValueChange={(v) => setHeightBucket(v as HeightBucket)}>
              <SelectTrigger size="sm" aria-label={copy.filters.heightBucket}>
                <SelectValue placeholder={copy.filters.heightBucket} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.heightBucket}: {copy.common.all}
                </SelectItem>
                <SelectItem value="low">{copy.filters.heightLow}</SelectItem>
                <SelectItem value="mid">{copy.filters.heightMid}</SelectItem>
                <SelectItem value="tall">{copy.filters.heightTall}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={depthBucket} onValueChange={(v) => setDepthBucket(v as DepthBucket)}>
              <SelectTrigger size="sm" aria-label={copy.filters.depthBucket}>
                <SelectValue placeholder={copy.filters.depthBucket} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.depthBucket}: {copy.common.all}
                </SelectItem>
                <SelectItem value="shallow">{copy.filters.depthShallow}</SelectItem>
                <SelectItem value="mid">{copy.filters.depthMid}</SelectItem>
                <SelectItem value="deep">{copy.filters.depthDeep}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={brandFilter} onValueChange={setBrandFilter}>
              <SelectTrigger size="sm" aria-label={copy.filters.brand}>
                <SelectValue placeholder={copy.filters.brand} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.brand}: {copy.common.all}
                </SelectItem>
                {brands.map((brand) => (
                  <SelectItem key={brand.slug} value={brand.slug}>
                    {brand.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Region pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs">
            <span className="mr-1 text-muted-foreground">{copy.filters.region}:</span>
            {(["all", ...REGIONS] as const).map((reg) => {
              const active = regionFilter === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                  )}
                >
                  {reg === "all" ? copy.common.all : reg}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <Card className="py-10 text-center">
          <CardContent className="mx-auto max-w-md space-y-4">
            <p className="text-2xl leading-8 font-bold text-foreground tabular-nums">{copy.common.noMatchesTitle}</p>
            <p className="text-sm leading-5 text-muted-foreground">{copy.common.noMatchesHint}</p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {activeFilters.map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={pill.clear}
                  className="inline-flex items-center gap-1.5 rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-muted"
                >
                  <span>{pill.label}</span>
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              ))}
              <Button type="button" variant="brand" size="sm" onClick={resetAll}>
                {copy.common.clearAllFilters}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Results Grid */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const isSelected = selectedSlugs.includes(item.model.slug);
            const compareDisabled = !isSelected && selectedSlugs.length >= MAX_COMPARE;
            const detailHref = translator.path(`/racks/${item.model.slug}/`);
            const tubeTag = `${String(item.series.tube_front_mm)}×${String(item.series.tube_side_mm)} mm · Ø${String(item.series.hole_diameter_mm)}`;

            return (
              <Card
                key={item.model.slug}
                className={cn(
                  "group/card flex flex-col justify-between overflow-hidden py-0 transition-colors",
                  isSelected && "border-foreground ring-1 ring-foreground",
                )}
              >
                <div className="p-4">
                  <Link href={detailHref} className="block">
                    <RackVisualPlaceholder
                      kind="rack"
                      structureType={item.model.structure_type}
                      imagePublicPath={item.model.image_public_path}
                      imageAlt={item.model.image_alt ?? `${item.brand.name} ${item.model.name}`}
                      dimensionTag={tubeTag}
                    />
                  </Link>

                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <Link
                        href={translator.path(`/brands/${item.brand.slug}/`)}
                        className="font-medium hover:text-foreground"
                      >
                        {item.brand.name}
                      </Link>
                      <span>{copy.structureTypes[item.model.structure_type]}</span>
                    </div>

                    <Link href={detailHref} className="block">
                      <h3 className="line-clamp-2 text-[15px] leading-[22px] font-semibold text-foreground group-hover/card:underline">
                        {item.model.name}
                      </h3>
                    </Link>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <Badge variant="secondary" className="font-mono text-[11px] tabular-nums">
                        {units.formatTube(
                          item.series.tube_front_mm,
                          item.series.tube_side_mm,
                          item.series.tube_width_nominal,
                        )}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                        Ø {units.formatHole(item.series.hole_diameter_mm)}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                        {units.formatHoleSpacing(item.series.hole_spacing_main_mm, item.series.hole_spacing_bench_mm)}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border bg-secondary/20 px-4 py-2.5">
                  <div className="min-w-0">
                    {item.priceRange !== null ? (
                      <p className="truncate text-sm font-bold text-foreground tabular-nums">{item.priceRange}</p>
                    ) : (
                      <p className="truncate text-xs text-muted-foreground">{copy.variants.msrpNotListed}</p>
                    )}
                    {item.minHeightMm !== null && item.maxHeightMm !== null ? (
                      <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                        H:{" "}
                        {item.minHeightMm === item.maxHeightMm
                          ? units.formatHeight(item.minHeightMm, { compact: true })
                          : `${units.formatHeight(item.minHeightMm, { compact: true })} – ${units.formatHeight(item.maxHeightMm, { compact: true })}`}
                      </p>
                    ) : null}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    disabled={compareDisabled}
                    title={compareDisabled ? copy.filters.compareLimitReached : undefined}
                    onClick={() => toggleCompare(item.model.slug)}
                  >
                    {isSelected ? (
                      <>
                        <CheckIcon className="size-3.5" aria-hidden="true" />
                        <span>{copy.filters.selectedForCompare}</span>
                      </>
                    ) : (
                      <>
                        <PlusIcon className="size-3.5" aria-hidden="true" />
                        <span>{copy.filters.addToCompare}</span>
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Sticky Bottom Compare Bar */}
      {selectedItems.length > 0 ? (
        <div className="sticky bottom-3 z-30 mx-auto max-w-[1280px]">
          <div className="flex flex-col gap-3 rounded-xl border border-foreground/20 bg-card/98 p-3.5 shadow-float backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground tabular-nums">
                {copy.filters.compareBarTitle} ({String(selectedItems.length)}/{String(MAX_COMPARE)}):
              </span>
              {selectedItems.map((item) => (
                <span
                  key={item.model.slug}
                  className="inline-flex max-w-[200px] items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-foreground"
                >
                  <span className="truncate">{item.model.name}</span>
                  <button
                    type="button"
                    aria-label={`${copy.compare.remove} ${item.model.name}`}
                    onClick={() => toggleCompare(item.model.slug)}
                    className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedSlugs([])}>
                {copy.filters.clearCompare}
              </Button>
              <Button asChild size="sm" variant="brand">
                <Link href={`${translator.path("/compare/")}?items=${encodeURIComponent(selectedSlugs.join(","))}`}>
                  {copy.filters.compareNow} ({String(selectedItems.length)})
                </Link>
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
