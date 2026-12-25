"use client";

import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, CheckCircle2Icon, WrenchIcon, XCircleIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CompatibilityLevel, Locale } from "@powerrack/catalog";
import { compareRacks } from "@powerrack/rack-core/compatibility";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import {
  getAllAttachments,
  getAllBrands,
  getAllCompatibilityOverrides,
  getAllModels,
  getAllSeries,
  getAllVariants,
} from "@/lib/catalog-data";
import { extractMsrpRangeData, formatMsrpRange } from "@/lib/format";
import { useTranslator } from "@/lib/i18n-context";

import { getCatalogCopy, getCompatBadgeVariant } from "./catalog-copy";
import { CompareTable, type ComparableRackColumn } from "./CompareTable";
import { RegionBuyCard } from "./RegionBuyCard";

export interface DynamicCompareClientProps {
  readonly locale: Locale;
  readonly initialSlugs?: readonly string[] | undefined;
}

function CompatIcon({ level }: { readonly level: CompatibilityLevel }) {
  switch (level) {
    case "L1_exact_fit":
      return <CheckCircle2Icon className="size-3.5" aria-hidden="true" />;
    case "L2_minor_play":
      return <AlertTriangleIcon className="size-3.5" aria-hidden="true" />;
    case "L3_adapter_required":
      return <WrenchIcon className="size-3.5" aria-hidden="true" />;
    case "L4_incompatible":
      return <XCircleIcon className="size-3.5" aria-hidden="true" />;
  }
}

