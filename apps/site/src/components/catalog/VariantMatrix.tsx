"use client";

import Link from "next/link";
import { ChevronDownIcon, ChevronUpIcon, CompassIcon } from "lucide-react";
import { useMemo, useState } from "react";
import type { Locale, RackVariant } from "@powerrack/catalog";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { getTranslator } from "@/lib/i18n";
import { useUnits } from "@/lib/unit-context";

import { getCatalogCopy } from "./catalog-copy";

export interface VariantMatrixProps {
  readonly locale: Locale;
  readonly modelSlug: string;
  readonly variants: readonly RackVariant[];
}

function getColorSwatchClass(colorName: string): string {
  const lower = colorName.toLowerCase();
  if (lower.includes("red") || lower.includes("crimson")) return "bg-brand";
  if (lower.includes("blue") || lower.includes("navy")) return "bg-dimension-stroke";
  if (lower.includes("green")) return "bg-status-l1-stroke";
  if (lower.includes("yellow") || lower.includes("amber") || lower.includes("gold")) return "bg-status-l2-stroke";
  if (lower.includes("orange")) return "bg-status-l3-stroke";
  if (lower.includes("white") || lower.includes("silver") || lower.includes("stainless") || lower.includes("clear"))
    return "bg-tile border-foreground/40";
  if (lower.includes("gray") || lower.includes("grey") || lower.includes("gunmetal") || lower.includes("metallic"))
    return "bg-muted-foreground";
  return "bg-foreground";
}

export function VariantMatrix({ locale, modelSlug, variants }: VariantMatrixProps) {
  const units = useUnits();
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const [colorsExpanded, setColorsExpanded] = useState(false);

  const matrix = useMemo(() => {
    const heightsMap = new Map<number, string>();
    const depthsMap = new Map<number, string>();
    const cellMap = new Map<string, RackVariant[]>();
    const uniqueColors = new Set<string>();

    for (const v of variants) {
      const hKey = Math.round(v.height_mm);
      const dKey = Math.round(v.depth_mm);
      if (!heightsMap.has(hKey)) heightsMap.set(hKey, v.height_nominal);
      if (!depthsMap.has(dKey)) depthsMap.set(dKey, v.depth_nominal);
      const key = `${String(hKey)}::${String(dKey)}`;
      const existing = cellMap.get(key);
      if (existing !== undefined) {
        existing.push(v);
      } else {
        cellMap.set(key, [v]);
      }
      for (const c of v.colors) {
        uniqueColors.add(c);
      }
    }

    const sortedHeights = [...heightsMap.keys()].sort((a, b) => a - b);
    const sortedDepths = [...depthsMap.keys()].sort((a, b) => a - b);

    return {
      sortedHeights,
      sortedDepths,
      cellMap,
      allColors: [...uniqueColors],
    };
  }, [variants]);

  if (variants.length === 0) {
    return null;
  }

  return (
    <Card className="overflow-hidden rounded-2xl border-border py-0 shadow-none">
      <CardHeader className="border-b border-border px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
              {copy.variants.title}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">{copy.variants.subtitle}</CardDescription>
          </div>
          {matrix.allColors.length > 0 ? (
            <button
              type="button"
              onClick={() => setColorsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground"
            >
              <span className="flex items-center -space-x-1">
                {matrix.allColors.slice(0, 5).map((color) => (
                  <span
                    key={color}
                    title={color}
                    className={`size-2.5 rounded-full border border-border ${getColorSwatchClass(color)}`}
                  />
                ))}
              </span>
              <span className="tabular-nums">
                {String(matrix.allColors.length)} {copy.variants.colorCount}
              </span>
              {colorsExpanded ? (
                <ChevronUpIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              ) : (
                <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>

        {colorsExpanded && matrix.allColors.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border/70 pt-3">
            {matrix.allColors.map((color) => (
              <span
                key={color}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs text-foreground"
              >
                <span className={`size-2.5 rounded-full border border-border ${getColorSwatchClass(color)}`} />
                <span>{color}</span>
              </span>
            ))}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/35">
              <TableHead className="sticky left-0 z-10 w-[135px] bg-card px-4 py-3 text-xs font-semibold text-muted-foreground sm:px-6">
                {copy.variants.heightRow} \ {copy.variants.depthCol}
              </TableHead>
              {matrix.sortedDepths.map((depthMm) => (
                <TableHead key={depthMm} className="px-4 py-3 text-xs font-semibold text-muted-foreground tabular-nums">
                  {units.formatDepth(depthMm)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {matrix.sortedHeights.map((heightMm) => (
              <TableRow key={heightMm}>
                <TableCell className="sticky left-0 z-10 bg-card px-4 py-3.5 text-sm font-semibold text-foreground tabular-nums sm:px-6">
                  {units.formatHeight(heightMm, { compact: true })}
                </TableCell>
                {matrix.sortedDepths.map((depthMm) => {
                  const items = matrix.cellMap.get(`${String(heightMm)}::${String(depthMm)}`);
                  if (items === undefined || items.length === 0) {
                    return (
                      <TableCell key={depthMm} className="px-4 py-3.5 text-xs text-muted-foreground">
                        —
                      </TableCell>
                    );
                  }
                  return (
                    <TableCell key={depthMm} className="px-4 py-3.5 align-top">
                      <div className="space-y-2">
                        {items.map((variant) => {
                          const priceText = units.formatPrice(variant.msrp_cents, variant.currency);
                          const simHref = `${translator.path("/space-simulator/")}?rack=${encodeURIComponent(modelSlug)}&height=${String(Math.round(variant.height_mm))}&depth=${String(Math.round(variant.depth_mm))}`;
                          return (
                            <div key={variant.id} className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-semibold text-foreground tabular-nums">
                                  {priceText ?? copy.variants.msrpNotListed}
                                </span>
                                {variant.bundle_type !== "rack_only" ? (
                                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                    {copy.bundleTypes[variant.bundle_type]}
                                  </Badge>
                                ) : null}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                {variant.footprint_depth_mm !== undefined && variant.footprint_depth_mm !== null ? (
                                  <span className="tabular-nums">
                                    {copy.variants.footprintDepth}: {units.formatDepth(variant.footprint_depth_mm)}
                                  </span>
                                ) : null}
                                <Link
                                  href={simHref}
                                  className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2 hover:opacity-75"
                                >
                                  <CompassIcon className="size-3" aria-hidden="true" />
                                  <span>{copy.variants.simulateSize}</span>
                                </Link>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
