"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";
import { inchesToMm, mmToInches, roundTo } from "@powerrack/catalog/units";
import {
  BARBELL_PRESETS,
  BARBELL_PRESET_IDS,
  PLATE_PRESETS,
  PLATE_PRESET_IDS,
  PULLUP_MOUNT_MODES,
  ROOM_PRESETS,
  ROOM_PRESET_IDS,
  type BenchPosition,
  type PullupMountMode,
  type RoomPresetId,
  type SpaceSimulationInput,
} from "@powerrack/rack-core/space";

import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
} from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { getAllModels, getBrandBySlug, getModelBySlug, getVariantsByModel } from "@/lib/catalog-data";
import { useTranslator } from "@/lib/i18n-context";
import { useUnits } from "@/lib/unit-context";

import type { SpaceSimulatorCopy } from "./copy";
import { getVariantEffectiveDepthMm } from "./workbench-logic";

export interface RoomControlsPanelProps {
  readonly locale: Locale;
  readonly copy: SpaceSimulatorCopy;
  readonly simulation: SpaceSimulationInput;
  readonly activePresetId: RoomPresetId | undefined;
  readonly selectedRackSlug: string | undefined;
  readonly onApplyPreset: (presetId: RoomPresetId) => void;
  readonly onUpdateSimulation: (patch: Partial<SpaceSimulationInput>) => void;
  readonly onSelectCatalogRack: (modelSlug: string | undefined, variantId?: string) => void;
}

interface DimensionSliderFieldProps {
  readonly label: string;
  readonly valueIn: number;
  readonly minIn: number;
  readonly maxIn: number;
  readonly stepIn: number;
  readonly unitMode: "imperial" | "metric";
  readonly displayUnit: "in" | "ft" | "cm" | "mm";
  readonly validRangePrefix: string;
  readonly onChangeIn: (nextIn: number) => void;
}

function toDisplay(inches: number, displayUnit: DimensionSliderFieldProps["displayUnit"]): number {
  switch (displayUnit) {
    case "ft":
      return roundTo(inches / 12, 2);
    case "in":
      return roundTo(inches, 2);
    case "cm":
      return roundTo(inchesToMm(inches, 2) / 10, 1);
    case "mm":
      return Math.round(inchesToMm(inches, 1));
  }
}

function fromDisplay(val: number, displayUnit: DimensionSliderFieldProps["displayUnit"]): number {
  switch (displayUnit) {
    case "ft":
      return val * 12;
    case "in":
      return val;
    case "cm":
      return mmToInches(val * 10, 4);
    case "mm":
      return mmToInches(val, 4);
  }
}

function DimensionSliderField({
  label,
  valueIn,
  minIn,
  maxIn,
  stepIn,
  displayUnit,
  validRangePrefix,
  onChangeIn,
}: DimensionSliderFieldProps) {
  const formattedVal = String(toDisplay(valueIn, displayUnit));
  const [draft, setDraft] = React.useState<string>(formattedVal);
  const [isEditing, setIsEditing] = React.useState<boolean>(false);

  const displayedInput = isEditing ? draft : formattedVal;
  const parsedNum = Number(displayedInput);
  const parsedIn = Number.isFinite(parsedNum) ? fromDisplay(parsedNum, displayUnit) : Number.NaN;
  const isOutOfRange = isEditing && (!Number.isFinite(parsedIn) || parsedIn < minIn || parsedIn > maxIn);

  const minDisplay = toDisplay(minIn, displayUnit);
  const maxDisplay = toDisplay(maxIn, displayUnit);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-1">
          <Input
            type="number"
            aria-label={label}
            aria-invalid={isOutOfRange}
            value={displayedInput}
            step={displayUnit === "ft" ? "0.5" : displayUnit === "cm" ? "1" : displayUnit === "mm" ? "10" : "0.5"}
            onFocus={() => {
              setDraft(formattedVal);
              setIsEditing(true);
            }}
            onChange={(e) => {
              const next = e.target.value;
              setDraft(next);
              const num = Number(next);
              if (Number.isFinite(num)) {
                const nextInches = fromDisplay(num, displayUnit);
                if (nextInches >= minIn && nextInches <= maxIn) {
                  onChangeIn(roundTo(nextInches, 2));
                }
              }
            }}
            onBlur={() => {
              setIsEditing(false);
              const num = Number(draft);
              if (Number.isFinite(num)) {
                const clamped = Math.min(maxIn, Math.max(minIn, fromDisplay(num, displayUnit)));
                onChangeIn(roundTo(clamped, 2));
              }
            }}
            className="h-7 w-20 px-2 text-right text-xs tabular-nums"
          />
          <span className="w-7 text-[11px] font-medium text-muted-foreground">{displayUnit}</span>
        </div>
      </div>

      <Slider
        value={[Math.min(maxIn, Math.max(minIn, valueIn))]}
        min={minIn}
        max={maxIn}
        step={stepIn}
        onValueChange={(vals) => {
          const next = vals[0];
          if (next !== undefined) {
            onChangeIn(roundTo(next, 2));
          }
        }}
        aria-label={label}
      />

      {isOutOfRange ? (
        <p className="text-[11px] font-medium text-status-l4-fg tabular-nums">
          {`${validRangePrefix} ${String(minDisplay)}–${String(maxDisplay)} ${displayUnit}`}
        </p>
      ) : null}
    </div>
  );
}

