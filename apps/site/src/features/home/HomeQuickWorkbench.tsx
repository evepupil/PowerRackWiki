"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, CheckCircle2Icon, WrenchIcon, XCircleIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";
import { formatFeetInches, inchesToMm, mmToInches, roundTo } from "@powerrack/catalog/units";
import { discoverCompatibleAttachments, selectRepresentativeRackModel } from "@powerrack/rack-core/compatibility";
import { encodeSpaceQuery } from "@powerrack/rack-core/share";
import {
  buildSpaceBlueprintGeometry,
  createSpaceSimulationInput,
  evaluateSpaceClearances,
  ROOM_PRESET_IDS,
  ROOM_PRESETS,
  type ClearanceStatus,
  type RoomPresetId,
  type SpaceSimulationInput,
} from "@powerrack/rack-core/space";

import { GarageSideViewSvg, GarageTopViewSvg } from "@/components/blueprint";
import { Button, Slider, cn } from "@/components/ui";
import { getSpaceSimulatorCopy } from "@/features/space-simulator";
import {
  getAllAttachments,
  getAllCompatibilityOverrides,
  getModelsBySeries,
  getSeriesById,
  getVariantsByModel,
} from "@/lib/catalog-data";
import { buildLocalizedPath } from "@/lib/i18n-shared";
import { useUnits } from "@/lib/unit-context";

export interface HomeQuickWorkbenchProps {
  readonly locale: Locale;
}

interface UprightQuickPreset {
  readonly seriesId: string;
  readonly label: string;
  readonly spec: string;
}

const UPRIGHT_PRESETS: readonly UprightQuickPreset[] = [
  { seriesId: "rogue-monster", label: "Rogue Monster", spec: '76.2mm · 1"' },
  { seriesId: "rep-pr-5000", label: "REP PR-5000", spec: '75mm · 1"' },
  { seriesId: "rogue-monster-lite", label: "Monster Lite", spec: '76.2mm · 5/8"' },
  { seriesId: "titan-x-3", label: "Titan X-3", spec: '75mm · 11/16"' },
  { seriesId: "atx-800-series", label: "ATX 800", spec: "80mm · 21mm" },
];

interface WorkbenchCopy {
  readonly title: string;
  readonly roomWidth: string;
  readonly ceilingHeight: string;
  readonly uprightSeries: string;
  readonly tileCeilingOhp: string;
  readonly tilePlateLoading: string;
  readonly tileAttachments: string;
  readonly rackExceedsCeiling: string;
  readonly rackTightCeiling: string;
  readonly ohpClear: string;
  readonly ohpTight: string;
  readonly ohpHit: string;
  readonly loadingClear: string;
  readonly loadingTight: string;
  readonly loadingBlocked: string;
  readonly compatibleOfTotal: (compatible: number, total: number) => string;
  readonly exactBreakdown: (l1: number, l2: number) => string;
  readonly ctaSpaceSim: string;
  readonly ctaCompatMatrix: string;
}

