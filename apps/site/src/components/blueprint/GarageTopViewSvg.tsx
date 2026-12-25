"use client";

import * as React from "react";
import type { Locale, UnitSystem } from "@powerrack/catalog";
import { formatFeetInches, inchesToMm, roundTo } from "@powerrack/catalog/units";
import type { ClearanceStatus, SpaceBlueprintGeometry, SpaceSimulationInput } from "@powerrack/rack-core/space";

import { cn } from "@/components/ui/cn";

export interface GarageTopViewSvgProps {
  readonly geometry: SpaceBlueprintGeometry;
  readonly simulation: SpaceSimulationInput;
  readonly unitSystem: UnitSystem;
  readonly locale: Locale;
  readonly rackLabel?: string | undefined;
  readonly svgRef?: React.RefObject<SVGSVGElement | null> | undefined;
  readonly className?: string | undefined;
}

interface TopViewCopy {
  readonly title: string;
  readonly rearWall: string;
  readonly rackTag: string;
  readonly cableTag: string;
  readonly benchTag: string;
  readonly barTag: string;
  readonly pinchTag: string;
  readonly gridNoteImperial: string;
  readonly gridNoteMetric: string;
}

const TOP_COPY: Record<Locale, TopViewCopy> = {
  en: {
    title: "TOP-DOWN FLOOR PLAN",
    rearWall: "REAR WALL",
    rackTag: "RACK",
    cableTag: "CABLE",
    benchTag: "BENCH",
    barTag: "BAR",
    pinchTag: "SLEEVE GAP",
    gridNoteImperial: "Grid: 1 ft",
    gridNoteMetric: "Grid: 0.5 m",
  },
  de: {
    title: "DRAUFSICHT (GRUNDRISS)",
    rearWall: "RÜCKWAND",
    rackTag: "RACK",
    cableTag: "KABEL",
    benchTag: "BANK",
    barTag: "STANGE",
    pinchTag: "SCHEIBENSPALT",
    gridNoteImperial: "Raster: 1 ft",
    gridNoteMetric: "Raster: 0,5 m",
  },
  fr: {
    title: "VUE DE DESSUS (PLAN)",
    rearWall: "MUR ARRIÈRE",
    rackTag: "RACK",
    cableTag: "CÂBLE",
    benchTag: "BANC",
    barTag: "BARRE",
    pinchTag: "JEU MANCHON",
    gridNoteImperial: "Grille : 1 ft",
    gridNoteMetric: "Grille : 0,5 m",
  },
  es: {
    title: "VISTA EN PLANTA",
    rearWall: "PARED TRASERA",
    rackTag: "RACK",
    cableTag: "POLEA",
    benchTag: "BANCO",
    barTag: "BARRA",
    pinchTag: "HOLGURA",
    gridNoteImperial: "Cuadrícula: 1 ft",
    gridNoteMetric: "Cuadrícula: 0,5 m",
  },
  ja: {
    title: "上面図（平面レイアウト）",
    rearWall: "背面壁",
    rackTag: "ラック",
    cableTag: "ケーブル",
    benchTag: "ベンチ",
    barTag: "バー",
    pinchTag: "スリーブ隙間",
    gridNoteImperial: "格子: 1 ft",
    gridNoteMetric: "格子: 0.5 m",
  },
  zh: {
    title: "俯视图（装片净空与平面布局）",
    rearWall: "后墙",
    rackTag: "深蹲架",
    cableTag: "配重塔",
    benchTag: "卧推凳",
    barTag: "杠铃",
    pinchTag: "套筒夹手距",
    gridNoteImperial: "网格: 1 ft",
    gridNoteMetric: "网格: 0.5 m",
  },
};

function statusTokens(status: ClearanceStatus): {
  readonly stroke: string;
  readonly bg: string;
  readonly fg: string;
  readonly dash: string | undefined;
} {
  switch (status) {
    case "safe":
      return {
        stroke: "var(--status-l1-stroke)",
        bg: "var(--status-l1-bg)",
        fg: "var(--status-l1-fg)",
        dash: undefined,
      };
    case "warn":
      return {
        stroke: "var(--status-l2-stroke)",
        bg: "var(--status-l2-bg)",
        fg: "var(--status-l2-fg)",
        dash: "4 4",
      };
    case "danger":
      return {
        stroke: "var(--status-l4-stroke)",
        bg: "var(--status-l4-bg)",
        fg: "var(--status-l4-fg)",
        dash: undefined,
      };
  }
}

