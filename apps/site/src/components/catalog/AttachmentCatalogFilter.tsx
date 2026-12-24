"use client";

import Link from "next/link";
import { RotateCcwIcon, SearchIcon, ShieldAlertIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import {
  ATTACHMENT_CATEGORIES,
  MOUNT_TYPES,
  REGIONS,
  type AttachmentCategory,
  type Locale,
  type MountType,
  type Region,
} from "@powerrack/catalog";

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
import { getAllAttachments, getAllBrands } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { useUnits } from "@/lib/unit-context";

import { classifyTubeEcosystem, getCatalogCopy, type TubeEcosystemBucket } from "./catalog-copy";
import { RackVisualPlaceholder } from "./RackVisualPlaceholder";

export interface AttachmentCatalogFilterProps {
  readonly locale: Locale;
  readonly initialBrandSlug?: string | undefined;
}

type PinBucket = "all" | "1_inch" | "5_8_inch" | "11_16_inch" | "21mm" | "17mm";

function matchesPin(pinMm: number | null, bucket: PinBucket): boolean {
  if (bucket === "all") return true;
  if (pinMm === null) return false;
  switch (bucket) {
    case "1_inch":
      return pinMm >= 24.5;
    case "5_8_inch":
      return pinMm >= 15.4 && pinMm <= 16.4;
    case "11_16_inch":
      return pinMm >= 17.2 && pinMm <= 18.2;
    case "21mm":
      return pinMm >= 19.5 && pinMm <= 21.5;
    case "17mm":
      return pinMm >= 16.5 && pinMm <= 17.1;
  }
}

export function AttachmentCatalogFilter({ locale, initialBrandSlug }: AttachmentCatalogFilterProps) {
  const units = useUnits();
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AttachmentCategory | "all">("all");
  const [mountType, setMountType] = useState<MountType | "all">("all");
  const [tubeBucket, setTubeBucket] = useState<TubeEcosystemBucket | "all">("all");
  const [pinBucket, setPinBucket] = useState<PinBucket>("all");
  const [regionFilter, setRegionFilter] = useState<Region | "all">("all");
  const [brandFilter, setBrandFilter] = useState<string>(initialBrandSlug ?? "all");
  const [safetyOnly, setSafetyOnly] = useState(false);

  const brands = getAllBrands();
  const attachments = getAllAttachments();

  const brandMap = useMemo(() => new Map(brands.map((b) => [b.slug, b])), [brands]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attachments.filter((att) => {
      const brand = brandMap.get(att.brand_slug);
      if (q.length > 0) {
        const hay = `${brand?.name ?? ""} ${att.name} ${att.slug} ${att.target_tube_nominal ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category !== "all" && att.category !== category) return false;
      if (mountType !== "all" && att.mount_type !== mountType) return false;
      if (brandFilter !== "all" && att.brand_slug !== brandFilter) return false;
      if (regionFilter !== "all" && !att.regions.includes(regionFilter)) return false;
      if (safetyOnly && !att.is_safety_critical) return false;
      if (!matchesPin(att.pin_diameter_mm, pinBucket)) return false;
      if (tubeBucket !== "all") {
        if (att.target_tube_front_mm === null || att.target_tube_side_mm === null) return false;
        if (classifyTubeEcosystem(att.target_tube_front_mm, att.target_tube_side_mm) !== tubeBucket) return false;
      }
      return true;
    });
  }, [attachments, brandFilter, brandMap, category, mountType, pinBucket, query, regionFilter, safetyOnly, tubeBucket]);

  const activeFilters = useMemo(() => {
    const pills: { readonly key: string; readonly label: string; readonly clear: () => void }[] = [];
    if (query.trim().length > 0) {
      pills.push({ key: "q", label: `${copy.common.clearSearch}: "${query.trim()}"`, clear: () => setQuery("") });
    }
    if (category !== "all") {
      pills.push({ key: "cat", label: copy.attachmentCategories[category], clear: () => setCategory("all") });
    }
    if (mountType !== "all") {
      pills.push({ key: "mount", label: copy.mountTypes[mountType], clear: () => setMountType("all") });
    }
    if (tubeBucket !== "all") {
      pills.push({ key: "tube", label: copy.filters.tubeEcosystem, clear: () => setTubeBucket("all") });
    }
    if (pinBucket !== "all") {
      pills.push({ key: "pin", label: copy.spec.pinDiameter, clear: () => setPinBucket("all") });
    }
    if (regionFilter !== "all") {
      pills.push({ key: "reg", label: `${copy.filters.region}: ${regionFilter}`, clear: () => setRegionFilter("all") });
    }
    if (brandFilter !== "all") {
      pills.push({
        key: "brand",
        label: `${copy.filters.brand}: ${brandMap.get(brandFilter)?.name ?? brandFilter}`,
        clear: () => setBrandFilter("all"),
      });
    }
    if (safetyOnly) {
      pills.push({ key: "safety", label: copy.filters.safetyOnly, clear: () => setSafetyOnly(false) });
    }
    return pills;
  }, [
    brandFilter,
    brandMap,
    category,
    copy.attachmentCategories,
    copy.common.clearSearch,
    copy.filters.brand,
    copy.filters.region,
    copy.filters.safetyOnly,
    copy.filters.tubeEcosystem,
    copy.mountTypes,
    copy.spec.pinDiameter,
    mountType,
    pinBucket,
    query,
    regionFilter,
    safetyOnly,
    tubeBucket,
  ]);

  const resetAll = () => {
    setQuery("");
    setCategory("all");
    setMountType("all");
    setTubeBucket("all");
    setPinBucket("all");
    setRegionFilter("all");
    setBrandFilter("all");
    setSafetyOnly(false);
  };

  return (
    <div className="space-y-5">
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
                placeholder={copy.common.searchPlaceholderAttachments}
                aria-label={copy.common.searchPlaceholderAttachments}
                className="pl-9"
              />
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
                {copy.filters.showingResults}{" "}
                <strong className="text-foreground">
                  {String(filtered.length)} / {String(attachments.length)}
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

          {/* 8 Category pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={cn(
                "rounded-full border px-3 py-1 text-xs leading-4 font-medium transition-colors",
                category === "all"
                  ? "border-foreground bg-foreground text-background font-semibold"
                  : "border-input bg-card text-foreground hover:border-foreground",
              )}
            >
              {copy.common.all}
            </button>
            {ATTACHMENT_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs leading-4 font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background font-semibold"
                      : "border-input bg-card text-foreground hover:border-foreground",
                  )}
                >
                  {copy.attachmentCategories[cat]}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            <Select value={tubeBucket} onValueChange={(v) => setTubeBucket(v as TubeEcosystemBucket | "all")}>
              <SelectTrigger size="sm" aria-label={copy.filters.tubeEcosystem}>
                <SelectValue placeholder={copy.filters.tubeEcosystem} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.tubeEcosystem}: {copy.common.all}
                </SelectItem>
                <SelectItem value="true_3x3">{copy.filters.tubeTrue3x3}</SelectItem>
                <SelectItem value="metric_75">{copy.filters.tubeMetric75}</SelectItem>
                <SelectItem value="german_80">{copy.filters.tubeGerman80}</SelectItem>
                <SelectItem value="swedish_70">{copy.filters.tubeSwedish70}</SelectItem>
                <SelectItem value="rect_2x3">{copy.filters.tube2x3}</SelectItem>
                <SelectItem value="small_2x2">{copy.filters.tube2x2}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={pinBucket} onValueChange={(v) => setPinBucket(v as PinBucket)}>
              <SelectTrigger size="sm" aria-label={copy.spec.pinDiameter}>
                <SelectValue placeholder={copy.spec.pinDiameter} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.spec.pinDiameter}: {copy.common.all}
                </SelectItem>
                <SelectItem value="1_inch">1&quot; (25.4 mm)</SelectItem>
                <SelectItem value="5_8_inch">5/8&quot; (15.9 / 16 mm)</SelectItem>
                <SelectItem value="11_16_inch">11/16&quot; (17.5 mm)</SelectItem>
                <SelectItem value="21mm">20 / 21 mm (ATX)</SelectItem>
                <SelectItem value="17mm">17 mm</SelectItem>
              </SelectContent>
            </Select>

            <Select value={mountType} onValueChange={(v) => setMountType(v as MountType | "all")}>
              <SelectTrigger size="sm" aria-label={copy.filters.mountType}>
                <SelectValue placeholder={copy.filters.mountType} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.mountType}: {copy.common.all}
                </SelectItem>
                {MOUNT_TYPES.map((mt) => (
                  <SelectItem key={mt} value={mt}>
                    {copy.mountTypes[mt]}
                  </SelectItem>
                ))}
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
                {brands.map((b) => (
                  <SelectItem key={b.slug} value={b.slug}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={regionFilter} onValueChange={(v) => setRegionFilter(v as Region | "all")}>
              <SelectTrigger size="sm" aria-label={copy.filters.region}>
                <SelectValue placeholder={copy.filters.region} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {copy.filters.region}: {copy.common.all}
                </SelectItem>
                {REGIONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setSafetyOnly((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                safetyOnly
                  ? "border-status-warn-stroke bg-status-warn-bg text-status-warn-fg"
                  : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
              )}
            >
              <ShieldAlertIcon className="size-3.5" aria-hidden="true" />
              <span>{copy.filters.safetyOnly}</span>
            </button>
          </div>
        </CardContent>
      </Card>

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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((att) => {
            const brand = brandMap.get(att.brand_slug);
            const detailHref = translator.path(`/attachments/${att.slug}/`);
            const priceText = units.formatPrice(att.msrp_cents, att.currency);
            const dimTag =
              att.target_tube_front_mm !== null && att.target_tube_side_mm !== null
                ? `${String(att.target_tube_front_mm)}×${String(att.target_tube_side_mm)} mm`
                : att.pin_diameter_mm !== null
                  ? `Ø ${String(att.pin_diameter_mm)} mm`
                  : undefined;

            return (
              <Card key={att.slug} className="group/card flex flex-col justify-between overflow-hidden py-0">
                <div className="p-4">
                  <Link href={detailHref} className="block">
                    <RackVisualPlaceholder
                      kind="attachment"
                      attachmentCategory={att.category}
                      imagePublicPath={att.image_public_path}
                      imageAlt={att.image_alt ?? `${brand?.name ?? ""} ${att.name}`}
                      dimensionTag={dimTag}
                    />
                  </Link>

                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <Link
                        href={translator.path(`/brands/${att.brand_slug}/`)}
                        className="font-medium hover:text-foreground"
                      >
                        {brand?.name ?? att.brand_slug}
                      </Link>
                      <span>{copy.attachmentCategories[att.category]}</span>
                    </div>

                    <Link href={detailHref} className="block">
                      <h3 className="line-clamp-2 text-[15px] leading-[22px] font-semibold text-foreground group-hover/card:underline">
                        {att.name}
                      </h3>
                    </Link>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <Badge variant="secondary" className="text-[11px]">
                        {copy.mountTypes[att.mount_type]}
                      </Badge>
                      {att.pin_diameter_mm !== null ? (
                        <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                          Ø {units.formatHole(att.pin_diameter_mm)}
                        </Badge>
                      ) : null}
                      {att.is_safety_critical ? (
                        <Badge variant="warn" className="text-[10px]">
                          {copy.common.safetyCritical}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border bg-secondary/20 px-4 py-2.5">
                  <p className="text-sm font-bold text-foreground tabular-nums">
                    {priceText ?? copy.variants.msrpNotListed}
                  </p>
                  <Button asChild size="sm" variant="outline">
                    <Link href={detailHref}>{copy.common.viewSpecs}</Link>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