const WORKBENCH_COPY: Record<Locale, WorkbenchCopy> = {
  en: {
    title: "Quick Garage Fit & Upright Checker",
    roomWidth: "Room Width",
    ceilingHeight: "Ceiling Height",
    uprightSeries: "Upright Series",
    tileCeilingOhp: "Ceiling & OHP",
    tilePlateLoading: "Plate Loading",
    tileAttachments: "Compatible Attachments",
    rackExceedsCeiling: "Rack Exceeds Ceiling",
    rackTightCeiling: "Tight Rack Clearance",
    ohpClear: "OHP Clear",
    ohpTight: "OHP Tight",
    ohpHit: "OHP Collision",
    loadingClear: "Easy Load",
    loadingTight: "Tight Side",
    loadingBlocked: "Blocked",
    compatibleOfTotal: (c, t) => `${String(c)} of ${String(t)} Models`,
    exactBreakdown: (l1, l2) => `${String(l1)} exact · ${String(l2)} minor play`,
    ctaSpaceSim: "Open Full Space Simulator",
    ctaCompatMatrix: "Open Compatibility Matrix",
  },
  de: {
    title: "Garagen- & Pfosten-Schnellcheck",
    roomWidth: "Raumbreite",
    ceilingHeight: "Deckenhöhe",
    uprightSeries: "Pfostenserie",
    tileCeilingOhp: "Decke & OHP",
    tilePlateLoading: "Scheiben-Abstand",
    tileAttachments: "Passendes Zubehör",
    rackExceedsCeiling: "Rack zu hoch",
    rackTightCeiling: "Decke knapp (Rack)",
    ohpClear: "OHP frei",
    ohpTight: "OHP knapp",
    ohpHit: "OHP-Kollision",
    loadingClear: "Frei ladbar",
    loadingTight: "Knapp",
    loadingBlocked: "Blockiert",
    compatibleOfTotal: (c, t) => `${String(c)} von ${String(t)} Teilen`,
    exactBreakdown: (l1, l2) => `${String(l1)} exakt · ${String(l2)} leichtes Spiel`,
    ctaSpaceSim: "Vollen Raumplaner öffnen",
    ctaCompatMatrix: "Kompatibilitätsmatrix öffnen",
  },
  fr: {
    title: "Vérificateur 2D Garage & Montants",
    roomWidth: "Largeur pièce",
    ceilingHeight: "Hauteur plafond",
    uprightSeries: "Série de montants",
    tileCeilingOhp: "Plafond & OHP",
    tilePlateLoading: "Chargement disques",
    tileAttachments: "Accessoires compatibles",
    rackExceedsCeiling: "Rack trop haut",
    rackTightCeiling: "Plafond juste (rack)",
    ohpClear: "OHP libre",
    ohpTight: "OHP juste",
    ohpHit: "Collision OHP",
    loadingClear: "Chargement aisé",
    loadingTight: "Côté juste",
    loadingBlocked: "Bloqué",
    compatibleOfTotal: (c, t) => `${String(c)} sur ${String(t)}`,
    exactBreakdown: (l1, l2) => `${String(l1)} exacts · ${String(l2)} léger jeu`,
    ctaSpaceSim: "Ouvrir le simulateur 2D",
    ctaCompatMatrix: "Ouvrir la matrice",
  },
  es: {
    title: "Comprobador 2D de Garaje y Postes",
    roomWidth: "Ancho sala",
    ceilingHeight: "Altura techo",
    uprightSeries: "Serie de postes",
    tileCeilingOhp: "Techo y OHP",
    tilePlateLoading: "Carga de discos",
    tileAttachments: "Accesorios compatibles",
    rackExceedsCeiling: "Rack supera el techo",
    rackTightCeiling: "Techo justo (rack)",
    ohpClear: "OHP libre",
    ohpTight: "OHP justo",
    ohpHit: "Colisión OHP",
    loadingClear: "Carga cómoda",
    loadingTight: "Margen justo",
    loadingBlocked: "Bloqueado",
    compatibleOfTotal: (c, t) => `${String(c)} de ${String(t)}`,
    exactBreakdown: (l1, l2) => `${String(l1)} exactos · ${String(l2)} holgura`,
    ctaSpaceSim: "Abrir simulador 2D completo",
    ctaCompatMatrix: "Abrir matriz de compatibilidad",
  },
  ja: {
    title: "ガレージ空間・支柱サイズ クイック診断",
    roomWidth: "部屋の幅",
    ceilingHeight: "天井高",
    uprightSeries: "支柱シリーズ",
    tileCeilingOhp: "天井高・OHP",
    tilePlateLoading: "プレート装填余白",
    tileAttachments: "適合アタッチメント",
    rackExceedsCeiling: "ラック高が天井超過",
    rackTightCeiling: "ラック上部余白少",
    ohpClear: "OHP クリア",
    ohpTight: "OHP 余裕少",
    ohpHit: "OHP 干渉",
    loadingClear: "装填余裕あり",
    loadingTight: "やや狭い",
    loadingBlocked: "装填不可",
    compatibleOfTotal: (c, t) => `${String(c)} / ${String(t)} 件適合`,
    exactBreakdown: (l1, l2) => `完全 ${String(l1)} ・微調整 ${String(l2)}`,
    ctaSpaceSim: "2D 空間シミュレーターを開く",
    ctaCompatMatrix: "互換マトリクスを開く",
  },
  zh: {
    title: "车库空间与立柱规格快速检测",
    roomWidth: "房间宽度",
    ceilingHeight: "吊顶净高",
    uprightSeries: "常见立柱系列",
    tileCeilingOhp: "净高与 OHP",
    tilePlateLoading: "两侧装片净空",
    tileAttachments: "兼容配件数量",
    rackExceedsCeiling: "架高超出层高",
    rackTightCeiling: "架顶净空偏紧",
    ohpClear: "站姿推举无碍",
    ohpTight: "净高临界偏紧",
    ohpHit: "站姿推举撞顶",
    loadingClear: "装片充裕",
    loadingTight: "装片略紧",
    loadingBlocked: "空间不足",
    compatibleOfTotal: (c, t) => `${String(c)} / ${String(t)} 款兼容`,
    exactBreakdown: (l1, l2) => `${String(l1)} 严丝合缝 · ${String(l2)} 略松可用`,
    ctaSpaceSim: "打开完整 2D 空间模拟器",
    ctaCompatMatrix: "打开跨品牌兼容矩阵",
  },
};

