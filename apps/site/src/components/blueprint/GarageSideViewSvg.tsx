"use client";

import * as React from "react";
import type { Locale, UnitSystem } from "@powerrack/catalog";
import { formatFeetInches, inchesToMm, roundTo } from "@powerrack/catalog/units";
import {
  elevationToSvgY,
  type ClearanceStatus,
  type SpaceBlueprintGeometry,
  type SpaceSimulationInput,
} from "@powerrack/rack-core/space";

import { cn } from "@/components/ui/cn";

export interface GarageSideViewSvgProps {
  readonly geometry: SpaceBlueprintGeometry;
  readonly simulation: SpaceSimulationInput;
  readonly unitSystem: UnitSystem;
  readonly locale: Locale;
  readonly svgRef?: React.RefObject<SVGSVGElement | null> | undefined;
  readonly className?: string | undefined;
}

interface SideViewCopy {
  readonly title: string;
  readonly ceilingTag: string;
  readonly beamTag: string;
  readonly matTag: string;
  readonly pullupTag: string;
  readonly ohpTag: string;
  readonly hitTag: string;
  readonly slopeTag: string;
}

const SIDE_COPY: Record<Locale, SideViewCopy> = {
  en: {
    title: "SIDE ELEVATION (CEILING & OHP)",
    ceilingTag: "EFF. CEILING",
    beamTag: "BEAM / TRACK",
    matTag: "MAT",
    pullupTag: "PULL-UP",
    ohpTag: "OHP PEAK",
    hitTag: "COLLISION",
    slopeTag: "SLOPE",
  },
  de: {
    title: "SEITENANSICHT (DECKE & OHP)",
    ceilingTag: "NUTZHÖHE",
    beamTag: "BALKEN / TOR",
    matTag: "MATTE",
    pullupTag: "KLIMMZUG",
    ohpTag: "OHP SPITZE",
    hitTag: "KOLLISION",
    slopeTag: "GEFÄLLE",
  },
  fr: {
    title: "VUE DE PROFIL (PLAFOND & OHP)",
    ceilingTag: "PLAFOND UTILE",
    beamTag: "POUTRE / RAIL",
    matTag: "TAPIS",
    pullupTag: "TRACTION",
    ohpTag: "PIC OHP",
    hitTag: "COLLISION",
    slopeTag: "PENTE",
  },
  es: {
    title: "ALZADO LATERAL (TECHO Y OHP)",
    ceilingTag: "TECHO ÚTIL",
    beamTag: "VIGA / RIEL",
    matTag: "SUELO",
    pullupTag: "DOMINADAS",
    ohpTag: "PICO OHP",
    hitTag: "COLISIÓN",
    slopeTag: "PENDIENTE",
  },
  ja: {
    title: "側面図（天井高・懸垂・OHP）",
    ceilingTag: "有効天井高",
    beamTag: "梁・レール",
    matTag: "マット",
    pullupTag: "懸垂バー",
    ohpTag: "OHP 最高点",
    hitTag: "干渉",
    slopeTag: "勾配",
  },
  zh: {
    title: "侧视图（吊顶净高・引体・站姿 OHP）",
    ceilingTag: "有效净高",
    beamTag: "下沉梁/滑轨",
    matTag: "胶垫层",
    pullupTag: "引体杆",
    ohpTag: "OHP 顶峰",
    hitTag: "撞顶干涉",
    slopeTag: "坡度落差",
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

function fmtHeight(inches: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${String(Math.round(inchesToMm(inches, 1)))} mm`;
  }
  return `${String(roundTo(inches, 1))}" (${formatFeetInches(inchesToMm(inches, 1))})`;
}

function fmtCompact(inches: number, unitSystem: UnitSystem): string {
  const sign = inches < 0 ? "-" : "";
  const absIn = Math.abs(inches);
  if (unitSystem === "metric") {
    return `${sign}${String(roundTo(inchesToMm(absIn, 1) / 10, 1))} cm`;
  }
  return `${sign}${String(roundTo(absIn, 1))}"`;
}

const SVG_W = 560;
const SVG_H = 440;
const PAD_LEFT = 58;
const PAD_RIGHT = 64;
const PAD_TOP = 74;
const PAD_BOTTOM = 48;

/**
 * 2D 车库侧视图工程蓝图 SVG：
 * 吊顶、胶垫层、顶部障碍梁、立柱与引体杆（含平装/下移/翻转位移）及头顶圆弧、
 * 站姿 OHP 1.20×身高+胶片圆包络与 45° 斜纹碰撞高亮、斜板卧推侧影。
 * 禁用 SVG 几何过渡，确保 0ms 瞬时重绘。
 */
export function GarageSideViewSvg({
  geometry,
  simulation,
  unitSystem,
  locale,
  svgRef,
  className,
}: GarageSideViewSvgProps) {
  const uid = React.useId().replaceAll(":", "");
  const copy = SIDE_COPY[locale];
  const { sideView, evaluation } = geometry;
  const {
    roomRect,
    matLayerRect,
    ceilingObstructionRect,
    effectiveCeilingLine,
    rackProfileRect,
    rearCableProfileRect,
    pullupBarPoint,
    pullupHeadArc,
    ohpEnvelope,
    inclineBenchProfile,
  } = sideView;

  // Allow extra vertical space above ceiling if OHP or pull-up arc pierces the ceiling
  const maxPeakElevation = Math.max(
    roomRect.height,
    ohpEnvelope.peakY + 4,
    pullupHeadArc.center.y + pullupHeadArc.radius + 4,
    rackProfileRect.y + rackProfileRect.height + 4,
  );
  const headroomOverflowIn = Math.max(0, maxPeakElevation - roomRect.height);

  const availW = SVG_W - PAD_LEFT - PAD_RIGHT;
  const availH = SVG_H - PAD_TOP - PAD_BOTTOM;
  const scale = Math.min(
    availW / Math.max(roomRect.width, 1),
    availH / Math.max(roomRect.height + headroomOverflowIn, 1),
  );

  const drawnW = roomRect.width * scale;
  const drawnRoomH = roomRect.height * scale;
  const overflowPx = headroomOverflowIn * scale;
  const ox = roundTo(PAD_LEFT + (availW - drawnW) / 2, 1);
  const oy = roundTo(PAD_TOP + overflowPx + (availH - (drawnRoomH + overflowPx)) / 2, 1);

  const sx = (inchX: number) => roundTo(ox + inchX * scale, 1);
  const sy = (elevationYIn: number) => roundTo(oy + elevationToSvgY(roomRect.height, elevationYIn) * scale, 1);
  const sl = (inchLen: number) => roundTo(Math.max(0, inchLen * scale), 1);

  const gridSpacingIn = unitSystem === "metric" ? 19.685 : 12;
  const gridStepPx = Math.max(8, roundTo(gridSpacingIn * scale, 2));

  const rackTok = statusTokens(evaluation.checks.rackHeight.status);
  const pullupTok = statusTokens(pullupHeadArc.status);
  const ohpTok = statusTokens(ohpEnvelope.status);
  const benchTok = statusTokens(inclineBenchProfile.status);

  const floorY = sy(0);
  const matTopY = sy(matLayerRect.height);
  const ceilingY = sy(roomRect.height);
  const effCeilingY = sy(effectiveCeilingLine.y1);

  const rackTopY = sy(rackProfileRect.y + rackProfileRect.height);
  const rackX = sx(rackProfileRect.x);
  const rackW = sl(rackProfileRect.width);
  const rackH = sl(rackProfileRect.height);

  const puX = sx(pullupBarPoint.x);
  const puY = sy(pullupBarPoint.y);
  const puArcR = sl(pullupHeadArc.radius);

  const ohpX = sx(ohpEnvelope.lifterAnchorX);
  const ohpHandY = sy(ohpEnvelope.handLockoutY);
  const ohpPlateR = sl(ohpEnvelope.plateCircle.radius);
  const lifterHeadY = sy(matLayerRect.height + simulation.userHeightIn * 0.92);
  const lifterShoulderY = sy(matLayerRect.height + simulation.userHeightIn * 0.8);
  const lifterHipY = sy(matLayerRect.height + simulation.userHeightIn * 0.5);

  const ariaLabel = [
    `${copy.title}:`,
    `Effective ceiling ${fmtHeight(evaluation.effectiveCeiling.inches, unitSystem)}.`,
    `Rack height margin ${fmtCompact(evaluation.checks.rackHeight.value.inches, unitSystem)} (${evaluation.checks.rackHeight.status}).`,
    `Pull-up headroom ${fmtCompact(evaluation.checks.pullupHeadroom.value.inches, unitSystem)} (${pullupHeadArc.status}).`,
    `Standing OHP peak ${fmtHeight(evaluation.checks.overheadPress.peakHeight.inches, unitSystem)}, margin ${fmtCompact(evaluation.checks.overheadPress.value.inches, unitSystem)} (${ohpEnvelope.status}).`,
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
            id={`side-grid-${uid}`}
            x={ox}
            y={oy}
            width={gridStepPx}
            height={gridStepPx}
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1" cy="1" r="1" fill="var(--blueprint-grid)" />
          </pattern>
          <pattern
            id={`side-danger-hatch-${uid}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="8" height="8" fill="var(--status-l4-bg)" fillOpacity="0.88" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--status-l4-stroke)" strokeWidth="2.2" />
          </pattern>
          <pattern
            id={`beam-hatch-${uid}`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <rect width="6" height="6" fill="var(--secondary)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--muted-foreground)" strokeWidth="1" strokeOpacity="0.5" />
          </pattern>
        </defs>

        <rect x="0" y="0" width={SVG_W} height={SVG_H} fill="var(--card)" />

        {/* Header */}
        <text x="16" y="21" fill="var(--foreground)" fontSize="11" fontWeight="700" letterSpacing="0.06em">
          {copy.title}
        </text>
        <text
          x={SVG_W - 16}
          y="21"
          textAnchor="end"
          fill="var(--dimension-fg)"
          fontSize="10.5"
          fontWeight="600"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {`${copy.ceilingTag}: ${fmtCompact(evaluation.effectiveCeiling.inches, unitSystem)}`}
        </text>

        {/* Room interior + dot grid */}
        <rect x={ox} y={oy} width={drawnW} height={drawnRoomH} fill="var(--background)" fillOpacity="0.35" />
        <rect x={ox} y={oy} width={drawnW} height={drawnRoomH} fill={`url(#side-grid-${uid})`} />

        {/* Ceiling obstruction beam / garage track */}
        {ceilingObstructionRect !== null ? (
          <g>
            <rect
              x={ox}
              y={ceilingY}
              width={drawnW}
              height={sl(ceilingObstructionRect.height)}
              fill={`url(#beam-hatch-${uid})`}
              stroke="var(--muted-foreground)"
              strokeWidth="1.2"
            />
            {sl(ceilingObstructionRect.height) >= 12 ? (
              <text
                x={ox + drawnW - 6}
                y={ceilingY + sl(ceilingObstructionRect.height) / 2 + 3.5}
                textAnchor="end"
                fill="var(--foreground)"
                fontSize="8.5"
                fontWeight="600"
              >
                {`${copy.beamTag} (-${fmtCompact(ceilingObstructionRect.height, unitSystem)})`}
              </text>
            ) : null}
          </g>
        ) : null}

        {/* Effective ceiling dashed engineering line */}
        <line
          x1={ox}
          y1={effCeilingY}
          x2={ox + drawnW}
          y2={effCeilingY}
          stroke="var(--dimension-stroke)"
          strokeWidth="1.5"
          strokeDasharray="6 3"
        />

        {/* Rubber mat floor layer */}
        {matLayerRect.height > 0 ? (
          <rect
            x={ox}
            y={matTopY}
            width={drawnW}
            height={Math.max(2.5, floorY - matTopY)}
            fill="var(--foreground)"
            fillOpacity="0.18"
            stroke="var(--muted-foreground)"
            strokeWidth="0.9"
          />
        ) : null}

        {/* Rear cable column profile */}
        {rearCableProfileRect !== null ? (
          <rect
            x={sx(rearCableProfileRect.x)}
            y={sy(rearCableProfileRect.y + rearCableProfileRect.height)}
            width={sl(rearCableProfileRect.width)}
            height={sl(rearCableProfileRect.height)}
            fill="var(--muted)"
            stroke="var(--muted-foreground)"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />
        ) : null}

        {/* Power rack side profile (0px sharp corners: rear upright + front upright + top/bottom beams) */}
        <g>
          <rect
            x={rackX}
            y={rackTopY}
            width={rackW}
            height={rackH}
            fill="var(--card)"
            fillOpacity="0.55"
            stroke={rackTok.stroke}
            strokeWidth="1.5"
            strokeDasharray={rackTok.dash}
          />
          {/* Rear upright */}
          <rect x={rackX} y={rackTopY} width={Math.max(4, sl(3))} height={rackH} fill="var(--foreground)" />
          {/* Front upright */}
          <rect
            x={rackX + rackW - Math.max(4, sl(3))}
            y={rackTopY}
            width={Math.max(4, sl(3))}
            height={rackH}
            fill="var(--foreground)"
          />
          {/* Top crossmember */}
          <rect x={rackX} y={rackTopY} width={rackW} height={Math.max(3.5, sl(3))} fill="var(--foreground)" />
        </g>

        {/* Incline bench side silhouette */}
        <g>
          <line
            x1={sx(inclineBenchProfile.seatLine.x1)}
            y1={sy(inclineBenchProfile.seatLine.y1)}
            x2={sx(inclineBenchProfile.seatLine.x2)}
            y2={sy(inclineBenchProfile.seatLine.y2)}
            stroke={
              evaluation.checks.inclineBench.hasShallowRackInterference ? benchTok.stroke : "var(--muted-foreground)"
            }
            strokeWidth="3"
            strokeLinecap="square"
          />
          <line
            x1={sx(inclineBenchProfile.backrestLine.x1)}
            y1={sy(inclineBenchProfile.backrestLine.y1)}
            x2={sx(inclineBenchProfile.backrestLine.x2)}
            y2={sy(inclineBenchProfile.backrestLine.y2)}
            stroke={
              evaluation.checks.inclineBench.hasShallowRackInterference ? benchTok.stroke : "var(--muted-foreground)"
            }
            strokeWidth="3"
            strokeLinecap="square"
          />
          {/* Bench legs */}
          <line
            x1={sx(inclineBenchProfile.seatLine.x1) + 4}
            y1={sy(inclineBenchProfile.seatLine.y1)}
            x2={sx(inclineBenchProfile.seatLine.x1) + 4}
            y2={matTopY}
            stroke="var(--muted-foreground)"
            strokeWidth="1.5"
          />
          <line
            x1={sx(inclineBenchProfile.seatLine.x2) - 3}
            y1={sy(inclineBenchProfile.seatLine.y2)}
            x2={sx(inclineBenchProfile.seatLine.x2) - 3}
            y2={matTopY}
            stroke="var(--muted-foreground)"
            strokeWidth="1.5"
          />
        </g>

        {/* Pull-up bar mount point + head clearance arc */}
        <g>
          {/* Bracket arm if raised/inverted */}
          {simulation.pullupMount !== "standard" ? (
            <line x1={puX} y1={rackTopY} x2={puX} y2={puY} stroke="var(--brand)" strokeWidth="2.5" />
          ) : null}
          <circle cx={puX} cy={puY} r="4" fill="var(--brand)" />

          {/* Semi-circle head clearance envelope above pull-up bar */}
          <path
            d={`M ${String(puX - puArcR)} ${String(puY)} A ${String(puArcR)} ${String(puArcR)} 0 0 1 ${String(puX + puArcR)} ${String(puY)}`}
            fill={pullupTok.bg}
            fillOpacity="0.45"
            stroke={pullupTok.stroke}
            strokeWidth="1.6"
            strokeDasharray={pullupTok.dash}
          />

          {/* Pull-up collision hatch if piercing effective ceiling */}
          {pullupHeadArc.collisionRect !== null ? (
            <rect
              x={sx(pullupHeadArc.collisionRect.x)}
              y={sy(pullupHeadArc.collisionRect.y + pullupHeadArc.collisionRect.height)}
              width={sl(pullupHeadArc.collisionRect.width)}
              height={Math.max(4, sl(pullupHeadArc.collisionRect.height))}
              fill={`url(#side-danger-hatch-${uid})`}
              stroke="var(--status-l4-stroke)"
              strokeWidth="1.5"
            />
          ) : null}
        </g>

        {/* Standing OHP lifter silhouette + bumper plate circle + collision zone */}
        <g>
          {/* Minimalist engineering stick silhouette */}
          <line x1={ohpX - 5} y1={matTopY} x2={ohpX} y2={lifterHipY} stroke="var(--muted-foreground)" strokeWidth="2" />
          <line x1={ohpX + 5} y1={matTopY} x2={ohpX} y2={lifterHipY} stroke="var(--muted-foreground)" strokeWidth="2" />
          <line x1={ohpX} y1={lifterHipY} x2={ohpX} y2={lifterShoulderY} stroke="var(--foreground)" strokeWidth="2.2" />
          <circle
            cx={ohpX}
            cy={lifterHeadY}
            r={Math.max(4, sl(4.2))}
            fill="var(--card)"
            stroke="var(--foreground)"
            strokeWidth="1.8"
          />
          {/* Arms locked overhead */}
          <line
            x1={ohpX}
            y1={lifterShoulderY}
            x2={ohpX}
            y2={ohpHandY}
            stroke="var(--dimension-stroke)"
            strokeWidth="2"
          />

          {/* Bumper plate circular envelope */}
          <circle
            cx={ohpX}
            cy={ohpHandY}
            r={ohpPlateR}
            fill={ohpEnvelope.status === "danger" ? "var(--status-l4-bg)" : "var(--dimension-bg)"}
            fillOpacity={ohpEnvelope.status === "danger" ? "0.5" : "0.75"}
            stroke={ohpEnvelope.status === "danger" ? "var(--status-l4-stroke)" : "var(--dimension-stroke)"}
            strokeWidth="1.8"
            strokeDasharray={ohpTok.dash}
          />
          <circle cx={ohpX} cy={ohpHandY} r="2.5" fill="var(--dimension-fg)" />

          {/* OHP collision hatch zone above effective ceiling */}
          {ohpEnvelope.collisionZoneRect !== null
            ? (() => {
                const collisionTopY = sy(ohpEnvelope.collisionZoneRect.y + ohpEnvelope.collisionZoneRect.height);
                const pullupTopY =
                  pullupHeadArc.collisionRect !== null
                    ? sy(pullupHeadArc.collisionRect.y + pullupHeadArc.collisionRect.height)
                    : ceilingY;
                const clearCeilingAnchorY = Math.min(sy(ohpEnvelope.peakY), collisionTopY, pullupTopY, ceilingY);
                const pillW = Math.max(66, Math.round(copy.hitTag.length * 6.5 + 18));
                const pillH = 18;
                const pillY = Math.max(32, clearCeilingAnchorY - pillH - 10);
                const pullupRightEdge =
                  pullupHeadArc.collisionRect !== null
                    ? sx(pullupHeadArc.collisionRect.x + pullupHeadArc.collisionRect.width) + 8
                    : ox;
                const minPillCenterX = Math.max(ox + pillW / 2, pullupRightEdge + pillW / 2);
                const maxPillCenterX = ox + drawnW - pillW / 2;
                const pillCenterX =
                  minPillCenterX <= maxPillCenterX
                    ? Math.min(maxPillCenterX, Math.max(minPillCenterX, ohpX))
                    : Math.min(maxPillCenterX, Math.max(ox + pillW / 2, ohpX));

                return (
                  <g>
                    <rect
                      x={sx(ohpEnvelope.collisionZoneRect.x)}
                      y={collisionTopY}
                      width={sl(ohpEnvelope.collisionZoneRect.width)}
                      height={Math.max(5, sl(ohpEnvelope.collisionZoneRect.height))}
                      fill={`url(#side-danger-hatch-${uid})`}
                      stroke="var(--status-l4-stroke)"
                      strokeWidth="1.8"
                    />
                    <line
                      x1={ohpX}
                      y1={pillY + pillH}
                      x2={ohpX}
                      y2={Math.min(sy(ohpEnvelope.peakY), collisionTopY) - 1}
                      stroke="var(--status-l4-stroke)"
                      strokeWidth="1.2"
                      strokeDasharray="2 2"
                    />
                    <rect
                      x={pillCenterX - pillW / 2}
                      y={pillY}
                      width={pillW}
                      height={pillH}
                      rx="4"
                      fill="var(--status-l4-bg)"
                      stroke="var(--status-l4-stroke)"
                      strokeWidth="1.2"
                    />
                    <text
                      x={pillCenterX}
                      y={pillY + 12.5}
                      textAnchor="middle"
                      fill="var(--status-l4-fg)"
                      fontSize="9.5"
                      fontWeight="700"
                      letterSpacing="0.04em"
                    >
                      {copy.hitTag}
                    </text>
                  </g>
                );
              })()
            : null}
        </g>

        {/* Room architectural frame (0px sharp corners) */}
        <rect
          x={ox}
          y={oy}
          width={drawnW}
          height={drawnRoomH}
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="2.5"
        />

        {/* Left vertical dimension: Room ceiling height */}
        <g>
          <line
            x1={ox - 16}
            y1={ceilingY}
            x2={ox - 16}
            y2={floorY}
            stroke="var(--dimension-stroke)"
            strokeWidth="1.4"
          />
          <line
            x1={ox - 21}
            y1={ceilingY}
            x2={ox - 11}
            y2={ceilingY}
            stroke="var(--dimension-stroke)"
            strokeWidth="1.4"
          />
          <line x1={ox - 21} y1={floorY} x2={ox - 11} y2={floorY} stroke="var(--dimension-stroke)" strokeWidth="1.4" />
          <text
            x={ox - 26}
            y={(ceilingY + floorY) / 2}
            textAnchor="middle"
            fill="var(--dimension-fg)"
            fontSize="11"
            fontWeight="700"
            transform={`rotate(-90 ${String(ox - 26)} ${String((ceilingY + floorY) / 2)})`}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {fmtCompact(simulation.roomHeightIn, unitSystem)}
          </text>
        </g>

        {/* Right vertical dimension: OHP peak height */}
        <g>
          <line
            x1={ox + drawnW + 16}
            y1={sy(ohpEnvelope.peakY)}
            x2={ox + drawnW + 16}
            y2={matTopY}
            stroke={ohpTok.stroke}
            strokeWidth="1.4"
            strokeDasharray={ohpTok.dash}
          />
          <line
            x1={ox + drawnW + 11}
            y1={sy(ohpEnvelope.peakY)}
            x2={ox + drawnW + 21}
            y2={sy(ohpEnvelope.peakY)}
            stroke={ohpTok.stroke}
            strokeWidth="1.4"
          />
          <line
            x1={ox + drawnW + 11}
            y1={matTopY}
            x2={ox + drawnW + 21}
            y2={matTopY}
            stroke={ohpTok.stroke}
            strokeWidth="1.4"
          />
          <text
            x={ox + drawnW + 28}
            y={(sy(ohpEnvelope.peakY) + matTopY) / 2}
            textAnchor="middle"
            fill={ohpTok.fg}
            fontSize="10.5"
            fontWeight="700"
            transform={`rotate(90 ${String(ox + drawnW + 28)} ${String((sy(ohpEnvelope.peakY) + matTopY) / 2)})`}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${copy.ohpTag} ${fmtCompact(evaluation.checks.overheadPress.peakHeight.inches, unitSystem)}`}
          </text>
        </g>

        {/* Bottom engineering footer readout */}
        <g>
          <text
            x="16"
            y={SVG_H - 14}
            fill={pullupTok.fg}
            fontSize="10.5"
            fontWeight="600"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${copy.pullupTag}: ${fmtCompact(evaluation.checks.pullupHeadroom.value.inches, unitSystem)}`}
          </text>
          <text
            x={SVG_W / 2}
            y={SVG_H - 14}
            textAnchor="middle"
            fill="var(--muted-foreground)"
            fontSize="10"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {simulation.floorSlopeInPerFt > 0
              ? `${copy.slopeTag}: ${fmtCompact(evaluation.checks.floorSlope.value.inches, unitSystem)}`
              : `${copy.matTag}: ${fmtCompact(simulation.matThicknessIn, unitSystem)}`}
          </text>
          <text
            x={SVG_W - 16}
            y={SVG_H - 14}
            textAnchor="end"
            fill={ohpTok.fg}
            fontSize="10.5"
            fontWeight="600"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`OHP: ${evaluation.checks.overheadPress.value.inches >= 0 ? "+" : ""}${fmtCompact(evaluation.checks.overheadPress.value.inches, unitSystem)}`}
          </text>
        </g>
      </svg>
    </div>
  );
}
