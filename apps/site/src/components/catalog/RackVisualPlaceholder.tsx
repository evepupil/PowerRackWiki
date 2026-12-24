"use client";

import { useState } from "react";
import type { AttachmentCategory, StructureType } from "@powerrack/catalog";

import { cn } from "@/components/ui";

export interface RackVisualPlaceholderProps {
  readonly kind: "rack" | "attachment";
  readonly structureType?: StructureType | undefined;
  readonly attachmentCategory?: AttachmentCategory | undefined;
  readonly imagePublicPath?: string | null | undefined;
  readonly imageAlt?: string | null | undefined;
  readonly dimensionTag?: string | undefined;
  readonly aspect?: "square" | "wide" | undefined;
  readonly className?: string | undefined;
}

function RackWireframeSvg({ structureType = "four_post" }: { readonly structureType: StructureType }) {
  switch (structureType) {
    case "six_post":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" strokeLinejoin="miter">
            {/* Back storage uprights */}
            <rect x="46" y="28" width="8" height="122" className="fill-secondary/60" />
            <rect x="148" y="28" width="8" height="122" className="fill-secondary/60" />
            {/* Middle uprights */}
            <rect x="78" y="24" width="9" height="128" className="fill-card" />
            <rect x="176" y="24" width="9" height="128" className="fill-card" />
            {/* Front uprights */}
            <rect x="108" y="34" width="9" height="122" className="fill-card" />
            <rect x="196" y="34" width="9" height="122" className="fill-card" />
            {/* Crossmembers */}
            <line x1="54" y1="34" x2="108" y2="42" />
            <line x1="156" y1="34" x2="196" y2="42" />
            <line x1="87" y1="32" x2="176" y2="32" />
            <line x1="117" y1="44" x2="196" y2="44" />
            <line x1="54" y1="146" x2="108" y2="152" />
            <line x1="156" y1="146" x2="196" y2="152" />
            {/* Storage pegs */}
            <line x1="46" y1="68" x2="32" y2="68" />
            <line x1="46" y1="102" x2="32" y2="102" />
            <line x1="46" y1="132" x2="32" y2="132" />
          </g>
          <g className="stroke-dimension-stroke" strokeWidth="1.2" strokeDasharray="3 3">
            <line x1="30" y1="162" x2="210" y2="162" />
            <line x1="30" y1="158" x2="30" y2="166" strokeDasharray="none" />
            <line x1="210" y1="158" x2="210" y2="166" strokeDasharray="none" />
          </g>
        </svg>
      );
    case "half_rack":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            {/* Rear angled / storage posts */}
            <rect x="64" y="34" width="8" height="114" className="fill-secondary/60" />
            <rect x="150" y="34" width="8" height="114" className="fill-secondary/60" />
            {/* Front main uprights */}
            <rect x="92" y="26" width="10" height="126" className="fill-card" />
            <rect x="174" y="26" width="10" height="126" className="fill-card" />
            {/* Top pull-up bar */}
            <line x1="102" y1="36" x2="174" y2="36" strokeWidth="2.2" />
            {/* Extended flat feet */}
            <line x1="64" y1="150" x2="128" y2="150" strokeWidth="2.4" />
            <line x1="150" y1="150" x2="206" y2="150" strokeWidth="2.4" />
            {/* Spotter arms */}
            <line x1="102" y1="104" x2="136" y2="104" strokeWidth="2.2" />
            <line x1="184" y1="104" x2="212" y2="104" strokeWidth="2.2" />
          </g>
          <g className="stroke-dimension-stroke" strokeWidth="1.2">
            <line x1="48" y1="26" x2="48" y2="152" strokeDasharray="3 3" />
            <line x1="44" y1="26" x2="52" y2="26" />
            <line x1="44" y1="152" x2="52" y2="152" />
          </g>
        </svg>
      );
    case "flat_foot":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            {/* Back uprights */}
            <rect x="62" y="30" width="9" height="116" className="fill-secondary/50" />
            <rect x="154" y="30" width="9" height="116" className="fill-secondary/50" />
            {/* Front uprights */}
            <rect x="88" y="38" width="9" height="112" className="fill-card" />
            <rect x="178" y="38" width="9" height="112" className="fill-card" />
            {/* Flat-foot rails */}
            <line x1="50" y1="148" x2="112" y2="152" strokeWidth="2.4" />
            <line x1="142" y1="148" x2="202" y2="152" strokeWidth="2.4" />
            {/* Bottom gussets */}
            <polygon points="88,150 74,150 88,136" className="fill-brand/20 stroke-brand" strokeWidth="1.2" />
            <polygon points="178,150 164,150 178,136" className="fill-brand/20 stroke-brand" strokeWidth="1.2" />
            {/* Top rails */}
            <line x1="71" y1="36" x2="154" y2="36" />
            <line x1="97" y1="44" x2="178" y2="44" />
            <line x1="71" y1="36" x2="88" y2="44" />
            <line x1="163" y1="36" x2="178" y2="44" />
          </g>
        </svg>
      );
    case "folding_wall":
    case "wall_mount":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          {/* Wall plane hatch */}
          <line x1="68" y1="18" x2="68" y2="162" className="stroke-muted-foreground/50" strokeWidth="2" />
          <g className="stroke-muted-foreground/30" strokeWidth="1">
            <line x1="56" y1="30" x2="68" y2="20" />
            <line x1="56" y1="54" x2="68" y2="44" />
            <line x1="56" y1="78" x2="68" y2="68" />
            <line x1="56" y1="102" x2="68" y2="92" />
            <line x1="56" y1="126" x2="68" y2="116" />
            <line x1="56" y1="150" x2="68" y2="140" />
          </g>
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            {/* Folding arms */}
            <line x1="68" y1="42" x2="120" y2="42" />
            <line x1="68" y1="138" x2="120" y2="138" />
            <line x1="68" y1="46" x2="172" y2="46" strokeDasharray="3 2" />
            {/* Front two uprights */}
            <rect x="120" y="28" width="10" height="126" className="fill-card" />
            <rect x="172" y="28" width="10" height="126" className="fill-card" />
            {/* Pull-up bar */}
            <line x1="130" y1="38" x2="172" y2="38" strokeWidth="2.2" />
          </g>
          {structureType === "folding_wall" ? (
            <path
              d="M 125 148 Q 96 158 76 144"
              fill="none"
              className="stroke-dimension-stroke"
              strokeWidth="1.3"
              strokeDasharray="3 2"
            />
          ) : null}
        </svg>
      );
    case "four_post":
    default:
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" strokeLinejoin="miter">
            {/* Back uprights */}
            <rect x="64" y="28" width="9" height="118" className="fill-secondary/50" />
            <rect x="156" y="28" width="9" height="118" className="fill-secondary/50" />
            {/* Front uprights */}
            <rect x="92" y="38" width="10" height="116" className="fill-card" />
            <rect x="180" y="38" width="10" height="116" className="fill-card" />
            {/* Top & bottom crossmembers */}
            <line x1="73" y1="34" x2="156" y2="34" />
            <line x1="102" y1="44" x2="180" y2="44" strokeWidth="2" />
            <line x1="73" y1="34" x2="92" y2="44" />
            <line x1="165" y1="34" x2="180" y2="44" />
            <line x1="73" y1="144" x2="92" y2="152" />
            <line x1="165" y1="144" x2="180" y2="152" />
            <line x1="73" y1="144" x2="156" y2="144" />
            {/* Upright hole ticks */}
            <g strokeWidth="1" className="stroke-muted-foreground">
              <circle cx="97" cy="64" r="1.2" />
              <circle cx="97" cy="78" r="1.2" />
              <circle cx="97" cy="92" r="1.2" />
              <circle cx="97" cy="106" r="1.2" />
              <circle cx="97" cy="120" r="1.2" />
              <circle cx="185" cy="64" r="1.2" />
              <circle cx="185" cy="78" r="1.2" />
              <circle cx="185" cy="92" r="1.2" />
              <circle cx="185" cy="106" r="1.2" />
              <circle cx="185" cy="120" r="1.2" />
            </g>
          </g>
          {/* Blueprint dimension line */}
          <g className="stroke-dimension-stroke" strokeWidth="1.2">
            <line x1="46" y1="28" x2="46" y2="146" strokeDasharray="3 3" />
            <line x1="42" y1="28" x2="50" y2="28" />
            <line x1="42" y1="146" x2="50" y2="146" />
          </g>
        </svg>
      );
  }
}

