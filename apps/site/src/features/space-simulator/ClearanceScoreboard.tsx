"use client";

import * as React from "react";
import { AlertTriangleIcon, CheckCircle2Icon, SparklesIcon, XCircleIcon } from "lucide-react";
import { inchesToMm, roundTo, type UnitSystem } from "@powerrack/catalog";
import {
  BARBELL_PRESETS,
  PLATE_PRESETS,
  type ClearanceStatus,
  type SpaceEvaluationResult,
  type SpaceSimulationInput,
} from "@powerrack/rack-core";

import { Badge } from "@/components/ui";
import { cn } from "@/components/ui/cn";

import type { SpaceSimulatorCopy } from "./copy";

export interface ClearanceScoreboardProps {
  readonly copy: SpaceSimulatorCopy;
  readonly simulation: SpaceSimulationInput;
  readonly evaluation: SpaceEvaluationResult;
  readonly unitSystem: UnitSystem;
  readonly onApplyQuickFix: (patch: Partial<SpaceSimulationInput>) => void;
}

interface QuickFixAction {
  readonly id: string;
  readonly label: string;
  readonly patch: Partial<SpaceSimulationInput>;
}

function fmtSigned(inches: number, unitSystem: UnitSystem, forceSign = false): string {
  const sign = forceSign && inches > 0 ? "+" : inches < 0 ? "-" : "";
  const absIn = Math.abs(inches);
  if (unitSystem === "metric") {
    return `${sign}${String(roundTo(inchesToMm(absIn, 1) / 10, 1))} cm`;
  }
  return `${sign}${String(roundTo(absIn, 1))}"`;
}

