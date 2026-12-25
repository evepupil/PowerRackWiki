"use client";

import * as React from "react";
import { ArrowLeftRightIcon, ShieldAlertIcon } from "lucide-react";
import type { HoleFaces, Locale, RackSeries } from "@powerrack/catalog";
import { inchesToMm, mmToInches, roundTo } from "@powerrack/catalog/units";
import {
  compareRacks,
  createCustomRackTarget,
  formatLocalizedCompatibilityCopy,
  formatLocalizedHoleFaces,
  type RackComparisonTarget,
  type RackDiffResult,
} from "@powerrack/rack-core/compatibility";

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import {
  getAllAttachments,
  getAllCompatibilityOverrides,
  getAllSeries,
  getBrandBySlug,
  getModelsBySeries,
} from "@/lib/catalog-data";
import { useTranslator } from "@/lib/i18n-context";
import { useUnits } from "@/lib/unit-context";

import type { CompatibilityCopy } from "./copy";
import { renderLevelBadge } from "./DiscoverPanel";
import {
  formatProbeGuidanceLines,
  formatSeriesDisplayLabel,
  formatSeriesOptionLabel,
  resolveDefaultSeriesModel,
} from "./workbench-logic";

export interface CustomSideSpec {
  readonly enabled: boolean;
  readonly tubeFrontMm: number;
  readonly tubeSideMm: number;
  readonly holeDiameterMm: number;
  readonly holeSpacingMm: number;
  readonly holeFaces: HoleFaces;
}

export interface DiffPanelProps {
  readonly locale: Locale;
  readonly copy: CompatibilityCopy;
  readonly leftSeries: RackSeries;
  readonly rightSeries: RackSeries;
  readonly rightCustom: CustomSideSpec;
  readonly onSelectLeftSeries: (seriesId: string) => void;
  readonly onSelectRightSeries: (seriesId: string) => void;
  readonly onSwapSides: () => void;
  readonly onUpdateRightCustom: (next: CustomSideSpec) => void;
  readonly onDiffComputed?: (diff: RackDiffResult) => void;
}

const SPEC_FIELD_LABELS: Record<Locale, Record<string, string>> = {
  en: {
    tube_front_mm: "Upright Front Width",
    tube_side_mm: "Upright Side Depth",
    hole_diameter_mm: "Hole Diameter",
    hole_spacing_main_mm: "Main Hole Spacing",
    hole_spacing_bench_mm: "Bench-Zone Spacing",
    hole_faces: "Perforated Faces",
    inside_width_mm: "Inside Width",
    outside_width_mm: "Outside Width",
  },
  de: {
    tube_front_mm: "Pfostenbreite (Front)",
    tube_side_mm: "Pfostentiefe (Seite)",
    hole_diameter_mm: "Lochdurchmesser",
    hole_spacing_main_mm: "Hauptlochabstand",
    hole_spacing_bench_mm: "Bank-Feinraster",
    hole_faces: "Gelochte Seiten",
    inside_width_mm: "Innenbreite",
    outside_width_mm: "Außenbreite",
  },
  fr: {
    tube_front_mm: "Largeur face montant",
    tube_side_mm: "Profondeur côté montant",
    hole_diameter_mm: "Diamètre de trou",
    hole_spacing_main_mm: "Entraxe principal",
    hole_spacing_bench_mm: "Entraxe zone banc",
    hole_faces: "Faces percées",
    inside_width_mm: "Largeur intérieure",
    outside_width_mm: "Largeur extérieure",
  },
  es: {
    tube_front_mm: "Ancho frontal poste",
    tube_side_mm: "Fondo lateral poste",
    hole_diameter_mm: "Diámetro orificio",
    hole_spacing_main_mm: "Paso principal",
    hole_spacing_bench_mm: "Paso zona banca",
    hole_faces: "Caras perforadas",
    inside_width_mm: "Ancho interior",
    outside_width_mm: "Ancho exterior",
  },
  ja: {
    tube_front_mm: "支柱前面幅",
    tube_side_mm: "支柱側面奥行",
    hole_diameter_mm: "穴径",
    hole_spacing_main_mm: "主穴ピッチ",
    hole_spacing_bench_mm: "ベンチ部ピッチ",
    hole_faces: "穴面数",
    inside_width_mm: "内幅",
    outside_width_mm: "外幅",
  },
  zh: {
    tube_front_mm: "立柱正面宽",
    tube_side_mm: "立柱侧面深",
    hole_diameter_mm: "孔径真值",
    hole_spacing_main_mm: "主孔距",
    hole_spacing_bench_mm: "卧推加密孔距",
    hole_faces: "打孔面数",
    inside_width_mm: "架体内宽",
    outside_width_mm: "架体外宽",
  },
};