function AttachmentWireframeSvg({ category = "j_cup" }: { readonly category: AttachmentCategory }) {
  switch (category) {
    case "spotter_arms":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            <rect x="58" y="34" width="22" height="112" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="76" y="76" width="114" height="22" className="fill-card" />
            <line x1="76" y1="76" x2="190" y2="76" className="stroke-brand" strokeWidth="2.5" />
            <rect x="52" y="82" width="30" height="10" className="fill-card" />
            <rect x="52" y="114" width="30" height="8" className="fill-card" />
            <line x1="80" y1="122" x2="122" y2="98" />
          </g>
        </svg>
      );
    case "safety_straps":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            <rect x="44" y="34" width="16" height="112" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="180" y="34" width="16" height="112" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="56" y="78" width="14" height="24" className="fill-card" />
            <rect x="170" y="88" width="14" height="24" className="fill-card" />
            <path d="M 70 90 Q 120 116 170 100" strokeWidth="4" className="stroke-foreground" />
          </g>
        </svg>
      );
    case "dip_attachment":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            <rect x="56" y="30" width="18" height="120" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="70" y="70" width="24" height="36" className="fill-card" />
            <line x1="94" y1="88" x2="132" y2="88" strokeWidth="2.4" />
            <line x1="132" y1="88" x2="188" y2="62" strokeWidth="2.8" />
            <line x1="132" y1="88" x2="188" y2="114" strokeWidth="2.8" />
          </g>
        </svg>
      );
    case "landmine":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            <rect x="54" y="42" width="18" height="106" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="48" y="122" width="32" height="14" className="fill-card" />
            <circle cx="94" cy="129" r="8" className="fill-card" />
            <line x1="100" y1="124" x2="182" y2="66" strokeWidth="5" />
          </g>
        </svg>
      );
    case "weight_horn":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            <rect x="56" y="32" width="20" height="116" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="76" y="76" width="108" height="24" rx="2" className="fill-card" />
            <rect x="48" y="83" width="28" height="10" className="fill-card" />
            <line x1="88" y1="62" x2="88" y2="114" strokeWidth="3" className="stroke-dimension-stroke" />
            <line x1="104" y1="66" x2="104" y2="110" strokeWidth="3" className="stroke-dimension-stroke" />
          </g>
        </svg>
      );
    case "jammer_arms":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            <rect x="54" y="26" width="18" height="128" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="68" y="46" width="20" height="26" className="fill-card" />
            <line x1="86" y1="58" x2="148" y2="124" strokeWidth="3" />
            <line x1="148" y1="124" x2="186" y2="116" strokeWidth="2.4" />
            <circle cx="84" cy="58" r="4" className="fill-brand stroke-brand" />
          </g>
        </svg>
      );
    case "leg_roller":
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            <rect x="56" y="32" width="18" height="116" className="fill-secondary/45 stroke-muted-foreground" />
            <rect x="48" y="84" width="34" height="10" className="fill-card" />
            <rect x="82" y="70" width="104" height="38" rx="14" className="fill-card" />
          </g>
        </svg>
      );
    case "j_cup":
    default:
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square">
            {/* Upright post section */}
            <rect x="66" y="28" width="24" height="124" className="fill-secondary/45 stroke-muted-foreground" />
            {/* J-cup bracket */}
            <path
              d="M 90 62 L 106 62 L 106 116 L 154 116 L 154 96 L 166 96 L 166 128 L 90 128 Z"
              className="fill-card"
            />
            {/* UHMW pad */}
            <line x1="108" y1="114" x2="152" y2="114" className="stroke-brand" strokeWidth="2.8" />
            {/* Pin */}
            <rect x="54" y="86" width="36" height="10" className="fill-card" />
          </g>
          <g className="stroke-dimension-stroke" strokeWidth="1.2">
            <line x1="54" y1="104" x2="90" y2="104" strokeDasharray="3 2" />
          </g>
        </svg>
      );
  }
}