function statusCardClass(status: ClearanceStatus): string {
  switch (status) {
    case "safe":
      return "border-status-l1-stroke/50 bg-status-l1-bg/55 text-status-l1-fg";
    case "warn":
      return "border-dashed border-status-l2-stroke/70 bg-status-l2-bg/65 text-status-l2-fg";
    case "danger":
      return "border-status-l4-stroke/60 bg-status-l4-bg/65 text-status-l4-fg";
  }
}

function StatusIcon({ status }: { readonly status: ClearanceStatus }) {
  switch (status) {
    case "safe":
      return <CheckCircle2Icon className="size-3.5 shrink-0" aria-hidden="true" />;
    case "warn":
      return <AlertTriangleIcon className="size-3.5 shrink-0" aria-hidden="true" />;
    case "danger":
      return <XCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />;
  }
}

function formatSliderDim(inches: number, isMetric: boolean): string {
  if (isMetric) {
    return `${String(roundTo(inchesToMm(inches, 1) / 1000, 2))} m`;
  }
  return formatFeetInches(inchesToMm(inches, 1));
}

function formatSignedMargin(inches: number, isMetric: boolean): string {
  const sign = inches >= 0 ? "+" : "-";
  const absIn = Math.abs(inches);
  if (isMetric) {
    return `${sign}${String(roundTo(inchesToMm(absIn, 1) / 10, 1))} cm`;
  }
  return `${sign}${String(roundTo(absIn, 1))}"`;
}

function formatClearance(inches: number, isMetric: boolean): string {
  if (isMetric) {
    return `${String(roundTo(inchesToMm(inches, 1) / 10, 0))} cm`;
  }
  return `${String(roundTo(inches, 1))}"`;
}

/**
 * Interactive Homepage Hero Workbench (modeled directly on GolfSimWiki's home-desktop hero):
 * - Left: 4 Room preset pills + Ceiling Height / Room Width sliders + Popular Upright Series chips
 * - Right: Live 2D Top View & Side View mini SVG blueprints + 3 status tiles + 2 clean CTAs
 * - Strictly zero affiliate links, zero ads, zero marketing fluff.
 */