function fmtIn(inches: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    const mm = inchesToMm(inches, 1);
    if (Math.abs(mm) >= 1000) {
      return `${String(roundTo(mm / 1000, 2))} m`;
    }
    return `${String(roundTo(mm / 10, 1))} cm`;
  }
  if (inches >= 48) {
    return `${formatFeetInches(inchesToMm(inches, 1))} (${String(roundTo(inches, 0))}")`;
  }
  return `${String(roundTo(inches, 1))}"`;
}

function fmtCompactIn(inches: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${String(roundTo(inchesToMm(inches, 1) / 10, 0))}cm`;
  }
  return `${String(roundTo(inches, 1))}"`;
}

const SVG_W = 560;
const SVG_H = 440;
const PAD_LEFT = 68;
const PAD_RIGHT = 90;
const PAD_TOP = 56;
const PAD_BOTTOM = 44;

/**
 * 2D 车库俯视图工程蓝图 SVG：
 * 1ft/0.5m 细点阵网格、0px 直角墙体与立柱、杠铃轴与套筒、左右装片红黄绿扇区与标尺、套筒夹手距与卧推凳投影。
 * 禁用 SVG 几何 CSS 过渡，保证滑块拖动 0ms 瞬时重绘。
 */
export function GarageTopViewSvg({
  geometry,
  simulation,
  unitSystem,
  locale,
  rackLabel,
  svgRef,
  className,
}: GarageTopViewSvgProps) {
  const uid = React.useId().replaceAll(":", "");
  const copy = TOP_COPY[locale];
  const { topDown, evaluation } = geometry;
  const { roomRect, rackFrameRect, rearCableRect, uprightFootprints, barbell, loadingZones, benchRect } = topDown;

  const availW = SVG_W - PAD_LEFT - PAD_RIGHT;
  const availH = SVG_H - PAD_TOP - PAD_BOTTOM;
  const scale = Math.min(availW / Math.max(roomRect.width, 1), availH / Math.max(roomRect.height, 1));
  const drawnRoomW = roomRect.width * scale;
  const drawnRoomH = roomRect.height * scale;
  const ox = roundTo(PAD_LEFT + (availW - drawnRoomW) / 2, 1);
  const oy = roundTo(PAD_TOP + (availH - drawnRoomH) / 2, 1);

  const sx = (inchX: number) => roundTo(ox + inchX * scale, 1);
  const sy = (inchY: number) => roundTo(oy + inchY * scale, 1);
  const sw = (inchLen: number) => roundTo(Math.max(0, inchLen * scale), 1);

  const gridSpacingIn = unitSystem === "metric" ? 19.685 : 12; // 0.5m or 1ft
  const gridStepPx = Math.max(8, roundTo(gridSpacingIn * scale, 2));

  const leftTok = statusTokens(loadingZones.left.status);
  const rightTok = statusTokens(loadingZones.right.status);
  const sleeveTok = statusTokens(evaluation.checks.sleevePinch.status);
  const benchTok = statusTokens(evaluation.checks.inclineBench.status);

  const barY = sy(barbell.shaftLine.y1);
  const barX1 = sx(barbell.shaftLine.x1);
  const barX2 = sx(barbell.shaftLine.x2);
  const leftCollarPx = sx(barbell.leftCollarX);
  const rightCollarPx = sx(barbell.rightCollarX);

  const ariaLabel = [
    `${copy.title}:`,
    `Room ${fmtIn(simulation.roomWidthIn, unitSystem)} × ${fmtIn(simulation.roomDepthIn, unitSystem)}.`,
    `Left plate loading clearance ${fmtCompactIn(loadingZones.left.clearanceIn, unitSystem)} (${loadingZones.left.status}),`,
    `right ${fmtCompactIn(loadingZones.right.clearanceIn, unitSystem)} (${loadingZones.right.status}).`,
    `Sleeve pinch gap ${fmtCompactIn(evaluation.checks.sleevePinch.value.inches, unitSystem)} (${evaluation.checks.sleevePinch.status}).`,
  ].join(" ");

  return (
    <div className={cn("overflow-hidden rounded-lg border border-border bg-card", className)}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${String(SVG_W)} ${String(SVG_H)}`}
        role="img"
        aria-label={ariaLabel}
        className="block h-auto w-full select-none"
      >
        <defs>
          <pattern
            id={`top-grid-${uid}`}
            x={ox}
            y={oy}
            width={gridStepPx}
            height={gridStepPx}
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1" cy="1" r="1" fill="var(--blueprint-grid)" />
          </pattern>
          <pattern
            id={`top-danger-hatch-${uid}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="8" height="8" fill="var(--status-l4-bg)" fillOpacity="0.8" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--status-l4-stroke)" strokeWidth="2" strokeOpacity="0.7" />
          </pattern>
          <clipPath id={`room-clip-${uid}`}>
            <rect x={ox} y={oy} width={drawnRoomW} height={drawnRoomH} />
          </clipPath>
        </defs>

        {/* Card background */}
        <rect x="0" y="0" width={SVG_W} height={SVG_H} fill="var(--card)" />

        {/* Header title & grid scale */}
        <text x="16" y="21" fill="var(--foreground)" fontSize="11" fontWeight="700" letterSpacing="0.06em">
          {copy.title}
        </text>
        <text x={SVG_W - 16} y="21" textAnchor="end" fill="var(--muted-foreground)" fontSize="10.5">
          {unitSystem === "metric" ? copy.gridNoteMetric : copy.gridNoteImperial}
        </text>

        {/* Room interior with dot matrix grid (0px sharp architectural corners) */}
        <rect x={ox} y={oy} width={drawnRoomW} height={drawnRoomH} fill="var(--background)" fillOpacity="0.35" />
        <rect x={ox} y={oy} width={drawnRoomW} height={drawnRoomH} fill={`url(#top-grid-${uid})`} />

        {/* Interior elements clipped cleanly inside room */}
        <g clipPath={`url(#room-clip-${uid})`}>
          {/* Threshold guide lines (12" danger / 18" warn from side walls) */}
          {loadingZones.leftDangerGuideX < roomRect.width / 2 ? (
            <line
              x1={sx(loadingZones.leftDangerGuideX)}
              y1={oy}
              x2={sx(loadingZones.leftDangerGuideX)}
              y2={oy + drawnRoomH}
              stroke="var(--status-l4-stroke)"
              strokeOpacity="0.28"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ) : null}
          {loadingZones.leftWarnGuideX < roomRect.width / 2 ? (
            <line
              x1={sx(loadingZones.leftWarnGuideX)}
              y1={oy}
              x2={sx(loadingZones.leftWarnGuideX)}
              y2={oy + drawnRoomH}
              stroke="var(--status-l2-stroke)"
              strokeOpacity="0.32"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          ) : null}
          {loadingZones.rightDangerGuideX > roomRect.width / 2 ? (
            <line
              x1={sx(loadingZones.rightDangerGuideX)}
              y1={oy}
              x2={sx(loadingZones.rightDangerGuideX)}
              y2={oy + drawnRoomH}
              stroke="var(--status-l4-stroke)"
              strokeOpacity="0.28"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ) : null}
          {loadingZones.rightWarnGuideX > roomRect.width / 2 ? (
            <line
              x1={sx(loadingZones.rightWarnGuideX)}
              y1={oy}
              x2={sx(loadingZones.rightWarnGuideX)}
              y2={oy + drawnRoomH}
              stroke="var(--status-l2-stroke)"
              strokeOpacity="0.32"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          ) : null}

          {/* Left plate loading zone */}
          <rect
            x={sx(loadingZones.left.rect.x)}
            y={sy(loadingZones.left.rect.y)}
            width={sw(loadingZones.left.rect.width)}
            height={sw(loadingZones.left.rect.height)}
            fill={loadingZones.left.status === "danger" ? `url(#top-danger-hatch-${uid})` : leftTok.bg}
            fillOpacity={loadingZones.left.status === "danger" ? 1 : 0.72}
            stroke={leftTok.stroke}
            strokeWidth="1.4"
            strokeDasharray={leftTok.dash}
          />

          {/* Right plate loading zone */}
          <rect
            x={sx(loadingZones.right.rect.x)}
            y={sy(loadingZones.right.rect.y)}
            width={sw(loadingZones.right.rect.width)}
            height={sw(loadingZones.right.rect.height)}
            fill={loadingZones.right.status === "danger" ? `url(#top-danger-hatch-${uid})` : rightTok.bg}
            fillOpacity={loadingZones.right.status === "danger" ? 1 : 0.72}
            stroke={rightTok.stroke}
            strokeWidth="1.4"
            strokeDasharray={rightTok.dash}
          />

          {/* Rear cable stack projection (optional) */}
          {rearCableRect !== null ? (
            <g>
              <rect
                x={sx(rearCableRect.x)}
                y={sy(rearCableRect.y)}
                width={sw(rearCableRect.width)}
                height={sw(rearCableRect.height)}
                fill="var(--muted)"
                stroke="var(--muted-foreground)"
                strokeWidth="1.2"
                strokeDasharray="3 2"
              />
              {sw(rearCableRect.height) >= 14 ? (
                <text
                  x={sx(rearCableRect.x + rearCableRect.width / 2)}
                  y={sy(rearCableRect.y + rearCableRect.height / 2) + 3.5}
                  textAnchor="middle"
                  fill="var(--muted-foreground)"
                  fontSize="9"
                  fontWeight="600"
                >
                  {copy.cableTag}
                </text>
              ) : null}
            </g>
          ) : null}

          {/* Bench projection */}
          <rect
            x={sx(benchRect.x)}
            y={sy(benchRect.y)}
            width={sw(benchRect.width)}
            height={sw(benchRect.height)}
            fill={evaluation.checks.inclineBench.hasShallowRackInterference ? benchTok.bg : "var(--secondary)"}
            stroke={
              evaluation.checks.inclineBench.hasShallowRackInterference ? benchTok.stroke : "var(--muted-foreground)"
            }
            strokeWidth={evaluation.checks.inclineBench.hasShallowRackInterference ? "1.6" : "1.2"}
            strokeDasharray={evaluation.checks.inclineBench.hasShallowRackInterference ? "4 3" : undefined}
          />
          {(() => {
            const benchTopPx = sy(benchRect.y);
            const benchBottomPx = sy(benchRect.y + benchRect.height);
            const benchHpx = benchBottomPx - benchTopPx;
            if (benchHpx < 20) return null;
            const rackBottomPx = sy(rackFrameRect.y + rackFrameRect.height);
            const clearStart = Math.max(barY, rackBottomPx) + 12;
            const preferredY =
              clearStart + 6 <= benchBottomPx - 5
                ? roundTo((clearStart + benchBottomPx - 4) / 2, 1)
                : benchBottomPx - 8;
            const benchCx = sx(benchRect.x + benchRect.width / 2);
            const pillW = Math.min(Math.max(sw(benchRect.width) - 4, 34), 48);
            return (
              <g>
                <rect
                  x={roundTo(benchCx - pillW / 2, 1)}
                  y={roundTo(preferredY - 7.5, 1)}
                  width={pillW}
                  height={12}
                  rx="2.5"
                  fill="var(--card)"
                  fillOpacity="0.92"
                />
                <text
                  x={benchCx}
                  y={roundTo(preferredY + 1.5, 1)}
                  textAnchor="middle"
                  fill={
                    evaluation.checks.inclineBench.hasShallowRackInterference ? benchTok.fg : "var(--muted-foreground)"
                  }
                  fontSize="8"
                  fontWeight="600"
                >
                  {copy.benchTag}
                </text>
              </g>
            );
          })()}

          {/* Power rack frame (0px sharp steel corners) */}
          <rect
            x={sx(rackFrameRect.x)}
            y={sy(rackFrameRect.y)}
            width={sw(rackFrameRect.width)}
            height={sw(rackFrameRect.height)}
            fill="var(--card)"
            fillOpacity="0.65"
            stroke="var(--foreground)"
            strokeWidth="2"
          />

          {/* 4 steel upright footprints */}
          {uprightFootprints.map((u, idx) => (
            <rect
              key={idx}
              x={sx(u.x)}
              y={sy(u.y)}
              width={Math.max(5, sw(u.width))}
              height={Math.max(5, sw(u.height))}
              fill="var(--foreground)"
            />
          ))}

          {/* Rack label cleanly fitted inside inner upright clearance without crossing posts or barbell */}
          {(() => {
            const innerRackW = Math.max(24, sw(rackFrameRect.width) - 18);
            const rackCx = sx(rackFrameRect.x + rackFrameRect.width / 2);
            const rackTopPx = sy(rackFrameRect.y);
            const rackBottomPx = sy(rackFrameRect.y + rackFrameRect.height);
            const midY = sy(rackFrameRect.y + rackFrameRect.height * 0.42);
            const safeLabelY =
              Math.abs(midY - barY) < 12
                ? barY - rackTopPx >= 20
                  ? roundTo(rackTopPx + 13, 1)
                  : roundTo(Math.min(rackBottomPx - 7, barY + 14), 1)
                : midY;
            const rawLabel = rackLabel !== undefined && rackLabel.trim().length > 0 ? rackLabel.trim() : copy.rackTag;
            let fontSize = 8.5;
            let displayLabel = rawLabel;
            if (displayLabel.length * 5.2 > innerRackW) {
              fontSize = 7.5;
              const maxChars = Math.max(4, Math.floor(innerRackW / 4.8));
              if (displayLabel.length > maxChars) {
                displayLabel =
                  copy.rackTag.length <= maxChars ? copy.rackTag : `${displayLabel.slice(0, maxChars - 1)}…`;
              }
            }
            const estTextW = Math.min(
              innerRackW,
              Math.max(26, Math.round(displayLabel.length * (fontSize * 0.62) + 8)),
            );
            return (
              <g>
                <rect
                  x={roundTo(rackCx - estTextW / 2, 1)}
                  y={roundTo(safeLabelY - 9, 1)}
                  width={estTextW}
                  height={13}
                  rx="2.5"
                  fill="var(--card)"
                  fillOpacity="0.9"
                />
                <text
                  x={rackCx}
                  y={safeLabelY}
                  textAnchor="middle"
                  fill="var(--foreground)"
                  fontSize={String(fontSize)}
                  fontWeight="700"
                >
                  {displayLabel}
                </text>
              </g>
            );
          })()}

          {/* Barbell sleeves + shaft */}
          <rect
            x={sx(barbell.leftSleeveRect.x)}
            y={sy(barbell.leftSleeveRect.y)}
            width={sw(barbell.leftSleeveRect.width)}
            height={Math.max(4, sw(barbell.leftSleeveRect.height))}
            fill="var(--dimension-stroke)"
            fillOpacity="0.28"
            stroke="var(--dimension-stroke)"
            strokeWidth="1.5"
          />
          <rect
            x={sx(barbell.rightSleeveRect.x)}
            y={sy(barbell.rightSleeveRect.y)}
            width={sw(barbell.rightSleeveRect.width)}
            height={Math.max(4, sw(barbell.rightSleeveRect.height))}
            fill="var(--dimension-stroke)"
            fillOpacity="0.28"
            stroke="var(--dimension-stroke)"
            strokeWidth="1.5"
          />
          <line x1={barX1} y1={barY} x2={barX2} y2={barY} stroke="var(--dimension-fg)" strokeWidth="2.5" />
          {/* Inner collar stops */}
          <line
            x1={leftCollarPx}
            y1={barY - 5}
            x2={leftCollarPx}
            y2={barY + 5}
            stroke="var(--brand)"
            strokeWidth="2.5"
          />
          <line
            x1={rightCollarPx}
            y1={barY - 5}
            x2={rightCollarPx}
            y2={barY + 5}
            stroke="var(--brand)"
            strokeWidth="2.5"
          />

          {/* Rear wall label */}
          <text
            x={ox + drawnRoomW / 2}
            y={oy + 12}
            textAnchor="middle"
            fill="var(--muted-foreground)"
            fontSize="8.5"
            fontWeight="600"
            letterSpacing="0.08em"
          >
            {copy.rearWall}
          </text>
        </g>

        {/* Architectural room perimeter walls (0px sharp corners) */}
        <rect
          x={ox}
          y={oy}
          width={drawnRoomW}
          height={drawnRoomH}
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="2.5"
        />

        {/* Top exterior dimension: Room Width */}
        <g>
          <line
            x1={ox}
            y1={oy - 14}
            x2={ox + drawnRoomW}
            y2={oy - 14}
            stroke="var(--dimension-stroke)"
            strokeWidth="1.4"
          />
          <line x1={ox} y1={oy - 19} x2={ox} y2={oy - 9} stroke="var(--dimension-stroke)" strokeWidth="1.4" />
          <line
            x1={ox + drawnRoomW}
            y1={oy - 19}
            x2={ox + drawnRoomW}
            y2={oy - 9}
            stroke="var(--dimension-stroke)"
            strokeWidth="1.4"
          />
          <text
            x={ox + drawnRoomW / 2}
            y={oy - 19}
            textAnchor="middle"
            fill="var(--dimension-fg)"
            fontSize="11"
            fontWeight="700"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {fmtIn(simulation.roomWidthIn, unitSystem)}
          </text>
        </g>

        {/* Right exterior dimension: Room Depth (positioned outside the right plate-loading badge for zero collision) */}
        {(() => {
          const badgeW = 46;
          const badgeH = 20;
          const leftBadgeX = Math.max(6, ox - badgeW - 10);
          const rightBadgeX = ox + drawnRoomW + 10;
          const depthDimX = rightBadgeX + badgeW + 10;
          const depthTextX = depthDimX + 12;
          return (
            <>
              {/* Right Room Depth dimension line + subtle architectural extension ticks */}
              <g>
                <line
                  x1={ox + drawnRoomW + 4}
                  y1={oy}
                  x2={depthDimX + 5}
                  y2={oy}
                  stroke="var(--dimension-stroke)"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
                <line
                  x1={ox + drawnRoomW + 4}
                  y1={oy + drawnRoomH}
                  x2={depthDimX + 5}
                  y2={oy + drawnRoomH}
                  stroke="var(--dimension-stroke)"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
                <line
                  x1={depthDimX}
                  y1={oy}
                  x2={depthDimX}
                  y2={oy + drawnRoomH}
                  stroke="var(--dimension-stroke)"
                  strokeWidth="1.4"
                />
                <line
                  x1={depthDimX - 4}
                  y1={oy}
                  x2={depthDimX + 4}
                  y2={oy}
                  stroke="var(--dimension-stroke)"
                  strokeWidth="1.4"
                />
                <line
                  x1={depthDimX - 4}
                  y1={oy + drawnRoomH}
                  x2={depthDimX + 4}
                  y2={oy + drawnRoomH}
                  stroke="var(--dimension-stroke)"
                  strokeWidth="1.4"
                />
                <text
                  x={depthTextX}
                  y={oy + drawnRoomH / 2}
                  textAnchor="middle"
                  fill="var(--dimension-fg)"
                  fontSize="11"
                  fontWeight="700"
                  transform={`rotate(90 ${String(depthTextX)} ${String(oy + drawnRoomH / 2)})`}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmtIn(simulation.roomDepthIn, unitSystem)}
                </text>
              </g>

              {/* Left plate-loading clearance callout badge + leader tick (10px clear of wall) */}
              <g>
                <line
                  x1={leftBadgeX + badgeW}
                  y1={barY}
                  x2={ox - 2}
                  y2={barY}
                  stroke={leftTok.stroke}
                  strokeWidth="1.2"
                  strokeDasharray={leftTok.dash}
                />
                <rect
                  x={leftBadgeX}
                  y={barY - badgeH / 2}
                  width={badgeW}
                  height={badgeH}
                  rx="4"
                  fill={leftTok.bg}
                  stroke={leftTok.stroke}
                  strokeWidth="1.1"
                  strokeDasharray={leftTok.dash}
                />
                <text
                  x={leftBadgeX + badgeW / 2}
                  y={barY + 3.5}
                  textAnchor="middle"
                  fill={leftTok.fg}
                  fontSize="10"
                  fontWeight="700"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmtCompactIn(loadingZones.left.clearanceIn, unitSystem)}
                </text>
              </g>

              {/* Right plate-loading clearance callout badge + leader tick (10px clear of wall & dimension line) */}
              <g>
                <line
                  x1={ox + drawnRoomW + 2}
                  y1={barY}
                  x2={rightBadgeX}
                  y2={barY}
                  stroke={rightTok.stroke}
                  strokeWidth="1.2"
                  strokeDasharray={rightTok.dash}
                />
                <rect
                  x={rightBadgeX}
                  y={barY - badgeH / 2}
                  width={badgeW}
                  height={badgeH}
                  rx="4"
                  fill={rightTok.bg}
                  stroke={rightTok.stroke}
                  strokeWidth="1.1"
                  strokeDasharray={rightTok.dash}
                />
                <text
                  x={rightBadgeX + badgeW / 2}
                  y={barY + 3.5}
                  textAnchor="middle"
                  fill={rightTok.fg}
                  fontSize="10"
                  fontWeight="700"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmtCompactIn(loadingZones.right.clearanceIn, unitSystem)}
                </text>
              </g>
            </>
          );
        })()}

        {/* Bottom engineering bar: Barbell length & Sleeve pinch gap */}
        <g>
          <text
            x="16"
            y={SVG_H - 14}
            fill="var(--dimension-fg)"
            fontSize="10.5"
            fontWeight="600"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${copy.barTag}: ${fmtCompactIn(simulation.barbellLengthIn, unitSystem)}`}
          </text>
          <text
            x={SVG_W - 16}
            y={SVG_H - 14}
            textAnchor="end"
            fill={sleeveTok.fg}
            fontSize="10.5"
            fontWeight="600"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${copy.pinchTag}: ${fmtCompactIn(evaluation.checks.sleevePinch.value.inches, unitSystem)}`}
          </text>
        </g>
      </svg>
    </div>
  );
}