export function RackVisualPlaceholder({
  kind,
  structureType = "four_post",
  attachmentCategory = "j_cup",
  imagePublicPath,
  imageAlt,
  dimensionTag,
  aspect = "wide",
  className,
}: RackVisualPlaceholderProps) {
  const [imageError, setImageError] = useState(false);
  const showImage =
    imagePublicPath !== undefined && imagePublicPath !== null && imagePublicPath.trim().length > 0 && !imageError;

  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-tile text-foreground",
        aspect === "square" ? "aspect-square" : "aspect-[4/3]",
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- Static exported local images with instant SVG fallback
        <img
          src={imagePublicPath}
          alt={imageAlt ?? ""}
          loading="lazy"
          onError={() => setImageError(true)}
          className="h-full w-full object-contain p-3 transition-transform duration-200 group-hover/card:scale-[1.03]"
        />
      ) : (
        <div className="relative flex h-full w-full items-center justify-center p-4 text-foreground/80">
          {/* Subtle engineering dot grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
              backgroundSize: "14px 14px",
            }}
          />
          <div className="relative z-10 h-full w-full max-w-[240px]">
            {kind === "rack" ? (
              <RackWireframeSvg structureType={structureType} />
            ) : (
              <AttachmentWireframeSvg category={attachmentCategory} />
            )}
          </div>
        </div>
      )}

      {dimensionTag !== undefined && dimensionTag.length > 0 ? (
        <span className="pointer-events-none absolute right-2 bottom-2 rounded border border-border bg-card/95 px-1.5 py-0.5 font-mono text-[11px] leading-3.5 font-medium text-muted-foreground tabular-nums">
          {dimensionTag}
        </span>
      ) : null}
    </div>
  );
}