export function HomeQuickWorkbench({ locale }: HomeQuickWorkbenchProps) {
  const copy = WORKBENCH_COPY[locale];
  const spaceCopy = getSpaceSimulatorCopy(locale);
  const units = useUnits();

  const [activePreset, setActivePreset] = React.useState<RoomPresetId | undefined>("single_car_garage");
  const [selectedSeriesId, setSelectedSeriesId] = React.useState<string>("rogue-monster");
  const [simulation, setSimulation] = React.useState<SpaceSimulationInput>(() =>
    createSpaceSimulationInput(undefined, "single_car_garage"),
  );

  const selectedPreset = UPRIGHT_PRESETS.find((p) => p.seriesId === selectedSeriesId) ?? UPRIGHT_PRESETS[0]!;

  const handleSelectPreset = (presetId: RoomPresetId) => {
    const preset = ROOM_PRESETS[presetId];
    setActivePreset(presetId);
    setSimulation((prev) => ({
      ...prev,
      roomWidthIn: preset.widthIn,
      roomDepthIn: preset.depthIn,
      roomHeightIn: preset.heightIn,
      matThicknessIn: preset.defaultMatThicknessIn,
      floorSlopeInPerFt: preset.defaultFloorSlopeInPerFt,
    }));
  };

  const handleSelectSeries = (seriesId: string) => {
    setSelectedSeriesId(seriesId);
    const series = getSeriesById(seriesId);
    const models = getModelsBySeries(seriesId);
    const representative = series !== undefined ? selectRepresentativeRackModel(series, models).model : models[0];
    if (representative !== undefined) {
      const variants = getVariantsByModel(representative.slug);
      const primary = variants[0];
      const depthMm = primary?.footprint_depth_mm ?? primary?.depth_mm;
      setSimulation((prev) => ({
        ...prev,
        ...(representative.outside_width_mm !== null
          ? { rackOuterWidthIn: roundTo(mmToInches(representative.outside_width_mm, 2), 1) }
          : {}),
        ...(primary !== undefined
          ? {
              rackHeightIn: roundTo(mmToInches(primary.height_mm, 2), 1),
              ...(depthMm !== undefined ? { rackDepthIn: roundTo(mmToInches(depthMm, 2), 1) } : {}),
            }
          : {}),
      }));
    }
  };

  const evaluation = React.useMemo(() => evaluateSpaceClearances(simulation), [simulation]);
  const geometry = React.useMemo(() => buildSpaceBlueprintGeometry(simulation, evaluation), [simulation, evaluation]);

  const compatSummary = React.useMemo(() => {
    const series = getSeriesById(selectedSeriesId);
    const attachments = getAllAttachments();
    if (series === undefined) {
      return { compatible: 0, total: attachments.length, l1: 0, l2: 0 };
    }
    const overrides = getAllCompatibilityOverrides();
    const rep = selectRepresentativeRackModel(series, getModelsBySeries(series.id));
    const res = discoverCompatibleAttachments({
      rackSeries: series,
      ...(rep.model !== undefined ? { rackModel: rep.model } : {}),
      attachments,
      overrides,
    });
    return {
      compatible: res.counts.compatibleCount,
      total: res.counts.total,
      l1: res.counts.L1_exact_fit,
      l2: res.counts.L2_minor_play,
    };
  }, [selectedSeriesId]);

  const rackHeightCheck = evaluation.checks.rackHeight;
  const ohpCheck = evaluation.checks.overheadPress;
  const rackExceedsCeiling = rackHeightCheck.status === "danger";
  const ohpFails = ohpCheck.status === "danger";

  const ceilingStatus: ClearanceStatus =
    rackExceedsCeiling || ohpFails
      ? "danger"
      : rackHeightCheck.status === "warn" || ohpCheck.status === "warn"
        ? "warn"
        : "safe";

  const plateStatus = evaluation.checks.plateLoading.status;

  // 拆分“架高超顶”与“站姿推举撞顶”两个独立状态，避免出现“OHP Collision (+2.4")”自相矛盾
  const ceilingHeadline = rackExceedsCeiling
    ? copy.rackExceedsCeiling
    : ohpFails
      ? copy.ohpHit
      : rackHeightCheck.status === "warn" && ohpCheck.status === "safe"
        ? copy.rackTightCeiling
        : ohpCheck.status === "warn"
          ? copy.ohpTight
          : copy.ohpClear;

  const ceilingMarginInches =
    rackExceedsCeiling || (rackHeightCheck.status === "warn" && ohpCheck.status === "safe")
      ? rackHeightCheck.value.inches
      : ohpCheck.value.inches;

  const loadingHeadline =
    plateStatus === "safe" ? copy.loadingClear : plateStatus === "warn" ? copy.loadingTight : copy.loadingBlocked;

  const spaceSimQs = React.useMemo(
    () =>
      encodeSpaceQuery({
        ...(activePreset !== undefined ? { presetId: activePreset } : {}),
        unitSystem: units.unitSystem,
        simulation,
      }),
    [activePreset, simulation, units.unitSystem],
  );

  const spaceSimHref = `${buildLocalizedPath(locale, "/space-simulator/")}${spaceSimQs.length > 0 ? `?${spaceSimQs}` : ""}`;
  const compatHref = `${buildLocalizedPath(locale, "/compatibility/")}?r=${encodeURIComponent(selectedSeriesId)}`;

  return (
    <section
      aria-labelledby="home-quick-workbench-heading"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[330px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Left Controls Column */}
        <div className="flex flex-col gap-4">
          <h1
            id="home-quick-workbench-heading"
            className="font-heading text-xl leading-7 font-bold tracking-tight text-foreground sm:text-[22px] sm:leading-7"
          >
            {copy.title}
          </h1>

          {/* 4 Room Preset Pills */}
          <div className="grid grid-cols-2 gap-2">
            {ROOM_PRESET_IDS.map((presetId) => {
              const presetText = spaceCopy.roomPresets[presetId];
              const isActive = activePreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleSelectPreset(presetId)}
                  className={cn(
                    "flex flex-col rounded-xl border px-3 py-2 text-left transition-colors",
                    isActive
                      ? "border-foreground bg-foreground text-background"
                      : "border-input bg-card text-foreground hover:border-foreground/50 hover:bg-secondary/40",
                  )}
                >
                  <span className="truncate text-[13px] leading-4 font-semibold">{presetText.short}</span>
                  <span
                    className={cn(
                      "mt-0.5 truncate text-[11px] leading-4 tabular-nums",
                      isActive ? "text-background/75" : "text-muted-foreground",
                    )}
                  >
                    {units.isMetric ? presetText.dimsMetric : presetText.dimsImperial}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Compact Room Width & Ceiling Height Sliders */}
          <div className="flex flex-col gap-3.5 rounded-xl border border-border/80 bg-background/45 p-3.5">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-foreground">{copy.roomWidth}</span>
                <span className="rounded-md border border-input bg-card px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                  {formatSliderDim(simulation.roomWidthIn, units.isMetric)}
                </span>
              </div>
              <Slider
                aria-label={copy.roomWidth}
                min={84}
                max={240}
                step={2}
                value={[simulation.roomWidthIn]}
                onValueChange={(vals) => {
                  const next = vals[0];
                  if (next !== undefined) {
                    setActivePreset(undefined);
                    setSimulation((prev) => ({ ...prev, roomWidthIn: next }));
                  }
                }}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-foreground">{copy.ceilingHeight}</span>
                <span className="rounded-md border border-input bg-card px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                  {formatSliderDim(simulation.roomHeightIn, units.isMetric)}
                </span>
              </div>
              <Slider
                aria-label={copy.ceilingHeight}
                min={78}
                max={132}
                step={1}
                value={[simulation.roomHeightIn]}
                onValueChange={(vals) => {
                  const next = vals[0];
                  if (next !== undefined) {
                    setActivePreset(undefined);
                    setSimulation((prev) => ({ ...prev, roomHeightIn: next }));
                  }
                }}
              />
            </div>
          </div>

          {/* Popular Upright Series Quick Selector */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {copy.uprightSeries}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {UPRIGHT_PRESETS.map((preset) => {
                const isSelected = preset.seriesId === selectedSeriesId;
                return (
                  <button
                    key={preset.seriesId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectSeries(preset.seriesId)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                      isSelected
                        ? "border-foreground bg-foreground font-semibold text-background"
                        : "border-input bg-card font-medium text-foreground hover:border-foreground/50 hover:bg-secondary/50",
                    )}
                  >
                    <span>{preset.label}</span>
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        isSelected ? "text-background/75" : "text-muted-foreground",
                      )}
                    >
                      {preset.spec}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Live Blueprints + Status Tiles + CTAs */}
        <div className="flex min-w-0 flex-col gap-3.5">
          {/* Dual 2D Mini SVG Blueprints */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <GarageTopViewSvg
              geometry={geometry}
              simulation={simulation}
              unitSystem={units.unitSystem}
              locale={locale}
              rackLabel={selectedPreset.label}
              className="rounded-xl"
            />
            <GarageSideViewSvg
              geometry={geometry}
              simulation={simulation}
              unitSystem={units.unitSystem}
              locale={locale}
              className="rounded-xl"
            />
          </div>

          {/* 3 Crisp Status Summary Tiles */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div
              className={cn("flex flex-col gap-0.5 rounded-xl border px-3.5 py-2.5", statusCardClass(ceilingStatus))}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium opacity-90">
                <StatusIcon status={ceilingStatus} />
                <span className="truncate">{copy.tileCeilingOhp}</span>
              </div>
              <div className="truncate text-sm font-semibold tabular-nums">
                {`${ceilingHeadline} (${formatSignedMargin(ceilingMarginInches, units.isMetric)})`}
              </div>
            </div>

            <div className={cn("flex flex-col gap-0.5 rounded-xl border px-3.5 py-2.5", statusCardClass(plateStatus))}>
              <div className="flex items-center gap-1.5 text-xs font-medium opacity-90">
                <StatusIcon status={plateStatus} />
                <span className="truncate">{copy.tilePlateLoading}</span>
              </div>
              <div className="truncate text-sm font-semibold tabular-nums">
                {`${loadingHeadline} (${formatClearance(evaluation.checks.plateLoading.value.inches, units.isMetric)})`}
              </div>
            </div>

            <div className="flex flex-col gap-0.5 rounded-xl border border-border bg-secondary/45 px-3.5 py-2.5 text-foreground">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <WrenchIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{copy.tileAttachments}</span>
              </div>
              <div className="truncate text-sm font-semibold tabular-nums">
                {copy.compatibleOfTotal(compatSummary.compatible, compatSummary.total)}
              </div>
              <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                {copy.exactBreakdown(compatSummary.l1, compatSummary.l2)}
              </div>
            </div>
          </div>

          {/* 2 Clean CTA Buttons */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Button asChild variant="brand" size="lg" className="h-11 rounded-xl font-semibold">
              <Link href={spaceSimHref}>
                <span>{copy.ctaSpaceSim}</span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 rounded-xl font-semibold">
              <Link href={compatHref}>
                <span>{copy.ctaCompatMatrix}</span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