export function DynamicCompareClient({ locale, initialSlugs }: DynamicCompareClientProps) {
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);

  const allModels = getAllModels();
  const allBrands = getAllBrands();
  const allSeries = getAllSeries();
  const allVariants = getAllVariants();

  const defaultPair = useMemo(() => {
    const preferred = ["rogue-rm-4", "rep-pr-5000-4-post"];
    const valid = preferred.filter((slug) => allModels.some((m) => m.slug === slug));
    if (valid.length >= 2) return valid;
    return allModels.slice(0, 2).map((m) => m.slug);
  }, [allModels]);

  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    initialSlugs !== undefined && initialSlugs.length > 0 ? [...initialSlugs.slice(0, 4)] : defaultPair,
  );
  const [addValue, setAddValue] = useState<string>("");

  // Read `?items=slug1,slug2` from browser URL on mount without breaking static export
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const rawItems = params.get("items");
    if (rawItems !== null && rawItems.trim().length > 0) {
      const parsed = rawItems
        .split(",")
        .map((s) => s.trim())
        .filter(
          (slug, idx, arr) => slug.length > 0 && arr.indexOf(slug) === idx && allModels.some((m) => m.slug === slug),
        )
        .slice(0, 4);
      if (parsed.length > 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- One-time hydration from static URL query params
        setSelectedSlugs(parsed);
      }
    }
  }, [allModels]);

  // Keep URL synced when user changes compared racks
  useEffect(() => {
    if (typeof window === "undefined" || selectedSlugs.length === 0) return;
    const url = new URL(window.location.href);
    url.searchParams.set("items", selectedSlugs.join(","));
    window.history.replaceState({}, "", url.toString());
  }, [selectedSlugs]);

  const columns = useMemo<ComparableRackColumn[]>(() => {
    const brandMap = new Map(allBrands.map((b) => [b.slug, b]));
    const seriesMap = new Map(allSeries.map((s) => [s.id, s]));
    const result: ComparableRackColumn[] = [];
    for (const slug of selectedSlugs) {
      const model = allModels.find((m) => m.slug === slug);
      if (model === undefined) continue;
      const brand = brandMap.get(model.brand_slug);
      const series = seriesMap.get(model.series_id);
      if (brand === undefined || series === undefined) continue;
      const variants = allVariants.filter((v) => v.model_slug === model.slug);
      result.push({ model, brand, series, variants });
    }
    return result;
  }, [allBrands, allModels, allSeries, allVariants, selectedSlugs]);

  const pairwiseDiff = useMemo(() => {
    const first = columns[0];
    const second = columns[1];
    if (first === undefined || second === undefined) {
      return null;
    }
    return compareRacks(
      { label: `${first.brand.name} ${first.model.name}`, series: first.series, model: first.model },
      { label: `${second.brand.name} ${second.model.name}`, series: second.series, model: second.model },
      { attachments: getAllAttachments(), overrides: getAllCompatibilityOverrides() },
    );
  }, [columns]);

  const availableToAdd = useMemo(
    () => allModels.filter((m) => !selectedSlugs.includes(m.slug)),
    [allModels, selectedSlugs],
  );

  const handleAdd = (slug: string) => {
    if (slug.length === 0 || selectedSlugs.includes(slug) || selectedSlugs.length >= 4) return;
    setSelectedSlugs((prev) => [...prev, slug]);
    setAddValue("");
  };

  const handleRemove = (slug: string) => {
    setSelectedSlugs((prev) => prev.filter((item) => item !== slug));
  };

  const probeLabel = (
    probeType: "single_pin_j_cup" | "dual_pin_spotter_4_hole" | "single_pin_accessory" | "crossmember_span",
  ): string => {
    switch (probeType) {
      case "single_pin_j_cup":
        return copy.compare.probeSingleJcup;
      case "dual_pin_spotter_4_hole":
        return copy.compare.probeDualSpotter;
      case "single_pin_accessory":
        return copy.compare.probeSingleAcc;
      case "crossmember_span":
        return copy.compare.probeCrossmember;
    }
  };

  return (
    <div className="space-y-6">
      {/* Rack selector toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-muted-foreground">{copy.compare.selectRacks}</p>
          <div className="flex flex-wrap gap-2">
            {columns.map((col) => (
              <span
                key={col.model.slug}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 py-1 pr-2 pl-3 text-xs font-medium text-foreground"
              >
                <span className="max-w-[180px] truncate">{col.model.name}</span>
                <button
                  type="button"
                  aria-label={`${copy.compare.remove} ${col.model.name}`}
                  onClick={() => handleRemove(col.model.slug)}
                  className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {selectedSlugs.length < 4 ? (
          <div className="w-full sm:w-[280px]">
            <Select value={addValue} onValueChange={handleAdd}>
              <SelectTrigger aria-label={copy.compare.addRackPlaceholder} className="rounded-full bg-card">
                <SelectValue placeholder={copy.compare.addRackPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {availableToAdd.map((m) => (
                  <SelectItem key={m.slug} value={m.slug}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      {columns.length < 2 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          {copy.compare.needTwoRacks}
        </div>
      ) : (
        <>
          <CompareTable locale={locale} items={columns} onRemove={handleRemove} />

          {/* Directional Tolerance Analysis (First vs Second selected rack) */}
          {pairwiseDiff !== null ? (
            <Card className="rounded-2xl border-border py-5 shadow-none">
              <CardHeader className="px-4 pb-0 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
                      {copy.compare.directionalTitle}
                    </CardTitle>
                    <CardDescription className="mt-0.5 text-xs">
                      {pairwiseDiff.leftLabel} ⇄ {pairwiseDiff.rightLabel} · {copy.compare.directionalSub}
                    </CardDescription>
                  </div>
                  <Button asChild size="sm" variant="outline" className="rounded-full">
                    <Link
                      href={`${translator.path("/compatibility/")}?mode=diff&left=${encodeURIComponent(pairwiseDiff.leftSeries.id)}&right=${encodeURIComponent(pairwiseDiff.rightSeries.id)}`}
                    >
                      <span>{copy.compare.openInMatrix}</span>
                      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>

                <div className="mt-3">
                  {pairwiseDiff.isDirectionallyAsymmetric ? (
                    <Badge variant="warn" className="whitespace-normal">
                      <AlertTriangleIcon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{copy.compare.asymmetricWarning}</span>
                    </Badge>
                  ) : (
                    <Badge variant="l1" className="whitespace-normal">
                      <CheckCircle2Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{copy.compare.symmetricNote}</span>
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardContent className="mt-4 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-6">
                {pairwiseDiff.syntheticProbes.map((probe) => (
                  <div key={probe.probeType} className="rounded-xl border border-border bg-secondary/20 p-3.5">
                    <p className="text-sm font-semibold text-foreground">{probeLabel(probe.probeType)}</p>
                    <div className="mt-2.5 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
                        <span className="text-muted-foreground">{copy.compare.directionAToB}</span>
                        <Badge variant={getCompatBadgeVariant(probe.leftOnRight.level)}>
                          <CompatIcon level={probe.leftOnRight.level} />
                          <span>{translator.t(`compat.level.${probe.leftOnRight.level}`)}</span>
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
                        <span className="text-muted-foreground">{copy.compare.directionBToA}</span>
                        <Badge variant={getCompatBadgeVariant(probe.rightOnLeft.level)}>
                          <CompatIcon level={probe.rightOnLeft.level} />
                          <span>{translator.t(`compat.level.${probe.rightOnLeft.level}`)}</span>
                        </Badge>
                      </div>
                      {probe.leftOnRight.recommendedShimMm !== null || probe.rightOnLeft.recommendedShimMm !== null ? (
                        <p className="font-mono text-[11px] text-status-warn-fg tabular-nums">
                          {copy.compare.shimHint}:{" "}
                          {String(probe.leftOnRight.recommendedShimMm ?? probe.rightOnLeft.recommendedShimMm)} mm
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Regional buy cards for each compared rack */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {columns.map((col) => {
              const firstVariant = col.variants[0];
              return (
                <RegionBuyCard
                  key={col.model.slug}
                  locale={locale}
                  brand={col.brand}
                  productName={col.model.name}
                  productUrl={firstVariant?.product_url ?? col.model.source_url}
                  priceLabel={formatMsrpRange(col.variants, locale)}
                  priceRangeData={extractMsrpRangeData(col.variants)}
                  verifiedAt={col.model.last_verified_at}
                  availableRegions={col.brand.regions}
                  compact
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
