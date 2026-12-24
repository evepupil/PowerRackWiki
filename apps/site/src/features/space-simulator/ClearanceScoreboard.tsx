"use client";

import * as React from "react";
import { AlertTriangleIcon, CheckCircle2Icon, WrenchIcon, XCircleIcon } from "lucide-react";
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

interface FixRowItem {
  readonly id: string;
  readonly status: ClearanceStatus;
  readonly title: string;
  readonly deltaText: string;
  readonly explanation: string;
  readonly fixes: readonly QuickFixAction[];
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

function pillStatusClass(status: ClearanceStatus): string {
  switch (status) {
    case "safe":
      return "border-status-l1-stroke/45 bg-status-l1-bg/75 text-status-l1-fg";
    case "warn":
      return "border-dashed border-status-l2-stroke/70 bg-status-l2-bg/80 text-status-l2-fg";
    case "danger":
      return "border-status-l4-stroke/65 bg-status-l4-bg/85 text-status-l4-fg";
  }
}

function rowStatusClass(status: ClearanceStatus): string {
  switch (status) {
    case "safe":
      return "border-status-l1-stroke/40 bg-status-l1-bg/30";
    case "warn":
      return "border-status-l2-stroke/55 bg-status-l2-bg/35";
    case "danger":
      return "border-status-l4-stroke/55 bg-status-l4-bg/35";
  }
}

function StatusGlyph({ status, className }: { readonly status: ClearanceStatus; readonly className?: string }) {
  if (status === "safe") {
    return <CheckCircle2Icon className={cn("size-3.5 shrink-0 text-status-l1-fg", className)} aria-hidden="true" />;
  }
  if (status === "warn") {
    return <AlertTriangleIcon className={cn("size-3.5 shrink-0 text-status-l2-fg", className)} aria-hidden="true" />;
  }
  return <XCircleIcon className={cn("size-3.5 shrink-0 text-status-l4-fg", className)} aria-hidden="true" />;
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
  let offered80Rack = false;
  if (checks.rackHeight.status !== "safe") {
    const targetHeight = evaluation.effectiveCeiling.inches >= 83 ? 80 : 72;
    if (simulation.rackHeightIn > targetHeight) {
      if (targetHeight === 80) {
        offered80Rack = true;
      }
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
    if (simulation.rackHeightIn > 80 && !offered80Rack) {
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
      shortTitle: copy.shortChecks.plate_loading,
      title: copy.checks.plate_loading,
      value: fmtSigned(checks.plateLoading.value.inches, unitSystem),
      detail: `L ${fmtSigned(checks.plateLoading.leftClearance.inches, unitSystem)} / R ${fmtSigned(checks.plateLoading.rightClearance.inches, unitSystem)}`,
      status: checks.plateLoading.status,
      recs: checks.plateLoading.recommendations,
      fixes: plateFixes,
    },
    {
      id: "sleeve_pinch" as const,
      shortTitle: copy.shortChecks.sleeve_pinch,
      title: copy.checks.sleeve_pinch,
      value: fmtSigned(checks.sleevePinch.value.inches, unitSystem),
      detail: `${fmtSigned(checks.sleevePinch.perSideGap.inches, unitSystem)} / side`,
      status: checks.sleevePinch.status,
      recs: checks.sleevePinch.recommendations,
      fixes: [] as QuickFixAction[],
    },
    {
      id: "rack_height" as const,
      shortTitle: copy.shortChecks.rack_height,
      title: copy.checks.rack_height,
      value: fmtSigned(checks.rackHeight.value.inches, unitSystem, true),
      detail: `${copy.effectiveCeilingLabel} ${fmtSigned(evaluation.effectiveCeiling.inches, unitSystem)}`,
      status: checks.rackHeight.status,
      recs: checks.rackHeight.recommendations,
      fixes: rackHeightFixes,
    },
    {
      id: "pullup_headroom" as const,
      shortTitle: copy.shortChecks.pullup_headroom,
      title: copy.checks.pullup_headroom,
      value: fmtSigned(checks.pullupHeadroom.value.inches, unitSystem),
      detail: copy.pullupMounts[simulation.pullupMount],
      status: checks.pullupHeadroom.status,
      recs: checks.pullupHeadroom.recommendations,
      fixes: pullupFixes,
    },
    {
      id: "overhead_press" as const,
      shortTitle: copy.shortChecks.overhead_press,
      title: copy.checks.overhead_press,
      value: fmtSigned(checks.overheadPress.value.inches, unitSystem, true),
      detail: `Peak ${fmtSigned(checks.overheadPress.peakHeight.inches, unitSystem)}`,
      status: checks.overheadPress.status,
      recs: checks.overheadPress.recommendations,
      fixes: ohpFixes,
    },
  ];

  // Build ordered Room Fixes & Options rows (danger first, then warn, plus secondary advisories)
  const fixRows: FixRowItem[] = [];
  for (const card of coreCards) {
    if (card.status !== "safe" || card.fixes.length > 0) {
      const recText = card.recs[0] !== undefined ? copy.recommendations[card.recs[0]] : card.detail;
      fixRows.push({
        id: card.id,
        status: card.status,
        title: card.title,
        deltaText: `${copy.statusLabels[card.status]} · ${card.value}`,
        explanation: recText,
        fixes: card.fixes,
      });
    }
  }

  if (checks.inclineBench.hasShallowRackInterference) {
    fixRows.push({
      id: "incline_bench",
      status: checks.inclineBench.status,
      title: copy.checks.incline_bench,
      deltaText: copy.statusLabels[checks.inclineBench.status],
      explanation: copy.recommendations.move_incline_bench_outside_or_use_30in_rack,
      fixes: inclineFixes,
    });
  }

  if (checks.floorSlope.status !== "safe") {
    fixRows.push({
      id: "floor_slope",
      status: checks.floorSlope.status,
      title: copy.checks.floor_slope,
      deltaText: `${copy.statusLabels[checks.floorSlope.status]} · ${fmtSigned(checks.floorSlope.value.inches, unitSystem)}`,
      explanation: copy.recommendations.level_floor_platform_or_shim_rack,
      fixes: [],
    });
  }

  // Sort danger rows before warn rows so critical collisions sit at the top
  fixRows.sort((a, b) => {
    const rank = (s: ClearanceStatus) => (s === "danger" ? 0 : s === "warn" ? 1 : 2);
    return rank(a.status) - rank(b.status);
  });

  return (
    <div className="flex flex-col gap-3.5">
      {/* Compact single-row / wrapping 5-point traffic-light status pill strip */}
      <div className="flex flex-wrap items-center gap-2" aria-label={copy.scoreboardHeading}>
        {coreCards.map((card) => (
          <div
            key={card.id}
            data-check-id={card.id}
            data-check-status={card.status}
            title={`${card.title}: ${card.value} (${card.detail})`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs leading-4 font-medium tabular-nums",
              pillStatusClass(card.status),
            )}
          >
            <StatusGlyph status={card.status} />
            <span className="font-semibold">{card.shortTitle}</span>
            <span className="font-bold">{card.value}</span>
          </div>
        ))}
      </div>

      {/* Room Fixes & Options horizontal rows list (GolfSimWiki benchmark) */}
      <div className="flex flex-col gap-2 border-t border-border pt-3.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          <WrenchIcon className="size-3.5" aria-hidden="true" />
          <span>{copy.fixesHeading}</span>
        </div>

        {fixRows.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-status-l1-stroke/45 bg-status-l1-bg/40 px-3.5 py-2.5 text-xs font-medium text-status-l1-fg">
            <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{copy.allClearNotice}</span>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {fixRows.map((row) => (
              <div
                key={row.id}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3",
                  rowStatusClass(row.status),
                )}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <StatusGlyph status={row.status} className="mt-0.5 size-4" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">{row.title}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                          row.status === "danger"
                            ? "bg-status-l4-bg text-status-l4-fg"
                            : "bg-status-l2-bg text-status-l2-fg",
                        )}
                      >
                        {row.deltaText}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{row.explanation}</p>
                  </div>
                </div>

                {row.fixes.length > 0 ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                    {row.fixes.map((fix, idx) => (
                      <button
                        key={fix.id}
                        type="button"
                        onClick={() => onApplyQuickFix(fix.patch)}
                        className={cn(
                          "inline-flex h-8 items-center justify-center rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors",
                          idx === 0
                            ? "bg-foreground text-background hover:opacity-90"
                            : "border border-input bg-card text-foreground hover:border-foreground hover:bg-muted",
                        )}
                      >
                        {fix.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
