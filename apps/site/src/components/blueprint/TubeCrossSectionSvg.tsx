"use client";

import * as React from "react";
import type { CompatibilityLevel, Locale, UnitSystem } from "@powerrack/catalog";
import { inchesToMm, mmToInches, roundTo } from "@powerrack/catalog/units";

import { cn } from "@/components/ui/cn";

export interface TubeCrossSectionSvgProps {
  readonly rackLabel: string;
  readonly rackTubeFrontMm: number;
  readonly rackTubeSideMm: number;
  readonly targetLabel: string;
  readonly targetTubeFrontMm: number | null;
  readonly targetTubeSideMm: number | null;
  readonly rackHoleDiameterMm: number;
  readonly pinDiameterMm: number | null;
  readonly level: CompatibilityLevel;
  readonly recommendedShimMm: number | null;
  readonly unitSystem: UnitSystem;
  readonly locale: Locale;
  readonly className?: string | undefined;
}

interface SvgCopy {
  readonly uprightSectionTitle: string;
  readonly pinHoleTitle: string;
  readonly uprightLabel: string;
  readonly bracketLabel: string;
  readonly shimCallout: string;
  readonly holeLabel: string;
  readonly pinLabel: string;
  readonly sleeveLabel: string;
  readonly bindLabel: string;
  readonly tooLooseLabel: string;
  readonly naPin: string;
}

const SVG_COPY: Record<Locale, SvgCopy> = {
  en: {
    uprightSectionTitle: "UPRIGHT vs WRAP BRACKET",
    pinHoleTitle: "HOLE vs PIN CLEARANCE",
    uprightLabel: "Post",
    bracketLabel: "Bracket",
    shimCallout: "UHMW",
    holeLabel: "Hole",
    pinLabel: "Pin",
    sleeveLabel: "Sleeve",
    bindLabel: "BIND",
    tooLooseLabel: "TOO LOOSE",
    naPin: "No pin",
  },
  de: {
    uprightSectionTitle: "PFOSTEN vs HALTERUNG",
    pinHoleTitle: "LOCH vs BOLZEN",
    uprightLabel: "Pfosten",
    bracketLabel: "Halter",
    shimCallout: "UHMW",
    holeLabel: "Loch",
    pinLabel: "Bolzen",
    sleeveLabel: "Hülse",
    bindLabel: "KLEMMT",
    tooLooseLabel: "ZU WEIT",
    naPin: "Ohne Bolzen",
  },
  fr: {
    uprightSectionTitle: "MONTANT vs ÉTRIER",
    pinHoleTitle: "TROU vs AXE",
    uprightLabel: "Montant",
    bracketLabel: "Étrier",
    shimCallout: "UHMW",
    holeLabel: "Trou",
    pinLabel: "Axe",
    sleeveLabel: "Bague",
    bindLabel: "BLOQUÉ",
    tooLooseLabel: "TROP LARGE",
    naPin: "Sans axe",
  },
  es: {
    uprightSectionTitle: "POSTE vs ABRAZADERA",
    pinHoleTitle: "ORIFICIO vs PASADOR",
    uprightLabel: "Poste",
    bracketLabel: "Soporte",
    shimCallout: "UHMW",
    holeLabel: "Orificio",
    pinLabel: "Pasador",
    sleeveLabel: "Casquillo",
    bindLabel: "BLOQUEO",
    tooLooseLabel: "HOLGURA EXCESIVA",
    naPin: "Sin pasador",
  },
  ja: {
    uprightSectionTitle: "支柱 vs ブラケット断面",
    pinHoleTitle: "穴径 vs ピン径",
    uprightLabel: "支柱",
    bracketLabel: "金具",
    shimCallout: "UHMW",
    holeLabel: "穴径",
    pinLabel: "ピン",
    sleeveLabel: "ブッシュ",
    bindLabel: "干渉",
    tooLooseLabel: "過大隙間",
    naPin: "ピンなし",
  },
  zh: {
    uprightSectionTitle: "立柱断面 vs 包覆卡口",
    pinHoleTitle: "孔径 vs 插销余量",
    uprightLabel: "立柱",
    bracketLabel: "卡口",
    shimCallout: "UHMW 垫片",
    holeLabel: "孔径",
    pinLabel: "插销",
    sleeveLabel: "变径衬套",
    bindLabel: "卡死",
    tooLooseLabel: "间隙过大",
    naPin: "无插销",
  },
};

