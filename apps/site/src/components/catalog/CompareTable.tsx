"use client";

import Link from "next/link";
import { XIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { Brand, Locale, RackModel, RackSeries, RackVariant } from "@powerrack/catalog";

import { Card, CardContent, CardHeader, CardTitle, cn } from "@/components/ui";
import { formatMsrpRange } from "@/lib/format";
import { useTranslator } from "@/lib/i18n-context";
import { useUnits } from "@/lib/unit-context";

import { getCatalogCopy } from "./catalog-copy";
import { ProductTile, resolveProductImage } from "./ProductTile";

export interface ComparableRackColumn {
  readonly model: RackModel;
  readonly brand: Brand;
  readonly series: RackSeries;
  readonly variants: readonly RackVariant[];
}

export interface CompareTableProps {
  readonly locale: Locale;
  readonly items: readonly ComparableRackColumn[];
  readonly onRemove?: ((slug: string) => void) | undefined;
}

interface CompareRowDef {
  readonly key: string;
  readonly label: string;
  readonly values: readonly { readonly compareKey: string; readonly display: ReactNode }[];
}

export function CompareTable({ locale, items, onRemove }: CompareTableProps) {
  const units = useUnits();
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const [diffOnly, setDiffOnly] = useState(false);

  const rows = useMemo<readonly CompareRowDef[]>(() => {
    const heightsFor = (variants: readonly RackVariant[]) => {
      if (variants.length === 0) return { key: "none", text: "—" };
      const min = Math.min(...variants.map((v) => v.height_mm));
      const max = Math.max(...variants.map((v) => v.height_mm));
      const text =
        min === max
          ? units.formatHeight(min, { compact: true })
          : `${units.formatHeight(min, { compact: true })} – ${units.formatHeight(max, { compact: true })}`;
      return { key: `${String(Math.round(min))}-${String(Math.round(max))}`, text };
    };

    const depthsFor = (variants: readonly RackVariant[]) => {
      if (variants.length === 0) return { key: "none", text: "—" };
      const min = Math.min(...variants.map((v) => v.depth_mm));
      const max = Math.max(...variants.map((v) => v.depth_mm));
      const text = min === max ? units.formatDepth(min) : `${units.formatDepth(min)} – ${units.formatDepth(max)}`;
      return { key: `${String(Math.round(min))}-${String(Math.round(max))}`, text };
    };

    return [
      {
        key: "tube",
        label: copy.spec.tubeCrossSection,
        values: items.map((i) => ({
          compareKey: `${String(i.series.tube_front_mm)}x${String(i.series.tube_side_mm)}`,
          display: (
            <span className="font-mono text-xs sm:text-sm">
              {units.formatTube(i.series.tube_front_mm, i.series.tube_side_mm, i.series.tube_width_nominal)}
            </span>
          ),
        })),
      },
      {
        key: "hole_diam",
        label: copy.spec.holeDiameter,
        values: items.map((i) => ({
          compareKey: String(i.series.hole_diameter_mm),
          display: (
            <span className="font-mono text-xs sm:text-sm">
              {units.isMetric
                ? units.formatHole(i.series.hole_diameter_mm)
                : `${units.formatHole(i.series.hole_diameter_mm)} (${String(i.series.hole_diameter_mm)} mm)`}
            </span>
          ),
        })),
      },
      {
        key: "hole_spacing",
        label: copy.spec.holeSpacingMain,
        values: items.map((i) => ({
          compareKey: `${String(i.series.hole_spacing_main_mm)}|${String(i.series.hole_spacing_bench_mm ?? "u")}`,
          display: (
            <span className="font-mono text-xs sm:text-sm">
              {units.formatHoleSpacing(i.series.hole_spacing_main_mm, i.series.hole_spacing_bench_mm)}
            </span>
          ),
        })),
      },
      {
        key: "hole_faces",
        label: copy.spec.holeFaces,
        values: items.map((i) => ({
          compareKey: String(i.series.hole_faces),
          display: i.series.hole_faces === 4 ? copy.common.fourSidedHoles : copy.common.twoSidedHoles,
        })),
      },
      {
        key: "keyhole",
        label: copy.spec.keyholeSlots,
        values: items.map((i) => ({
          compareKey: i.series.has_keyhole_slots ? String(i.series.keyhole_pin_mm) : "no",
          display:
            i.series.has_keyhole_slots && i.series.keyhole_pin_mm !== null
              ? `${copy.common.yes} (${units.formatHole(i.series.keyhole_pin_mm)})`
              : copy.common.no,
        })),
      },
      {
        key: "steel_gauge",
        label: copy.spec.steelGauge,
        values: items.map((i) => ({
          compareKey: i.series.steel_gauge ?? "none",
          display: i.series.steel_gauge ?? "—",
        })),
      },
      {
        key: "structure",
        label: copy.spec.structureType,
        values: items.map((i) => ({
          compareKey: i.model.structure_type,
          display: copy.structureTypes[i.model.structure_type],
        })),
      },
      {
        key: "heights",
        label: copy.variants.heightRow,
        values: items.map((i) => {
          const h = heightsFor(i.variants);
          return { compareKey: h.key, display: h.text };
        }),
      },
      {
        key: "depths",
        label: copy.variants.depthCol,
        values: items.map((i) => {
          const d = depthsFor(i.variants);
          return { compareKey: d.key, display: d.text };
        }),
      },
      {
        key: "inside_width",
        label: copy.spec.insideWidth,
        values: items.map((i) => ({
          compareKey: String(i.model.inside_width_mm ?? "null"),
          display: i.model.inside_width_mm !== null ? units.formatLength(i.model.inside_width_mm) : "—",
        })),
      },
      {
        key: "outside_width",
        label: copy.spec.outsideWidth,
        values: items.map((i) => ({
          compareKey: String(i.model.outside_width_mm ?? "null"),
          display: i.model.outside_width_mm !== null ? units.formatLength(i.model.outside_width_mm) : "—",
        })),
      },
      {
        key: "capacity",
        label: copy.spec.weightCapacity,
        values: items.map((i) => ({
          compareKey: String(i.model.weight_capacity_kg ?? "null"),
          display: i.model.weight_capacity_kg !== null ? units.formatWeight(i.model.weight_capacity_kg) : "—",
        })),
      },
      {
        key: "anchor",
        label: copy.spec.anchorRequired,
        values: items.map((i) => ({
          compareKey: String(i.model.anchor_required),
          display: i.model.anchor_required ? copy.common.anchorRequired : copy.common.freeStanding,
        })),
      },
      {
        key: "gusset",
        label: copy.spec.bottomGusset,
        values: items.map((i) => ({
          compareKey: `${String(i.model.has_bottom_gusset)}-${String(i.model.gusset_blocked_holes)}`,
          display: i.model.has_bottom_gusset
            ? `${copy.spec.blockedBottomHoles} (${String(i.model.gusset_blocked_holes)})`
            : copy.spec.noneBlocked,
        })),
      },
      {
        key: "msrp",
        label: copy.commerce.officialMsrp,
        values: items.map((i) => {
          const price = formatMsrpRange(i.variants, locale);
          return {
            compareKey: price ?? "none",
            display: price !== null ? <strong className="font-semibold text-foreground">{price}</strong> : "—",
          };
        }),
      },
    ];
  }, [copy, items, locale, units]);

  const visibleRows = useMemo(() => {
    if (!diffOnly) return rows;
    return rows.filter((row) => {
      const unique = new Set(row.values.map((v) => v.compareKey));
      return unique.size > 1;
    });
  }, [diffOnly, rows]);

  if (items.length === 0) {
    return null;
  }

  return (
    <Card className="overflow-hidden rounded-2xl border-border py-0 shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-6">
        <CardTitle className="font-heading text-base leading-6 font-semibold">{copy.compare.specColumn}</CardTitle>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground select-none">
          <input
            type="checkbox"
            checked={diffOnly}
            onChange={(e) => setDiffOnly(e.target.checked)}
            className="size-4 accent-foreground"
          />
          <span>{copy.compare.differencesOnly}</span>
        </label>
      </CardHeader>

      <CardContent className="p-0">
        <div className="relative w-full overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-card">
                <th className="sticky left-0 z-20 w-[132px] border-r border-border bg-card px-3.5 py-4 align-bottom text-xs font-semibold text-muted-foreground sm:w-[190px] sm:px-6">
                  {copy.compare.specColumn}
                </th>
                {items.map((item) => (
                  <th key={item.model.slug} className="min-w-[175px] px-4 py-4 align-top">
                    <div className="space-y-2.5">
                      <div className="relative">
                        <Link href={translator.path(`/racks/${item.model.slug}/`)} className="block">
                          <ProductTile
                            image={resolveProductImage(item.model)}
                            useThumb
                            fit="contain"
                            alt={`${item.brand.name} ${item.model.name}`}
                            fallbackKind="rack"
                            fallbackStructureType={item.model.structure_type}
                            className="h-40 w-full rounded-xl ring-1 ring-border/70"
                          />
                        </Link>
                        {onRemove !== undefined ? (
                          <button
                            type="button"
                            aria-label={`${copy.compare.remove} ${item.model.name}`}
                            onClick={() => onRemove(item.model.slug)}
                            className="absolute top-2 right-2 grid size-6 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-xs transition-colors hover:border-foreground hover:text-foreground"
                          >
                            <XIcon className="size-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-xs font-normal text-muted-foreground">{item.brand.name}</p>
                        <Link
                          href={translator.path(`/racks/${item.model.slug}/`)}
                          className="line-clamp-2 text-sm leading-5 font-semibold text-foreground hover:underline"
                        >
                          {item.model.name}
                        </Link>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleRows.map((row) => {
                const uniqueKeys = new Set(row.values.map((v) => v.compareKey));
                const hasDiff = items.length > 1 && uniqueKeys.size > 1;
                return (
                  <tr
                    key={row.key}
                    className={cn("transition-colors hover:bg-secondary/35", hasDiff && "bg-secondary/20")}
                  >
                    <th
                      scope="row"
                      className={cn(
                        "sticky left-0 z-10 border-r border-border bg-card px-3.5 py-3 text-xs font-medium text-muted-foreground sm:px-6 sm:text-sm",
                        hasDiff && "text-foreground",
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span>{row.label}</span>
                        {hasDiff ? (
                          <span className="rounded-full bg-foreground px-1.5 py-0.5 text-[9px] leading-none font-bold text-background">
                            Δ
                          </span>
                        ) : null}
                      </span>
                    </th>
                    {row.values.map((val, idx) => (
                      <td
                        key={`${row.key}-${items[idx]?.model.slug ?? String(idx)}`}
                        className="px-4 py-3 text-xs text-foreground tabular-nums sm:text-sm"
                      >
                        {val.display}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