export function DiffPanel({
  locale,
  copy,
  leftSeries,
  rightSeries,
  rightCustom,
  onSelectLeftSeries,
  onSelectRightSeries,
  onSwapSides,
  onUpdateRightCustom,
  onDiffComputed,
}: DiffPanelProps) {
  const units = useUnits();
  const translator = useTranslator();
  const allSeries = getAllSeries();
  const allAttachments = getAllAttachments();
  const allOverrides = getAllCompatibilityOverrides();

  const leftTarget = React.useMemo<RackComparisonTarget>(() => {
    const brand = getBrandBySlug(leftSeries.brand_slug);
    const models = getModelsBySeries(leftSeries.id);
    const defaultModel = resolveDefaultSeriesModel(leftSeries, models);
    return {
      label: formatSeriesDisplayLabel(brand?.name ?? leftSeries.brand_slug, leftSeries),
      series: leftSeries,
      ...(defaultModel !== undefined ? { model: defaultModel } : {}),
    };
  }, [leftSeries]);

  const rightTarget = React.useMemo<RackComparisonTarget>(() => {
    if (rightCustom.enabled) {
      return createCustomRackTarget({
        label: `${copy.customRackLabel} (${String(roundTo(rightCustom.tubeFrontMm, 1))}×${String(roundTo(rightCustom.tubeSideMm, 1))} mm)`,
        unitSystem: "metric",
        tubeFront: rightCustom.tubeFrontMm,
        tubeSide: rightCustom.tubeSideMm,
        holeDiameter: rightCustom.holeDiameterMm,
        holeSpacingMain: rightCustom.holeSpacingMm,
        holeFaces: rightCustom.holeFaces,
      });
    }
    const brand = getBrandBySlug(rightSeries.brand_slug);
    const models = getModelsBySeries(rightSeries.id);
    const defaultModel = resolveDefaultSeriesModel(rightSeries, models);
    return {
      label: formatSeriesDisplayLabel(brand?.name ?? rightSeries.brand_slug, rightSeries),
      series: rightSeries,
      ...(defaultModel !== undefined ? { model: defaultModel } : {}),
    };
  }, [rightSeries, rightCustom, copy.customRackLabel]);

  const diff = React.useMemo(
    () =>
      compareRacks(leftTarget, rightTarget, {
        attachments: allAttachments,
        overrides: allOverrides,
      }),
    [leftTarget, rightTarget, allAttachments, allOverrides],
  );

  React.useEffect(() => {
    onDiffComputed?.(diff);
  }, [diff, onDiffComputed]);

  const jCupProbe = diff.syntheticProbes[0];
  const anySafetyWarning = diff.syntheticProbes.some(
    (probe) => probe.leftOnRight.safetyWarningCode !== null || probe.rightOnLeft.safetyWarningCode !== null,
  );

  const displayInputValue = (mmVal: number): string => {
    if (units.isImperial) {
      return String(roundTo(mmToInches(mmVal, 4), 3));
    }
    return String(roundTo(mmVal, 2));
  };

  const parseInputToMm = (raw: string, minMm: number, maxMm: number, fallbackMm: number): number => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return fallbackMm;
    }
    const mm = units.isImperial ? inchesToMm(parsed, 3) : parsed;
    return Math.min(maxMm, Math.max(minMm, mm));
  };

  const formatSpecCell = (field: string, value: number | null): string => {
    if (value === null) {
      return "—";
    }
    if (field === "hole_faces") {
      return formatLocalizedHoleFaces(value, locale);
    }
    if (field === "hole_diameter_mm") {
      return units.formatHole(value);
    }
    return units.formatLength(value, { decimals: 2 });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Selector Row: Rack A vs Rack B (or Custom mm/in) */}
      <Card>
        <CardContent className="gap-4">
          <div className="grid grid-cols-1 items-end gap-3 lg:grid-cols-[1fr_auto_1fr]">
            {/* Left Rack A */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-muted-foreground">{copy.diffRackALabel}</label>
              <Select value={leftSeries.id} onValueChange={onSelectLeftSeries}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allSeries.map((s) => {
                    const b = getBrandBySlug(s.brand_slug);
                    return (
                      <SelectItem key={s.id} value={s.id}>
                        {formatSeriesOptionLabel(b?.name ?? s.brand_slug, s, units.unitSystem, true)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Swap Button */}
            <div className="flex justify-center">
              <Button type="button" variant="outline" size="sm" disabled={rightCustom.enabled} onClick={onSwapSides}>
                <ArrowLeftRightIcon className="size-3.5" aria-hidden="true" />
                <span>{copy.swapRacksLabel}</span>
              </Button>
            </div>

            {/* Right Rack B or Custom Toggle */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-muted-foreground">{copy.diffRackBLabel}</label>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRightCustom({
                      ...rightCustom,
                      enabled: !rightCustom.enabled,
                    })
                  }
                  className="text-xs font-semibold text-foreground underline decoration-muted-foreground/60 underline-offset-4 hover:decoration-foreground"
                >
                  {rightCustom.enabled ? copy.catalogPresetToggle : copy.customSpecToggle}
                </button>
              </div>
              {!rightCustom.enabled ? (
                <Select value={rightSeries.id} onValueChange={onSelectRightSeries}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {allSeries.map((s) => {
                      const b = getBrandBySlug(s.brand_slug);
                      return (
                        <SelectItem key={s.id} value={s.id}>
                          {`${b?.name ?? s.brand_slug} ${s.name} (${String(roundTo(s.tube_front_mm, 1))}×${String(roundTo(s.tube_side_mm, 1))}mm · ${s.hole_diameter_nominal})`}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                    <span>{`${copy.customTubeFront} (${units.isImperial ? "in" : "mm"})`}</span>
                    <Input
                      type="number"
                      step={units.isImperial ? "0.05" : "0.5"}
                      value={displayInputValue(rightCustom.tubeFrontMm)}
                      onChange={(e) =>
                        onUpdateRightCustom({
                          ...rightCustom,
                          tubeFrontMm: parseInputToMm(e.target.value, 30, 120, rightCustom.tubeFrontMm),
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                    <span>{`${copy.customTubeSide} (${units.isImperial ? "in" : "mm"})`}</span>
                    <Input
                      type="number"
                      step={units.isImperial ? "0.05" : "0.5"}
                      value={displayInputValue(rightCustom.tubeSideMm)}
                      onChange={(e) =>
                        onUpdateRightCustom({
                          ...rightCustom,
                          tubeSideMm: parseInputToMm(e.target.value, 30, 120, rightCustom.tubeSideMm),
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                    <span>{`${copy.customHoleDia} (${units.isImperial ? "in" : "mm"})`}</span>
                    <Input
                      type="number"
                      step={units.isImperial ? "0.0625" : "0.5"}
                      value={displayInputValue(rightCustom.holeDiameterMm)}
                      onChange={(e) =>
                        onUpdateRightCustom({
                          ...rightCustom,
                          holeDiameterMm: parseInputToMm(e.target.value, 10, 35, rightCustom.holeDiameterMm),
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                    <span>{`${copy.customHoleSpacing} (${units.isImperial ? "in" : "mm"})`}</span>
                    <Input
                      type="number"
                      step={units.isImperial ? "0.25" : "1"}
                      value={displayInputValue(rightCustom.holeSpacingMm)}
                      onChange={(e) =>
                        onUpdateRightCustom({
                          ...rightCustom,
                          holeSpacingMm: parseInputToMm(e.target.value, 20, 120, rightCustom.holeSpacingMm),
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                    <span>{copy.customHoleFaces}</span>
                    <Select
                      value={String(rightCustom.holeFaces)}
                      onValueChange={(val) =>
                        onUpdateRightCustom({
                          ...rightCustom,
                          holeFaces: val === "2" ? 2 : 4,
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="4">{formatLocalizedHoleFaces(4, locale)}</SelectItem>
                        <SelectItem value="2">{formatLocalizedHoleFaces(2, locale)}</SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Directional Asymmetry Verdict Banner */}
          <div
            className={
              diff.isDirectionallyAsymmetric
                ? "rounded-lg border border-dashed border-status-l2-stroke/70 bg-status-l2-bg px-3.5 py-2.5 text-sm font-medium text-status-l2-fg"
                : "rounded-lg border border-status-l1-stroke/50 bg-status-l1-bg px-3.5 py-2.5 text-sm font-medium text-status-l1-fg"
            }
          >
            {diff.isDirectionallyAsymmetric ? copy.asymmetricBanner : copy.symmetricBanner}
          </div>
        </CardContent>
      </Card>

      {/* Side-by-side directional 2D cross-section schematics */}
      {jCupProbe !== undefined ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{`${copy.directionAtoB}`}</CardTitle>
                {renderLevelBadge(jCupProbe.leftOnRight.level, copy.levels[jCupProbe.leftOnRight.level])}
              </div>
            </CardHeader>
            <CardContent className="gap-2.5">
              <TubeCrossSectionSvg
                rackLabel={diff.rightLabel}
                rackTubeFrontMm={diff.rightSeries.tube_front_mm}
                rackTubeSideMm={diff.rightSeries.tube_side_mm}
                targetLabel={diff.leftLabel}
                targetTubeFrontMm={diff.leftSeries.tube_front_mm}
                targetTubeSideMm={diff.leftSeries.tube_side_mm}
                rackHoleDiameterMm={diff.rightSeries.hole_diameter_mm}
                pinDiameterMm={diff.leftSeries.hole_diameter_mm}
                level={jCupProbe.leftOnRight.level}
                recommendedShimMm={jCupProbe.leftOnRight.recommendedShimMm}
                unitSystem={units.unitSystem}
                locale={locale}
              />
              <p className="text-xs leading-5 text-muted-foreground">
                {formatLocalizedCompatibilityCopy(jCupProbe.leftOnRight, locale, units.unitSystem).explanation}
              </p>
              {(() => {
                const leftAdapter = formatLocalizedCompatibilityCopy(
                  jCupProbe.leftOnRight,
                  locale,
                  units.unitSystem,
                ).adapterNote;
                const leftShim = jCupProbe.leftOnRight.recommendedShimMm;
                if (leftAdapter === null && leftShim === null) {
                  return null;
                }
                return (
                  <div className="flex flex-col gap-1.5 text-xs">
                    {leftShim !== null ? (
                      <div className="rounded-md border border-dashed border-status-l2-stroke/70 bg-status-l2-bg/60 px-2.5 py-1.5 font-medium text-status-l2-fg tabular-nums">
                        {`${copy.shimAdvicePrefix} ${String(leftShim)} ${copy.shimPerSideSuffix}`}
                      </div>
                    ) : null}
                    {leftAdapter !== null ? (
                      <div className="rounded-md border border-dashed border-status-l3-stroke/60 bg-status-l3-bg/60 px-2.5 py-1.5 text-status-l3-fg">
                        {leftAdapter}
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{`${copy.directionBtoA}`}</CardTitle>
                {renderLevelBadge(jCupProbe.rightOnLeft.level, copy.levels[jCupProbe.rightOnLeft.level])}
              </div>
            </CardHeader>
            <CardContent className="gap-2.5">
              <TubeCrossSectionSvg
                rackLabel={diff.leftLabel}
                rackTubeFrontMm={diff.leftSeries.tube_front_mm}
                rackTubeSideMm={diff.leftSeries.tube_side_mm}
                targetLabel={diff.rightLabel}
                targetTubeFrontMm={diff.rightSeries.tube_front_mm}
                targetTubeSideMm={diff.rightSeries.tube_side_mm}
                rackHoleDiameterMm={diff.leftSeries.hole_diameter_mm}
                pinDiameterMm={diff.rightSeries.hole_diameter_mm}
                level={jCupProbe.rightOnLeft.level}
                recommendedShimMm={jCupProbe.rightOnLeft.recommendedShimMm}
                unitSystem={units.unitSystem}
                locale={locale}
              />
              <p className="text-xs leading-5 text-muted-foreground">
                {formatLocalizedCompatibilityCopy(jCupProbe.rightOnLeft, locale, units.unitSystem).explanation}
              </p>
              {(() => {
                const rightAdapter = formatLocalizedCompatibilityCopy(
                  jCupProbe.rightOnLeft,
                  locale,
                  units.unitSystem,
                ).adapterNote;
                const rightShim = jCupProbe.rightOnLeft.recommendedShimMm;
                if (rightAdapter === null && rightShim === null) {
                  return null;
                }
                return (
                  <div className="flex flex-col gap-1.5 text-xs">
                    {rightShim !== null ? (
                      <div className="rounded-md border border-dashed border-status-l2-stroke/70 bg-status-l2-bg/60 px-2.5 py-1.5 font-medium text-status-l2-fg tabular-nums">
                        {`${copy.shimAdvicePrefix} ${String(rightShim)} ${copy.shimPerSideSuffix}`}
                      </div>
                    ) : null}
                    {rightAdapter !== null ? (
                      <div className="rounded-md border border-dashed border-status-l3-stroke/60 bg-status-l3-bg/60 px-2.5 py-1.5 text-status-l3-fg">
                        {rightAdapter}
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Mandatory safety warning if any load-bearing probe triggers L2/L3 */}
      {anySafetyWarning ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-status-l3-stroke/70 bg-status-l3-bg px-4 py-3 text-xs leading-5 text-status-l3-fg"
        >
          <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <div className="font-semibold">{copy.safetyNoticeHeading}</div>
            <p className="mt-0.5">{translator.t("compat.safetyWarning")}</p>
          </div>
        </div>
      ) : null}

      {/* Directional Attachment Interchange Probes Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>{copy.interchangeProbesHeading}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.probeCol}</TableHead>
                  <TableHead>{`${diff.leftLabel} → ${diff.rightLabel}`}</TableHead>
                  <TableHead>{`${diff.rightLabel} → ${diff.leftLabel}`}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {diff.syntheticProbes.map((probe) => {
                  const leftLines = formatProbeGuidanceLines(probe.leftOnRight, locale, units.unitSystem, copy);
                  const rightLines = formatProbeGuidanceLines(probe.rightOnLeft, locale, units.unitSystem, copy);
                  return (
                    <TableRow key={probe.probeType}>
                      <TableCell className="font-medium">{copy.probes[probe.probeType]}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {renderLevelBadge(probe.leftOnRight.level, copy.levels[probe.leftOnRight.level])}
                          {leftLines.map((line, index) => (
                            <span key={index} className="text-xs text-muted-foreground">
                              {line}
                            </span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {renderLevelBadge(probe.rightOnLeft.level, copy.levels[probe.rightOnLeft.level])}
                          {rightLines.map((line, index) => (
                            <span key={index} className="text-xs text-muted-foreground">
                              {line}
                            </span>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Millimeter-by-Millimeter Spec Diff Table */}
      <Card>
        <CardHeader>
          <CardTitle>{copy.specDiffTableHeading}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.specCol}</TableHead>
                  <TableHead>{diff.leftLabel}</TableHead>
                  <TableHead>{diff.rightLabel}</TableHead>
                  <TableHead>{copy.deltaCol}</TableHead>
                  <TableHead>{copy.impactCol}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {diff.specDiffs.map((row) => (
                  <TableRow key={row.field}>
                    <TableCell className="font-medium">{SPEC_FIELD_LABELS[locale][row.field] ?? row.field}</TableCell>
                    <TableCell className="tabular-nums">{formatSpecCell(row.field, row.leftMm)}</TableCell>
                    <TableCell className="tabular-nums">{formatSpecCell(row.field, row.rightMm)}</TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {row.deltaMm === null
                        ? "—"
                        : row.field === "hole_faces"
                          ? `${row.deltaMm > 0 ? "+" : ""}${String(row.deltaMm)}`
                          : units.formatDeltaMm(row.deltaMm, units.isImperial)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.impact === "none" ? "l1" : row.impact === "minor" ? "l2" : "l4"}>
                        {copy.impacts[row.impact]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Catalog Brand Attachments Swap Summary */}
      {diff.leftAttachmentsOnRight.totalEvaluated > 0 || diff.rightAttachmentsOnLeft.totalEvaluated > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{copy.catalogSwapHeading}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-lg border border-border bg-background/50 p-3.5">
                <div className="text-sm font-semibold text-foreground">{`${diff.leftLabel} → ${diff.rightLabel}`}</div>
                <div className="flex flex-wrap gap-1.5 tabular-nums">
                  <Badge variant="l1">{`L1: ${String(diff.leftAttachmentsOnRight.counts.L1_exact_fit)}`}</Badge>
                  <Badge variant="l2">{`L2: ${String(diff.leftAttachmentsOnRight.counts.L2_minor_play)}`}</Badge>
                  <Badge variant="l3">{`L3: ${String(diff.leftAttachmentsOnRight.counts.L3_adapter_required)}`}</Badge>
                  <Badge variant="l4">{`L4: ${String(diff.leftAttachmentsOnRight.counts.L4_incompatible)}`}</Badge>
                </div>
              </div>
              <div className="flex flex-col gap-2 rounded-lg border border-border bg-background/50 p-3.5">
                <div className="text-sm font-semibold text-foreground">{`${diff.rightLabel} → ${diff.leftLabel}`}</div>
                <div className="flex flex-wrap gap-1.5 tabular-nums">
                  <Badge variant="l1">{`L1: ${String(diff.rightAttachmentsOnLeft.counts.L1_exact_fit)}`}</Badge>
                  <Badge variant="l2">{`L2: ${String(diff.rightAttachmentsOnLeft.counts.L2_minor_play)}`}</Badge>
                  <Badge variant="l3">{`L3: ${String(diff.rightAttachmentsOnLeft.counts.L3_adapter_required)}`}</Badge>
                  <Badge variant="l4">{`L4: ${String(diff.rightAttachmentsOnLeft.counts.L4_incompatible)}`}</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