function levelVisuals(level: CompatibilityLevel): {
  readonly stroke: string;
  readonly bg: string;
  readonly fg: string;
  readonly dashArray: string | undefined;
  readonly hatched: boolean;
} {
  switch (level) {
    case "L1_exact_fit":
      return {
        stroke: "var(--status-l1-stroke)",
        bg: "var(--status-l1-bg)",
        fg: "var(--status-l1-fg)",
        dashArray: undefined,
        hatched: false,
      };
    case "L2_minor_play":
      return {
        stroke: "var(--status-l2-stroke)",
        bg: "var(--status-l2-bg)",
        fg: "var(--status-l2-fg)",
        dashArray: "4 4",
        hatched: false,
      };
    case "L3_adapter_required":
      return {
        stroke: "var(--status-l3-stroke)",
        bg: "var(--status-l3-bg)",
        fg: "var(--status-l3-fg)",
        dashArray: "6 3 2 3",
        hatched: false,
      };
    case "L4_incompatible":
      return {
        stroke: "var(--status-l4-stroke)",
        bg: "var(--status-l4-bg)",
        fg: "var(--status-l4-fg)",
        dashArray: undefined,
        hatched: true,
      };
  }
}

function fmtDim(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${String(roundTo(mmToInches(mm, 3), 2))}" (${String(roundTo(mm, 1))}mm)`;
  }
  return `${String(roundTo(mm, 1))} mm`;
}