export function renderSpaceStatusBadge(status: ClearanceStatus, label: string): React.ReactNode {
  if (status === "safe") {
    return (
      <Badge variant="safe">
        <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    );
  }
  if (status === "warn") {
    return (
      <Badge variant="warn">
        <AlertTriangleIcon className="size-3.5" aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    );
  }
  return (
    <Badge variant="danger">
      <XCircleIcon className="size-3.5" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

function cardBorderClass(status: ClearanceStatus): string {
  switch (status) {
    case "safe":
      return "border-status-l1-stroke/45 bg-card";
    case "warn":
      return "border-dashed border-status-l2-stroke/70 bg-status-l2-bg/25";
    case "danger":
      return "border-status-l4-stroke/70 bg-status-l4-bg/30";
  }
}

export function ClearanceScoreboard({
  copy,
  simulation,
  evaluation,
  unitSystem,
  onApplyQuickFix,
}: ClearanceScoreboardProps) {
  const { checks } = evaluation;

  const plateFixes: QuickFixAction[] = [];
  if (checks.plateLoading.status !== "safe") {
    if (simulation.barbellLengthIn > BARBELL_PRESETS.short_olympic.lengthIn + 0.2) {
      plateFixes.push({
        id: "short-bar",
        label: copy.quickFix.useShortBar,
        patch: {
          barbellLengthIn: BARBELL_PRESETS.short_olympic.lengthIn,
          barbellInnerCollarIn: BARBELL_PRESETS.short_olympic.innerCollarSpacingIn,
        },
      });
    }
    if (Math.abs(simulation.rackOffsetXIn) > 0.5) {
      plateFixes.push({
        id: "center-rack",
        label: copy.quickFix.centerRack,
        patch: { rackOffsetXIn: 0 },
      });
    }
  }

  const rackHeightFixes: QuickFixAction[] = [];
  if (checks.rackHeight.status !== "safe") {
    const targetHeight = evaluation.effectiveCeiling.inches >= 83 ? 80 : 72;
    if (simulation.rackHeightIn > targetHeight) {
      rackHeightFixes.push({
        id: "shorter-rack",
        label: targetHeight === 80 ? copy.quickFix.switch80Rack : copy.quickFix.switch72Rack,
        patch: { rackHeightIn: targetHeight },
      });
    }
  }

  const pullupFixes: QuickFixAction[] = [];
  if (checks.pullupHeadroom.status !== "safe") {
    if (simulation.pullupMount !== "inverted") {
      pullupFixes.push({
        id: "invert-pullup",
        label: copy.quickFix.invertPullup,
        patch: { pullupMount: "inverted" },
      });
    }
    if (simulation.rackHeightIn > 80) {
      pullupFixes.push({
        id: "switch-80-pu",
        label: copy.quickFix.switch80Rack,
        patch: { rackHeightIn: 80 },
      });
    }
  }

  const ohpFixes: QuickFixAction[] = [];
  if (
    checks.overheadPress.status === "danger" &&
    simulation.plateDiameterIn > PLATE_PRESETS.bumper_25lb.diameterIn + 0.2
  ) {
    ohpFixes.push({
      id: "use-25lb",
      label: copy.quickFix.switch25lbPlates,
      patch: { plateDiameterIn: PLATE_PRESETS.bumper_25lb.diameterIn },
    });
  }

  const inclineFixes: QuickFixAction[] = [];
  if (checks.inclineBench.hasShallowRackInterference) {
    inclineFixes.push(
      {
        id: "bench-out",
        label: copy.quickFix.moveBenchOut,
        patch: { benchPosition: "out" },
      },
      {
        id: "rack-30d",
        label: copy.quickFix.use30Depth,
        patch: { rackDepthIn: 30 },
      },
    );
  }

  const coreCards = [
    {
      id: "plate_loading" as const,
      title: copy.checks.plate_loading,
      value: fmtSigned(checks.plateLoading.value.inches, unitSystem),
      sub: `L ${fmtSigned(checks.plateLoading.leftClearance.inches, unitSystem)} / R ${fmtSigned(checks.plateLoading.rightClearance.inches, unitSystem)}`,
      status: checks.plateLoading.status,
      recs: checks.plateLoading.recommendations,
      fixes: plateFixes,
    },
    {
      id: "sleeve_pinch" as const,
      title: copy.checks.sleeve_pinch,
      value: fmtSigned(checks.sleevePinch.value.inches, unitSystem),
      sub: `${fmtSigned(checks.sleevePinch.perSideGap.inches, unitSystem)} / side`,
      status: checks.sleevePinch.status,
      recs: checks.sleevePinch.recommendations,
      fixes: [] as QuickFixAction[],
    },
    {
      id: "rack_height" as const,
      title: copy.checks.rack_height,
      value: fmtSigned(checks.rackHeight.value.inches, unitSystem, true),
      sub: `${copy.effectiveCeilingLabel} ${fmtSigned(evaluation.effectiveCeiling.inches, unitSystem)}`,
      status: checks.rackHeight.status,
      recs: checks.rackHeight.recommendations,
      fixes: rackHeightFixes,
    },
    {
      id: "pullup_headroom" as const,
      title: copy.checks.pullup_headroom,
      value: fmtSigned(checks.pullupHeadroom.value.inches, unitSystem),
      sub: copy.pullupMounts[simulation.pullupMount],
      status: checks.pullupHeadroom.status,
      recs: checks.pullupHeadroom.recommendations,
      fixes: pullupFixes,
    },
    {
      id: "overhead_press" as const,
      title: copy.checks.overhead_press,
      value: fmtSigned(checks.overheadPress.value.inches, unitSystem, true),
      sub: `Peak ${fmtSigned(checks.overheadPress.peakHeight.inches, unitSystem)}`,
      status: checks.overheadPress.status,
      recs: checks.overheadPress.recommendations,
      fixes: ohpFixes,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* 5 Core Traffic-Light Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
        {coreCards.map((card) => (
          <div
            key={card.id}
            data-check-id={card.id}
            data-check-status={card.status}
            className={cn("flex flex-col gap-2 rounded-xl border p-3.5", cardBorderClass(card.status))}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs leading-4 font-semibold text-muted-foreground">{card.title}</span>
              {renderSpaceStatusBadge(card.status, copy.statusLabels[card.status])}
            </div>

            <div className="text-2xl leading-7 font-bold tracking-tight text-foreground tabular-nums">{card.value}</div>
            <div className="text-[11px] text-muted-foreground tabular-nums">{card.sub}</div>

            {card.recs[0] !== undefined ? (
              <p className="text-[11px] leading-4 text-foreground/85">{copy.recommendations[card.recs[0]]}</p>
            ) : null}

            {card.fixes.length > 0 ? (
              <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                {card.fixes.map((fix) => (
                  <button
                    key={fix.id}
                    type="button"
                    onClick={() => onApplyQuickFix(fix.patch)}
                    className="inline-flex items-center gap-1 rounded-full border border-brand/50 bg-brand px-2.5 py-1 text-[11px] font-semibold text-brand-foreground transition-opacity hover:brightness-95"
                  >
                    <SparklesIcon className="size-3" aria-hidden="true" />
                    <span>{fix.label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* Secondary advisories: Shallow-rack incline bench interference & garage drainage slope */}
      {checks.inclineBench.hasShallowRackInterference || checks.floorSlope.status !== "safe" ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {checks.inclineBench.hasShallowRackInterference ? (
            <div
              className={cn(
                "flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 text-xs",
                cardBorderClass(checks.inclineBench.status),
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{copy.checks.incline_bench}</span>
                {renderSpaceStatusBadge(checks.inclineBench.status, copy.statusLabels[checks.inclineBench.status])}
              </div>
              <p className="text-foreground/85">{copy.recommendations.move_incline_bench_outside_or_use_30in_rack}</p>
              <div className="flex flex-wrap gap-1.5">
                {inclineFixes.map((fix) => (
                  <button
                    key={fix.id}
                    type="button"
                    onClick={() => onApplyQuickFix(fix.patch)}
                    className="inline-flex items-center gap-1 rounded-full border border-brand/50 bg-brand px-2.5 py-1 text-[11px] font-semibold text-brand-foreground hover:brightness-95"
                  >
                    <SparklesIcon className="size-3" aria-hidden="true" />
                    <span>{fix.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {checks.floorSlope.status !== "safe" ? (
            <div
              className={cn(
                "flex flex-col gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs",
                cardBorderClass(checks.floorSlope.status),
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {`${copy.checks.floor_slope} (${fmtSigned(checks.floorSlope.value.inches, unitSystem)})`}
                </span>
                {renderSpaceStatusBadge(checks.floorSlope.status, copy.statusLabels[checks.floorSlope.status])}
              </div>
              <p className="text-foreground/85">{copy.recommendations.level_floor_platform_or_shim_rack}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