export function RoomControlsPanel({
  copy,
  simulation,
  activePresetId,
  selectedRackSlug,
  onApplyPreset,
  onUpdateSimulation,
  onSelectCatalogRack,
}: RoomControlsPanelProps) {
  const translator = useTranslator();
  const units = useUnits();
  const allModels = getAllModels();

  const selectedModel = selectedRackSlug !== undefined ? getModelBySlug(selectedRackSlug) : undefined;
  const selectedVariants = React.useMemo(
    () => (selectedModel !== undefined ? getVariantsByModel(selectedModel.slug) : []),
    [selectedModel],
  );

  const activeBarbellPreset = BARBELL_PRESET_IDS.find(
    (id) => Math.abs(BARBELL_PRESETS[id].lengthIn - simulation.barbellLengthIn) < 0.15,
  );
  const activePlatePreset = PLATE_PRESET_IDS.find(
    (id) => Math.abs(PLATE_PRESETS[id].diameterIn - simulation.plateDiameterIn) < 0.15,
  );

  const majorUnit = units.isMetric ? "cm" : "ft";
  const detailUnit = units.isMetric ? "cm" : "in";
  const fineUnit = units.isMetric ? "mm" : "in";

  return (
    <Card className="p-4">
      <CardContent className="gap-5">
        {/* 1. 4 Room Presets */}
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {copy.roomPresetsHeading}
          </h2>
          <div className="grid grid-cols-2 gap-1.5">
            {ROOM_PRESET_IDS.map((id) => {
              const isSelected = activePresetId === id;
              const presetCopy = copy.roomPresets[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onApplyPreset(id)}
                  className={cn(
                    "flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors",
                    isSelected
                      ? "border-foreground bg-foreground/5 text-foreground ring-1 ring-foreground/15"
                      : "border-input bg-card text-foreground hover:border-foreground/60",
                  )}
                >
                  <span className="text-xs font-semibold leading-4">{presetCopy.short}</span>
                  <span className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                    {units.isMetric ? presetCopy.dimsMetric : presetCopy.dimsImperial}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Room & Ceiling Dimensions */}
        <section className="flex flex-col gap-3 border-t border-border pt-4">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {copy.roomDimensionsHeading}
          </h2>

          <DimensionSliderField
            label={copy.roomWidthLabel}
            valueIn={simulation.roomWidthIn}
            minIn={72}
            maxIn={360}
            stepIn={2}
            unitMode={units.unitSystem}
            displayUnit={majorUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(roomWidthIn) => onUpdateSimulation({ roomWidthIn })}
          />

          <DimensionSliderField
            label={copy.roomDepthLabel}
            valueIn={simulation.roomDepthIn}
            minIn={84}
            maxIn={360}
            stepIn={2}
            unitMode={units.unitSystem}
            displayUnit={majorUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(roomDepthIn) => onUpdateSimulation({ roomDepthIn })}
          />

          <DimensionSliderField
            label={copy.roomHeightLabel}
            valueIn={simulation.roomHeightIn}
            minIn={72}
            maxIn={168}
            stepIn={1}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(roomHeightIn) => onUpdateSimulation({ roomHeightIn })}
          />

          <DimensionSliderField
            label={copy.matThicknessLabel}
            valueIn={simulation.matThicknessIn}
            minIn={0}
            maxIn={4}
            stepIn={0.25}
            unitMode={units.unitSystem}
            displayUnit={fineUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(matThicknessIn) => onUpdateSimulation({ matThicknessIn })}
          />

          <DimensionSliderField
            label={copy.obstructionLabel}
            valueIn={simulation.ceilingObstructionIn}
            minIn={0}
            maxIn={24}
            stepIn={0.5}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(ceilingObstructionIn) => onUpdateSimulation({ ceilingObstructionIn })}
          />

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">{copy.floorSlopeLabel}</span>
              <span className="font-semibold text-muted-foreground tabular-nums">
                {units.isMetric
                  ? `${String(roundTo((simulation.floorSlopeInPerFt / 12) * 1000, 1))} mm/m`
                  : `${String(roundTo(simulation.floorSlopeInPerFt, 3))} in/ft`}
              </span>
            </div>
            <Slider
              value={[simulation.floorSlopeInPerFt]}
              min={0}
              max={0.5}
              step={0.025}
              onValueChange={(vals) => {
                const next = vals[0];
                if (next !== undefined) {
                  onUpdateSimulation({ floorSlopeInPerFt: roundTo(next, 3) });
                }
              }}
              aria-label={copy.floorSlopeLabel}
            />
          </div>
        </section>

        {/* 3. Lifter, Barbell & Bumper Plates */}
        <section className="flex flex-col gap-3 border-t border-border pt-4">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {copy.lifterAndBarHeading}
          </h2>

          <DimensionSliderField
            label={copy.userHeightLabel}
            valueIn={simulation.userHeightIn}
            minIn={54}
            maxIn={84}
            stepIn={1}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(userHeightIn) => onUpdateSimulation({ userHeightIn })}
          />

          {/* Barbell presets */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-foreground">{copy.barbellPresetLabel}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {BARBELL_PRESET_IDS.map((id) => {
                const preset = BARBELL_PRESETS[id];
                const active = activeBarbellPreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateSimulation({
                        barbellLengthIn: preset.lengthIn,
                        barbellInnerCollarIn: preset.innerCollarSpacingIn,
                      })
                    }
                    className={cn(
                      "rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition-colors",
                      active
                        ? "border-foreground bg-foreground font-semibold text-background"
                        : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                    )}
                  >
                    {copy.barbellPresets[id]}
                  </button>
                );
              })}
            </div>
            <DimensionSliderField
              label={copy.barbellCustomLabel}
              valueIn={simulation.barbellLengthIn}
              minIn={60}
              maxIn={96}
              stepIn={0.5}
              unitMode={units.unitSystem}
              displayUnit={detailUnit}
              validRangePrefix={copy.validRangePrefix}
              onChangeIn={(barbellLengthIn) => onUpdateSimulation({ barbellLengthIn })}
            />
          </div>

          {/* Bumper plate diameter presets */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-foreground">{copy.platePresetLabel}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {PLATE_PRESET_IDS.map((id) => {
                const preset = PLATE_PRESETS[id];
                const active = activePlatePreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSimulation({ plateDiameterIn: preset.diameterIn })}
                    className={cn(
                      "rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition-colors",
                      active
                        ? "border-foreground bg-foreground font-semibold text-background"
                        : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                    )}
                  >
                    {copy.platePresets[id]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Linked 90 Catalog Racks & Rack Dimensions */}
        <section className="flex flex-col gap-3 border-t border-border pt-4">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {copy.rackSetupHeading}
          </h2>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-foreground">{copy.catalogRackLabel}</label>
            <Select
              value={selectedRackSlug ?? "__custom__"}
              onValueChange={(val) => onSelectCatalogRack(val === "__custom__" ? undefined : val)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__custom__">{copy.customRackOption}</SelectItem>
                {allModels.map((model) => {
                  const brand = getBrandBySlug(model.brand_slug);
                  return (
                    <SelectItem key={model.slug} value={model.slug}>
                      {`${brand?.name ?? model.brand_slug} ${model.name}`}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {selectedModel !== undefined && selectedVariants.length > 1 ? (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground">{copy.variantLabel}</label>
              <div className="flex flex-wrap gap-1.5">
                {selectedVariants.map((variant) => {
                  const vH = roundTo(mmToInches(variant.height_mm, 2), 1);
                  const vD = roundTo(mmToInches(getVariantEffectiveDepthMm(variant), 2), 1);
                  const isCurrent =
                    Math.abs(simulation.rackHeightIn - vH) < 0.8 && Math.abs(simulation.rackDepthIn - vD) < 0.8;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => onSelectCatalogRack(selectedModel.slug, variant.id)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-medium tabular-nums transition-colors",
                        isCurrent
                          ? "border-foreground bg-foreground font-semibold text-background"
                          : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                      )}
                    >
                      {`${variant.height_nominal} × ${variant.depth_nominal}`}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {selectedModel !== undefined ? (
            <Button asChild variant="outline" size="xs" className="w-fit">
              <Link href={translator.path(`/compatibility/?mode=discover&rack=${selectedModel.slug}`)}>
                <span>{copy.checkCompatForRack}</span>
                <ExternalLinkIcon className="size-3" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}

          <DimensionSliderField
            label={copy.rackHeightLabel}
            valueIn={simulation.rackHeightIn}
            minIn={68}
            maxIn={108}
            stepIn={1}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(rackHeightIn) => onUpdateSimulation({ rackHeightIn })}
          />

          <DimensionSliderField
            label={copy.rackDepthLabel}
            valueIn={simulation.rackDepthIn}
            minIn={16}
            maxIn={100}
            stepIn={1}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(rackDepthIn) => onUpdateSimulation({ rackDepthIn })}
          />

          <DimensionSliderField
            label={copy.rackOuterWidthLabel}
            valueIn={simulation.rackOuterWidthIn}
            minIn={42}
            maxIn={52}
            stepIn={0.5}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(rackOuterWidthIn) => onUpdateSimulation({ rackOuterWidthIn })}
          />

          <DimensionSliderField
            label={copy.cableRearDepthLabel}
            valueIn={simulation.cableRearDepthIn}
            minIn={0}
            maxIn={24}
            stepIn={1}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(cableRearDepthIn) => onUpdateSimulation({ cableRearDepthIn })}
          />

          <DimensionSliderField
            label={copy.backWallGapLabel}
            valueIn={simulation.rackBackWallGapIn}
            minIn={0}
            maxIn={48}
            stepIn={1}
            unitMode={units.unitSystem}
            displayUnit={detailUnit}
            validRangePrefix={copy.validRangePrefix}
            onChangeIn={(rackBackWallGapIn) => onUpdateSimulation({ rackBackWallGapIn })}
          />

          {/* Pull-up bar mount mode */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-foreground">{copy.pullupMountLabel}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {PULLUP_MOUNT_MODES.map((mode: PullupMountMode) => {
                const active = simulation.pullupMount === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSimulation({ pullupMount: mode })}
                    className={cn(
                      "rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition-colors",
                      active
                        ? "border-foreground bg-foreground font-semibold text-background"
                        : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                    )}
                  >
                    {copy.pullupMounts[mode]}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Incline Bench Check */}
        <section className="flex flex-col gap-3 border-t border-border pt-4">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {copy.benchSetupHeading}
          </h2>

          <div className="grid grid-cols-2 gap-1.5">
            {(["in", "out"] as readonly BenchPosition[]).map((pos) => {
              const active = simulation.benchPosition === pos;
              return (
                <button
                  key={pos}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSimulation({ benchPosition: pos })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground font-semibold text-background"
                      : "border-input bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                  )}
                >
                  {copy.benchPositions[pos]}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">{copy.inclineAngleLabel}</span>
              <span className="font-semibold text-foreground tabular-nums">{`${String(simulation.inclineAngleDeg)}°`}</span>
            </div>
            <Slider
              value={[simulation.inclineAngleDeg]}
              min={0}
              max={60}
              step={5}
              onValueChange={(vals) => {
                const next = vals[0];
                if (next !== undefined) {
                  onUpdateSimulation({ inclineAngleDeg: next });
                }
              }}
              aria-label={copy.inclineAngleLabel}
            />
          </div>
        </section>
      </CardContent>
    </Card>
  );
}

// Keep ROOM_PRESETS referenced so types stay aligned
void ROOM_PRESETS;
