"use client";

import * as React from "react";
import {
  AlertTriangleIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  DownloadIcon,
  FileCode2Icon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import { formatFeetInches, inchesToMm, mmToInches, roundTo, type Locale } from "@powerrack/catalog";
import {
  buildSpaceBlueprintGeometry,
  createSpaceSimulationInput,
  decodeSpaceQuery,
  encodeSpaceQuery,
  evaluateSpaceClearances,
  formatSpaceMarkdown,
  ROOM_PRESETS,
  type RoomPresetId,
  type SpaceShareState,
  type SpaceSimulationInput,
} from "@powerrack/rack-core";

import { exportBlueprintPng, GarageSideViewSvg, GarageTopViewSvg } from "@/components/blueprint";
import { Button } from "@/components/ui";
import { getBrandBySlug, getModelBySlug, getVariantsByModel } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { useUnits } from "@/lib/unit-context";

import { ClearanceScoreboard, renderSpaceStatusBadge } from "./ClearanceScoreboard";
import { getSpaceSimulatorCopy } from "./copy";
import { RoomControlsPanel } from "./RoomControlsPanel";

export interface SpaceSimulatorWorkbenchProps {
  readonly locale: Locale;
}

function normalizeFriendlySpaceQuery(search: string): {
  readonly params: URLSearchParams;
  readonly rackAliasSlug: string | undefined;
  readonly extraWarnings: readonly string[];
} {
  const raw = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const out = new URLSearchParams(raw.toString());
  const extraWarnings: string[] = [];

  const aliasPreset = raw.get("preset");
  if (aliasPreset !== null && !out.has("p")) {
    out.set("p", aliasPreset);
    out.delete("preset");
  }

  let rackAliasSlug: string | undefined;
  const aliasRack = raw.get("rack");
  if (aliasRack !== null && aliasRack.trim() !== "") {
    rackAliasSlug = aliasRack.trim().toLowerCase();
    if (!out.has("rk")) {
      out.set("rk", rackAliasSlug);
    }
    out.delete("rack");
  }

  // Handle short room aliases (?w=..., ?d=..., ?h=...) with invalid/negative recovery warnings
  const roomAliases: readonly { readonly alias: string; readonly target: string; readonly mmThreshold: number }[] = [
    { alias: "w", target: "rw", mmThreshold: 600 },
    { alias: "d", target: "rd", mmThreshold: 600 },
    { alias: "h", target: "rh", mmThreshold: 240 },
  ];
  for (const entry of roomAliases) {
    const rawVal = raw.get(entry.alias);
    if (rawVal !== null) {
      if (!out.has(entry.target)) {
        const num = Number(rawVal);
        if (Number.isFinite(num) && num > 0) {
          const asIn = num > entry.mmThreshold ? mmToInches(num, 2) : num;
          out.set(entry.target, String(roundTo(asIn, 2)));
        } else {
          extraWarnings.push(`Invalid ${entry.alias} parameter ignored.`);
        }
      }
      out.delete(entry.alias);
    }
  }

  // Handle ?height=... & ?depth=... from detail page links (auto-detect mm vs inches)
  const aliasHeight = raw.get("height");
  if (aliasHeight !== null && !out.has("rkh")) {
    const num = Number(aliasHeight);
    if (Number.isFinite(num) && num > 0) {
      const asIn = num > 200 ? mmToInches(num, 2) : num;
      out.set("rkh", String(roundTo(asIn, 2)));
    } else {
      extraWarnings.push("Invalid height parameter ignored.");
    }
    out.delete("height");
  }

  const aliasDepth = raw.get("depth");
  if (aliasDepth !== null && !out.has("rkd")) {
    const num = Number(aliasDepth);
    if (Number.isFinite(num) && num > 0) {
      const asIn = num > 200 ? mmToInches(num, 2) : num;
      out.set("rkd", String(roundTo(asIn, 2)));
    } else {
      extraWarnings.push("Invalid depth parameter ignored.");
    }
    out.delete("depth");
  }

  return { params: out, rackAliasSlug, extraWarnings };
}

function getRackDimensionsFromModel(modelSlug: string, variantId?: string): Partial<SpaceSimulationInput> | null {
  const model = getModelBySlug(modelSlug);
  if (model === undefined) {
    return null;
  }
  const variants = getVariantsByModel(model.slug);
  const chosenVariant = (variantId !== undefined ? variants.find((v) => v.id === variantId) : undefined) ?? variants[0];

  const patch: Partial<SpaceSimulationInput> = {
    ...(chosenVariant !== undefined
      ? {
          rackHeightIn: roundTo(mmToInches(chosenVariant.height_mm, 2), 1),
          rackDepthIn: roundTo(mmToInches(chosenVariant.depth_mm, 2), 1),
        }
      : {}),
    ...(model.outside_width_mm !== null ? { rackOuterWidthIn: roundTo(mmToInches(model.outside_width_mm, 2), 1) } : {}),
  };
  return patch;
}

export function SpaceSimulatorWorkbench({ locale }: SpaceSimulatorWorkbenchProps) {
  const translator = getTranslator(locale);
  const copy = getSpaceSimulatorCopy(locale);
  const units = useUnits();

  const [activePresetId, setActivePresetId] = React.useState<RoomPresetId | undefined>("single_car_garage");
  const [selectedRackSlug, setSelectedRackSlug] = React.useState<string | undefined>(undefined);
  const [simulation, setSimulation] = React.useState<SpaceSimulationInput>(() =>
    createSpaceSimulationInput(undefined, "single_car_garage"),
  );
  const [mobileControlsExpanded, setMobileControlsExpanded] = React.useState<boolean>(false);
  const [urlWarningOpen, setUrlWarningOpen] = React.useState<boolean>(false);
  const [hydratedFromUrl, setHydratedFromUrl] = React.useState<boolean>(false);
  const [exportingPng, setExportingPng] = React.useState<boolean>(false);
  const [exportError, setExportError] = React.useState<boolean>(false);
  const [copiedState, setCopiedState] = React.useState<"link" | "markdown" | null>(null);

  const applyFromSearch = React.useCallback(
    (search: string) => {
      if (search.trim() === "" || search === "?") {
        setHydratedFromUrl(true);
        return;
      }
      const { params, extraWarnings } = normalizeFriendlySpaceQuery(search);
      const decoded = decodeSpaceQuery(params);
      let hadInvalid = decoded.recoveredFromInvalidParams || extraWarnings.length > 0;
      let nextSim = decoded.state.simulation;
      let nextRackSlug = decoded.state.rackSlug;

      if (nextRackSlug !== undefined) {
        const model = getModelBySlug(nextRackSlug);
        if (model !== undefined) {
          const modelDims = getRackDimensionsFromModel(model.slug);
          if (modelDims !== null) {
            nextSim = {
              ...nextSim,
              ...(!params.has("rkh") && modelDims.rackHeightIn !== undefined
                ? { rackHeightIn: modelDims.rackHeightIn }
                : {}),
              ...(!params.has("rkd") && modelDims.rackDepthIn !== undefined
                ? { rackDepthIn: modelDims.rackDepthIn }
                : {}),
              ...(!params.has("rkw") && modelDims.rackOuterWidthIn !== undefined
                ? { rackOuterWidthIn: modelDims.rackOuterWidthIn }
                : {}),
            };
          }
        } else {
          hadInvalid = true;
          nextRackSlug = undefined;
        }
      }

      setActivePresetId(decoded.state.presetId);
      setSelectedRackSlug(nextRackSlug);
      setSimulation(nextSim);
      if (params.has("u")) {
        units.setUnitSystem(decoded.state.unitSystem);
      }
      setUrlWarningOpen(hadInvalid);
      setHydratedFromUrl(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        applyFromSearch(window.location.search);
      }
    });
    const onPopState = () => applyFromSearch(window.location.search);
    window.addEventListener("popstate", onPopState);
    return () => {
      active = false;
      window.removeEventListener("popstate", onPopState);
    };
  }, [applyFromSearch]);

  const buildShareState = React.useCallback((): SpaceShareState => {
    return {
      ...(activePresetId !== undefined ? { presetId: activePresetId } : {}),
      ...(selectedRackSlug !== undefined ? { rackSlug: selectedRackSlug } : {}),
      unitSystem: units.unitSystem,
      simulation,
    };
  }, [activePresetId, selectedRackSlug, units.unitSystem, simulation]);

  // Bidirectional URL Query String sync
  React.useEffect(() => {
    if (!hydratedFromUrl || typeof window === "undefined") {
      return;
    }
    const qs = encodeSpaceQuery(buildShareState());
    const nextUrl = `${window.location.pathname}${qs.length > 0 ? `?${qs}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [hydratedFromUrl, buildShareState]);

  // 0ms pure in-memory geometry & clearance evaluation via @powerrack/rack-core
  const evaluation = React.useMemo(() => evaluateSpaceClearances(simulation), [simulation]);
  const geometry = React.useMemo(() => buildSpaceBlueprintGeometry(simulation, evaluation), [simulation, evaluation]);

  const selectedModel = selectedRackSlug !== undefined ? getModelBySlug(selectedRackSlug) : undefined;
  const rackLabel =
    selectedModel !== undefined
      ? `${getBrandBySlug(selectedModel.brand_slug)?.name ?? selectedModel.brand_slug} ${selectedModel.name}`
      : undefined;

  const handleApplyPreset = (presetId: RoomPresetId) => {
    const preset = ROOM_PRESETS[presetId];
    setActivePresetId(presetId);
    setSimulation((prev) => ({
      ...prev,
      roomWidthIn: preset.widthIn,
      roomDepthIn: preset.depthIn,
      roomHeightIn: preset.heightIn,
      matThicknessIn: preset.defaultMatThicknessIn,
      floorSlopeInPerFt: preset.defaultFloorSlopeInPerFt,
    }));
  };

  const handleUpdateSimulation = (patch: Partial<SpaceSimulationInput>) => {
    if (patch.roomWidthIn !== undefined || patch.roomDepthIn !== undefined || patch.roomHeightIn !== undefined) {
      setActivePresetId(undefined);
    }
    setSimulation((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectCatalogRack = (modelSlug: string | undefined, variantId?: string) => {
    setSelectedRackSlug(modelSlug);
    if (modelSlug === undefined) {
      return;
    }
    const dims = getRackDimensionsFromModel(modelSlug, variantId);
    if (dims !== null) {
      setSimulation((prev) => ({ ...prev, ...dims }));
    }
  };

  const getCurrentShareUrl = (): string => {
    const qs = encodeSpaceQuery(buildShareState());
    if (typeof window !== "undefined") {
      return `${window.location.origin}${window.location.pathname}${qs.length > 0 ? `?${qs}` : ""}`;
    }
    return `https://powerrackwiki.com${translator.path("/space-simulator/")}${qs.length > 0 ? `?${qs}` : ""}`;
  };

  const copyText = async (text: string, kind: "link" | "markdown") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedState(kind);
    window.setTimeout(() => {
      setCopiedState((prev) => (prev === kind ? null : prev));
    }, 2000);
  };

  const handleExportPng = async () => {
    setExportError(false);
    setExportingPng(true);
    try {
      await exportBlueprintPng({
        geometry,
        simulation,
        unitSystem: units.unitSystem,
        locale,
        rackLabel,
      });
    } catch {
      setExportError(true);
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyMarkdown = () => {
    const md = formatSpaceMarkdown({
      ...(rackLabel !== undefined ? { rackLabel } : {}),
      simulation,
      evaluation,
      unitSystem: units.unitSystem,
      shareUrl: getCurrentShareUrl(),
    });
    void copyText(md, "markdown");
  };

  const roomCompactSummary = units.isMetric
    ? `${String(roundTo(inchesToMm(simulation.roomWidthIn, 1) / 1000, 2))}×${String(roundTo(inchesToMm(simulation.roomDepthIn, 1) / 1000, 2))}×${String(roundTo(inchesToMm(simulation.roomHeightIn, 1) / 1000, 2))} m`
    : `${formatFeetInches(inchesToMm(simulation.roomWidthIn, 1))} × ${formatFeetInches(inchesToMm(simulation.roomDepthIn, 1))} × ${formatFeetInches(inchesToMm(simulation.roomHeightIn, 1))}`;

  return (
    <div className="flex flex-col gap-5">
      {/* Corrupted URL warning banner */}
      {urlWarningOpen ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-status-l2-stroke/60 bg-status-l2-bg px-4 py-2.5 text-sm text-status-l2-fg"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
            <span>{copy.invalidUrlBanner}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={copy.dismissLabel}
            onClick={() => setUrlWarningOpen(false)}
          >
            <XIcon className="size-4" />
          </Button>
        </div>
      ) : null}

      {/* Header card (Clean pure engineering workspace: zero ads / zero affiliate buttons) */}
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-2xl leading-8 font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
              {translator.t("space.title")}
            </h1>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">{copy.subtitle}</p>
          </div>
          {renderSpaceStatusBadge(evaluation.overallStatus, copy.statusLabels[evaluation.overallStatus])}
        </div>
      </div>

      {/* <1024px Mobile/Tablet Compact Room Summary Bar & Controls Expander */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 lg:hidden">
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-foreground tabular-nums">{roomCompactSummary}</span>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {`${rackLabel ?? `Rack ${String(roundTo(simulation.rackHeightIn, 0))}"×${String(roundTo(simulation.rackDepthIn, 0))}"`} · ${copy.effectiveCeilingLabel}: ${units.isMetric ? `${String(roundTo(evaluation.effectiveCeiling.mm / 10, 1))} cm` : `${String(evaluation.effectiveCeiling.inches)}"`}`}
          </span>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={mobileControlsExpanded}
          onClick={() => setMobileControlsExpanded((prev) => !prev)}
        >
          <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
          <span>{mobileControlsExpanded ? copy.mobileControlsClose : copy.mobileControlsOpen}</span>
          {mobileControlsExpanded ? (
            <ChevronUpIcon className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronDownIcon className="size-3.5" aria-hidden="true" />
          )}
        </Button>
      </div>

      {/* Main Responsive Split Layout: >=1024px left 360px sticky + right blueprints; <1024px Scoreboard -> Blueprints -> Collapsible Controls */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* Desktop left 360px sticky control panel */}
        <aside className="hidden lg:sticky lg:top-[88px] lg:block lg:max-h-[calc(100vh-104px)] lg:overflow-y-auto lg:pr-1">
          <RoomControlsPanel
            locale={locale}
            copy={copy}
            simulation={simulation}
            activePresetId={activePresetId}
            selectedRackSlug={selectedRackSlug}
            onApplyPreset={handleApplyPreset}
            onUpdateSimulation={handleUpdateSimulation}
            onSelectCatalogRack={handleSelectCatalogRack}
          />
        </aside>

        {/* Right workspace column (on mobile renders first: 5-point Scoreboard -> 2D Blueprints -> Optional expanded Controls -> Bottom Action Bar) */}
        <div className="flex min-w-0 flex-col gap-5">
          {/* 5-Point Clearance Scoreboard with One-Click Fixes */}
          <ClearanceScoreboard
            copy={copy}
            simulation={simulation}
            evaluation={evaluation}
            unitSystem={units.unitSystem}
            onApplyQuickFix={handleUpdateSimulation}
          />

          {/* Dual 2D SVG Engineering Blueprints (side-by-side on xl/md, stacked on mobile) */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <GarageTopViewSvg
              geometry={geometry}
              simulation={simulation}
              unitSystem={units.unitSystem}
              locale={locale}
              rackLabel={rackLabel}
            />
            <GarageSideViewSvg
              geometry={geometry}
              simulation={simulation}
              unitSystem={units.unitSystem}
              locale={locale}
            />
          </div>

          {/* Mobile/Tablet expandable controls panel (collapsed by default on <1024px) */}
          {mobileControlsExpanded ? (
            <div className="lg:hidden">
              <RoomControlsPanel
                locale={locale}
                copy={copy}
                simulation={simulation}
                activePresetId={activePresetId}
                selectedRackSlug={selectedRackSlug}
                onApplyPreset={handleApplyPreset}
                onUpdateSimulation={handleUpdateSimulation}
                onSelectCatalogRack={handleSelectCatalogRack}
              />
            </div>
          ) : null}

          {/* Bottom Export & Share Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="brand" loading={exportingPng} onClick={() => void handleExportPng()}>
                {!exportingPng ? <DownloadIcon className="size-4" aria-hidden="true" /> : null}
                <span>{exportingPng ? copy.exportingPng : copy.exportPng}</span>
              </Button>

              <Button type="button" variant="outline" onClick={() => void copyText(getCurrentShareUrl(), "link")}>
                {copiedState === "link" ? (
                  <CheckIcon className="size-4 text-status-l1-fg" aria-hidden="true" />
                ) : (
                  <CopyIcon className="size-4" aria-hidden="true" />
                )}
                <span>{copiedState === "link" ? copy.copiedFeedback : copy.copyShareLink}</span>
              </Button>

              <Button type="button" variant="outline" onClick={handleCopyMarkdown}>
                {copiedState === "markdown" ? (
                  <CheckIcon className="size-4 text-status-l1-fg" aria-hidden="true" />
                ) : (
                  <FileCode2Icon className="size-4" aria-hidden="true" />
                )}
                <span>{copiedState === "markdown" ? copy.copiedFeedback : copy.copyRedditMd}</span>
              </Button>
            </div>

            {exportError ? (
              <span role="alert" className="text-xs font-medium text-status-l4-fg">
                {copy.exportFailed}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