function fmtSignedDelta(deltaMm: number): string {
  const rounded = roundTo(deltaMm, 2);
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded.toFixed(2)} mm`;
}

/**
 * 2D 工程断面公差图：左侧展示方管立柱（0px 直角）与包覆卡口及建议 UHMW 垫片位，
 * 右侧展示孔径与插销同心截面及衬套/干涉余量。零过渡动画，0ms 瞬时重绘。
 */
export function TubeCrossSectionSvg({
  rackLabel,
  rackTubeFrontMm,
  rackTubeSideMm,
  targetLabel,
  targetTubeFrontMm,
  targetTubeSideMm,
  rackHoleDiameterMm,
  pinDiameterMm,
  level,
  recommendedShimMm,
  unitSystem,
  locale,
  className,
}: TubeCrossSectionSvgProps) {
  const uid = React.useId().replaceAll(":", "");
  const copy = SVG_COPY[locale];
  const vis = levelVisuals(level);

  const effectiveTargetFront = targetTubeFrontMm ?? rackTubeFrontMm;
  const effectiveTargetSide = targetTubeSideMm ?? rackTubeSideMm;
  const deltaFrontMm = roundTo(effectiveTargetFront - rackTubeFrontMm, 2);
  const deltaSideMm = roundTo(effectiveTargetSide - rackTubeSideMm, 2);
  const hasWrapComparison = targetTubeFrontMm !== null && targetTubeSideMm !== null;

  // Normalize upright rendering inside left box (center at x=122, y=118)
  const maxTubeMm = Math.max(rackTubeFrontMm, rackTubeSideMm, 80);
  const pxPerMm = 76 / maxTubeMm;
  const postW = roundTo(rackTubeFrontMm * pxPerMm, 1);
  const postH = roundTo(rackTubeSideMm * pxPerMm, 1);
  const postCx = 122;
  const postCy = 118;
  const postX = roundTo(postCx - postW / 2, 1);
  const postY = roundTo(postCy - postH / 2, 1);
  const wallPx = Math.max(4, roundTo(3.2 * pxPerMm, 1));

  // Exaggerate visual gap gently so 1.2mm difference is unmistakably readable in 2D engineering schematic
  const visualGapX = hasWrapComparison
    ? deltaFrontMm < -0.1
      ? -Math.min(7, Math.max(3, Math.abs(deltaFrontMm) * 2.2))
      : Math.min(13, Math.max(deltaFrontMm > 0.1 ? 3 : 0.8, deltaFrontMm * 4.5))
    : 1;
  const visualGapY = hasWrapComparison
    ? deltaSideMm < -0.1
      ? -Math.min(7, Math.max(3, Math.abs(deltaSideMm) * 2.2))
      : Math.min(13, Math.max(deltaSideMm > 0.1 ? 3 : 0.8, deltaSideMm * 4.5))
    : 1;

  const bracketInnerX = roundTo(postX - visualGapX, 1);
  const bracketInnerW = roundTo(postW + visualGapX * 2, 1);
  const bracketInnerY = roundTo(postY - visualGapY, 1);
  const bracketInnerH = roundTo(postH + visualGapY * 2, 1);
  const bracketThick = 7;

  const isBind = hasWrapComparison && (deltaFrontMm < -0.5 || deltaSideMm < -0.5);
  const isExcessiveGap = hasWrapComparison && (deltaFrontMm > 1.8 || deltaSideMm > 1.8);
  const isTubeIncompatible = isBind || isExcessiveGap;
  const showShim = hasWrapComparison && recommendedShimMm !== null && recommendedShimMm > 0 && !isTubeIncompatible;

  // Right panel: concentric hole & pin (center at x=336, y=116)
  const pinCx = 336;
  const pinCy = 116;
  const maxDiaMm = Math.max(rackHoleDiameterMm, pinDiameterMm ?? 0, 26);
  const pinScale = 30 / (maxDiaMm / 2);
  const holeR = roundTo((rackHoleDiameterMm / 2) * pinScale, 1);
  const pinR = pinDiameterMm !== null ? roundTo((pinDiameterMm / 2) * pinScale, 1) : 0;
  const pinClearanceMm = pinDiameterMm !== null ? roundTo(rackHoleDiameterMm - pinDiameterMm, 2) : null;
  const pinTooLarge = pinClearanceMm !== null && pinClearanceMm < -0.2;
  const needsSleeve = pinClearanceMm !== null && pinClearanceMm > 2.2;

  const shimInInches = recommendedShimMm !== null ? roundTo(mmToInches(recommendedShimMm, 4), 3) : null;
  const ariaSummary = [
    `${rackLabel} (${String(roundTo(rackTubeFrontMm, 1))}×${String(roundTo(rackTubeSideMm, 1))}mm, ${String(roundTo(rackHoleDiameterMm, 1))}mm hole)`,
    hasWrapComparison
      ? `vs ${targetLabel} (${String(roundTo(effectiveTargetFront, 1))}×${String(roundTo(effectiveTargetSide, 1))}mm, delta ${fmtSignedDelta(deltaFrontMm)})`
      : `vs ${targetLabel}`,
    showShim && recommendedShimMm !== null ? `recommended UHMW shim ${String(recommendedShimMm)}mm per side` : null,
    pinDiameterMm !== null && pinClearanceMm !== null
      ? `pin ${String(roundTo(pinDiameterMm, 1))}mm, clearance ${fmtSignedDelta(pinClearanceMm)}`
      : null,
  ]
    .filter((part): part is string => part !== null)
    .join("; ");

  // Avoid unused import warning while keeping precision helpers consistent
  void inchesToMm;

  return (
    <div className={cn("overflow-hidden rounded-lg border border-border bg-card", className)}>
      <svg viewBox="0 0 430 226" role="img" aria-label={ariaSummary} className="block h-auto w-full select-none">
        <defs>
          <pattern id={`grid-${uid}`} width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="0.8" fill="var(--blueprint-grid)" />
          </pattern>
          <pattern id={`hatch-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="var(--status-l4-bg)" fillOpacity="0.65" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--status-l4-stroke)" strokeWidth="2" />
          </pattern>
        </defs>

        {/* Dot matrix canvas */}
        <rect x="0" y="0" width="430" height="226" fill="var(--card)" />
        <rect x="8" y="8" width="234" height="210" fill={`url(#grid-${uid})`} stroke="var(--border)" strokeWidth="1" />
        <rect
          x="250"
          y="8"
          width="172"
          height="210"
          fill={`url(#grid-${uid})`}
          stroke="var(--border)"
          strokeWidth="1"
        />

        {/* Section headers */}
        <text x="16" y="24" fill="var(--muted-foreground)" fontSize="10" fontWeight="600" letterSpacing="0.06em">
          {copy.uprightSectionTitle}
        </text>
        <text x="258" y="24" fill="var(--muted-foreground)" fontSize="10" fontWeight="600" letterSpacing="0.06em">
          {copy.pinHoleTitle}
        </text>

        {/* LEFT PANEL: Wrap bracket (3-sided U channel, 0px sharp corners) */}
        {hasWrapComparison ? (
          <g>
            {/* Outer bracket C-shape wrapping left, top, right */}
            <path
              d={[
                `M ${String(bracketInnerX - bracketThick)} ${String(bracketInnerY + bracketInnerH)}`,
                `L ${String(bracketInnerX - bracketThick)} ${String(bracketInnerY - bracketThick)}`,
                `L ${String(bracketInnerX + bracketInnerW + bracketThick)} ${String(bracketInnerY - bracketThick)}`,
                `L ${String(bracketInnerX + bracketInnerW + bracketThick)} ${String(bracketInnerY + bracketInnerH)}`,
                `L ${String(bracketInnerX + bracketInnerW)} ${String(bracketInnerY + bracketInnerH)}`,
                `L ${String(bracketInnerX + bracketInnerW)} ${String(bracketInnerY)}`,
                `L ${String(bracketInnerX)} ${String(bracketInnerY)}`,
                `L ${String(bracketInnerX)} ${String(bracketInnerY + bracketInnerH)}`,
                "Z",
              ].join(" ")}
              fill={isTubeIncompatible || vis.hatched ? `url(#hatch-${uid})` : vis.bg}
              stroke={isTubeIncompatible ? "var(--status-l4-stroke)" : vis.stroke}
              strokeWidth="1.75"
              strokeDasharray={isTubeIncompatible ? undefined : vis.dashArray}
            />

            {/* Optional UHMW shim strips inside left & right gaps */}
            {showShim ? (
              <g>
                <rect
                  x={bracketInnerX + 0.5}
                  y={postY + 3}
                  width={Math.max(2.5, visualGapX - 1.5)}
                  height={postH - 6}
                  fill="var(--status-l2-stroke)"
                  fillOpacity="0.45"
                  stroke="var(--status-l2-fg)"
                  strokeWidth="0.9"
                />
                <rect
                  x={postX + postW + 1}
                  y={postY + 3}
                  width={Math.max(2.5, visualGapX - 1.5)}
                  height={postH - 6}
                  fill="var(--status-l2-stroke)"
                  fillOpacity="0.45"
                  stroke="var(--status-l2-fg)"
                  strokeWidth="0.9"
                />
              </g>
            ) : null}
          </g>
        ) : null}

        {/* Upright steel tube (0px sharp corners, hollow wall) */}
        <rect
          x={postX}
          y={postY}
          width={postW}
          height={postH}
          fill="var(--secondary)"
          stroke="var(--foreground)"
          strokeWidth="2"
        />
        <rect
          x={postX + wallPx}
          y={postY + wallPx}
          width={Math.max(4, postW - wallPx * 2)}
          height={Math.max(4, postH - wallPx * 2)}
          fill="var(--card)"
          stroke="var(--muted-foreground)"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        <text x={postCx} y={postCy - 3} textAnchor="middle" fill="var(--foreground)" fontSize="10" fontWeight="600">
          {copy.uprightLabel}
        </text>
        <text
          x={postCx}
          y={postCy + 10}
          textAnchor="middle"
          fill="var(--muted-foreground)"
          fontSize="10"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {`${String(roundTo(rackTubeFrontMm, 1))}×${String(roundTo(rackTubeSideMm, 1))}`}
        </text>

        {/* Dimension line: Bracket inner opening (top) */}
        {hasWrapComparison ? (
          <g>
            <line
              x1={bracketInnerX}
              y1={bracketInnerY - bracketThick - 14}
              x2={bracketInnerX + bracketInnerW}
              y2={bracketInnerY - bracketThick - 14}
              stroke="var(--dimension-stroke)"
              strokeWidth="1.4"
            />
            <line
              x1={bracketInnerX}
              y1={bracketInnerY - bracketThick - 19}
              x2={bracketInnerX}
              y2={bracketInnerY - bracketThick - 9}
              stroke="var(--dimension-stroke)"
              strokeWidth="1.4"
            />
            <line
              x1={bracketInnerX + bracketInnerW}
              y1={bracketInnerY - bracketThick - 19}
              x2={bracketInnerX + bracketInnerW}
              y2={bracketInnerY - bracketThick - 9}
              stroke="var(--dimension-stroke)"
              strokeWidth="1.4"
            />
            <text
              x={postCx}
              y={bracketInnerY - bracketThick - 20}
              textAnchor="middle"
              fill="var(--dimension-fg)"
              fontSize="10.5"
              fontWeight="600"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {`${copy.bracketLabel}: ${fmtDim(effectiveTargetFront, unitSystem)}`}
            </text>
          </g>
        ) : null}

        {/* Dimension line: Upright width (bottom) */}
        <g>
          <line
            x1={postX}
            y1={postY + postH + 16}
            x2={postX + postW}
            y2={postY + postH + 16}
            stroke="var(--dimension-stroke)"
            strokeWidth="1.4"
          />
          <line
            x1={postX}
            y1={postY + postH + 11}
            x2={postX}
            y2={postY + postH + 21}
            stroke="var(--dimension-stroke)"
            strokeWidth="1.4"
          />
          <line
            x1={postX + postW}
            y1={postY + postH + 11}
            x2={postX + postW}
            y2={postY + postH + 21}
            stroke="var(--dimension-stroke)"
            strokeWidth="1.4"
          />
          <text
            x={postCx}
            y={postY + postH + 31}
            textAnchor="middle"
            fill="var(--dimension-fg)"
            fontSize="10.5"
            fontWeight="600"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${copy.uprightLabel}: ${fmtDim(rackTubeFrontMm, unitSystem)}`}
          </text>
        </g>

        {/* Bottom summary pill inside left box */}
        {hasWrapComparison ? (
          <g>
            <rect
              x="16"
              y="192"
              width="218"
              height="20"
              rx="4"
              fill={
                isTubeIncompatible ? "var(--status-l4-bg)" : showShim ? "var(--status-l2-bg)" : "var(--status-l1-bg)"
              }
              stroke={
                isTubeIncompatible
                  ? "var(--status-l4-stroke)"
                  : showShim
                    ? "var(--status-l2-stroke)"
                    : "var(--status-l1-stroke)"
              }
              strokeWidth="1"
              strokeDasharray={showShim ? "4 3" : undefined}
            />
            <text
              x="125"
              y="205.5"
              textAnchor="middle"
              fill={
                isTubeIncompatible ? "var(--status-l4-fg)" : showShim ? "var(--status-l2-fg)" : "var(--status-l1-fg)"
              }
              fontSize="10.5"
              fontWeight="600"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {isBind
                ? `Δ ${fmtSignedDelta(deltaFrontMm)} · ${copy.bindLabel}`
                : isExcessiveGap
                  ? `Δ ${fmtSignedDelta(deltaFrontMm)} · ${copy.tooLooseLabel}`
                  : showShim && recommendedShimMm !== null
                    ? `Δ ${fmtSignedDelta(deltaFrontMm)} · ${copy.shimCallout} ${String(recommendedShimMm)}mm${unitSystem === "imperial" && shimInInches !== null ? ` (${String(shimInInches)}")` : ""}`
                    : `Δ ${fmtSignedDelta(deltaFrontMm)}`}
            </text>
          </g>
        ) : null}

        {/* RIGHT PANEL: Concentric Hole vs Pin */}
        <g>
          {/* Steel plate backing */}
          <rect
            x={pinCx - 48}
            y={pinCy - 48}
            width="96"
            height="96"
            fill="var(--secondary)"
            fillOpacity="0.5"
            stroke="var(--border)"
            strokeWidth="1"
          />

          {/* Hole circle */}
          <circle cx={pinCx} cy={pinCy} r={holeR} fill="var(--card)" stroke="var(--foreground)" strokeWidth="2" />

          {/* Adapter reducer sleeve ring (L3) */}
          {needsSleeve && !pinTooLarge ? (
            <circle
              cx={pinCx}
              cy={pinCy}
              r={(holeR + pinR) / 2}
              fill="none"
              stroke="var(--status-l3-stroke)"
              strokeWidth={Math.max(2, holeR - pinR - 1)}
              strokeOpacity="0.35"
              strokeDasharray="6 3 2 3"
            />
          ) : null}

          {/* Pin circle */}
          {pinDiameterMm !== null ? (
            <circle
              cx={pinCx}
              cy={pinCy}
              r={pinR}
              fill={pinTooLarge ? `url(#hatch-${uid})` : vis.bg}
              stroke={pinTooLarge ? "var(--status-l4-stroke)" : vis.stroke}
              strokeWidth="2"
              strokeDasharray={pinTooLarge ? undefined : vis.dashArray}
            />
          ) : (
            <text x={pinCx} y={pinCy + 4} textAnchor="middle" fill="var(--muted-foreground)" fontSize="10">
              {copy.naPin}
            </text>
          )}

          {/* Crosshair center */}
          <line x1={pinCx - 6} y1={pinCy} x2={pinCx + 6} y2={pinCy} stroke="var(--dimension-stroke)" strokeWidth="1" />
          <line x1={pinCx} y1={pinCy - 6} x2={pinCx} y2={pinCy + 6} stroke="var(--dimension-stroke)" strokeWidth="1" />

          {/* Hole & Pin numeric readouts */}
          <text
            x={pinCx}
            y="181"
            textAnchor="middle"
            fill="var(--foreground)"
            fontSize="10.5"
            fontWeight="600"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${copy.holeLabel} Ø${String(roundTo(rackHoleDiameterMm, 1))} vs ${copy.pinLabel} ${pinDiameterMm !== null ? `Ø${String(roundTo(pinDiameterMm, 1))}` : "—"} mm`}
          </text>
          <text
            x={pinCx}
            y="204"
            textAnchor="middle"
            fill={pinTooLarge ? "var(--status-l4-fg)" : needsSleeve ? "var(--status-l3-fg)" : "var(--dimension-fg)"}
            fontSize="10.5"
            fontWeight="600"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {pinClearanceMm !== null
              ? pinTooLarge
                ? `Δ ${fmtSignedDelta(pinClearanceMm)} · ${copy.bindLabel}`
                : needsSleeve
                  ? `Δ ${fmtSignedDelta(pinClearanceMm)} · ${copy.sleeveLabel}`
                  : `Δ ${fmtSignedDelta(pinClearanceMm)}`
              : "—"}
          </text>
        </g>
      </svg>
    </div>
  );
}
