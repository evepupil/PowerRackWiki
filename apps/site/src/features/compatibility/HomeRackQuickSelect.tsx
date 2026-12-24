"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon } from "lucide-react";
import { roundTo, type Locale } from "@powerrack/catalog";

import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui";
import { getAllSeries, getBrandBySlug, getSeriesById } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";

import { getCompatibilityCopy } from "./copy";

export interface HomeRackQuickSelectProps {
  readonly locale: Locale;
}

const POPULAR_SERIES_IDS = [
  "rogue-monster",
  "rep-pr-5000",
  "rogue-monster-lite",
  "rep-pr-4000",
  "titan-x-3",
  "atx-800-series",
  "eleiko-prestera-powder",
] as const;

export function HomeRackQuickSelect({ locale }: HomeRackQuickSelectProps) {
  const router = useRouter();
  const translator = getTranslator(locale);
  const copy = getCompatibilityCopy(locale);
  const allSeries = getAllSeries();

  const [seriesId, setSeriesId] = React.useState<string>("rogue-monster");

  const popularSeries = React.useMemo(
    () =>
      POPULAR_SERIES_IDS.map((id) => getSeriesById(id)).filter(
        (item): item is NonNullable<typeof item> => item !== undefined,
      ),
    [],
  );

  const handleLaunch = () => {
    router.push(`${translator.path("/compatibility/")}?r=${encodeURIComponent(seriesId)}`);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={seriesId} onValueChange={setSeriesId}>
          <SelectTrigger className="w-full min-w-0 flex-1">
            <SelectValue placeholder={copy.quickSelectPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {allSeries.map((s) => {
              const brand = getBrandBySlug(s.brand_slug);
              return (
                <SelectItem key={s.id} value={s.id}>
                  {`${brand?.name ?? s.brand_slug} ${s.name} (${String(roundTo(s.tube_front_mm, 1))}×${String(roundTo(s.tube_side_mm, 1))}mm · ${s.hole_diameter_nominal})`}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        <Button type="button" variant="brand" onClick={handleLaunch} className="shrink-0">
          <span>{copy.quickSelectButton}</span>
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">{copy.quickSelectPopularLabel}</span>
        {popularSeries.map((series) => {
          const brand = getBrandBySlug(series.brand_slug);
          return (
            <Link
              key={series.id}
              href={`${translator.path("/compatibility/")}?r=${encodeURIComponent(series.id)}`}
              className="rounded-full border border-input bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-secondary"
            >
              {`${brand?.name.split(" ")[0] ?? ""} ${series.name}`.trim()}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
