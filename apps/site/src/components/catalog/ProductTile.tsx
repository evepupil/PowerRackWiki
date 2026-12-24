"use client";

import * as React from "react";
import type { AttachmentCategory, StructureType } from "@powerrack/catalog";

import { cn } from "@/components/ui/cn";

import {
  hasRealProductImage,
  resolveProductImage,
  type ProductImageMetaLike,
  type ProductImageSourceLike,
} from "./media-helpers";

export { hasRealProductImage, resolveProductImage, type ProductImageMetaLike, type ProductImageSourceLike };

export interface ProductTileProps {
  readonly image?: ProductImageMetaLike | null | undefined;
  readonly fallbackSrc?: string | null | undefined;
  /** Prefer thumb_src when available (cards, carousels, strips, search dropdown). */
  readonly useThumb?: boolean | undefined;
  /** card: opaque photos fill with object-cover, transparent keep 8% padding; contain: always object-contain p-[8%]. */
  readonly fit?: "card" | "contain" | undefined;
  readonly alt?: string | undefined;
  readonly priority?: boolean | undefined;
  readonly fallbackKind?: "rack" | "attachment" | undefined;
  readonly fallbackStructureType?: StructureType | undefined;
  readonly fallbackAttachmentCategory?: AttachmentCategory | undefined;
  readonly className?: string | undefined;
  readonly imageClassName?: string | undefined;
}

function SubtleWireframe({
  kind = "rack",
  structureType = "four_post",
  attachmentCategory = "j_cup",
}: {
  readonly kind?: "rack" | "attachment" | undefined;
  readonly structureType?: StructureType | undefined;
  readonly attachmentCategory?: AttachmentCategory | undefined;
}) {
  if (kind === "attachment") {
    if (attachmentCategory === "spotter_arms" || attachmentCategory === "jammer_arms") {
      return (
        <svg viewBox="0 0 120 120" className="size-3/5 text-muted-foreground/45" fill="none" aria-hidden="true">
          <rect x="26" y="20" width="12" height="80" stroke="currentColor" strokeWidth="2.5" />
          <rect x="38" y="48" width="58" height="12" stroke="currentColor" strokeWidth="2.5" />
          <line x1="38" y1="74" x2="62" y2="60" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      );
    }
    if (attachmentCategory === "dip_attachment") {
      return (
        <svg viewBox="0 0 120 120" className="size-3/5 text-muted-foreground/45" fill="none" aria-hidden="true">
          <rect x="24" y="20" width="12" height="80" stroke="currentColor" strokeWidth="2.5" />
          <rect x="36" y="46" width="16" height="24" stroke="currentColor" strokeWidth="2.5" />
          <line x1="52" y1="58" x2="72" y2="58" stroke="currentColor" strokeWidth="2.5" />
          <line x1="72" y1="58" x2="98" y2="42" stroke="currentColor" strokeWidth="3" />
          <line x1="72" y1="58" x2="98" y2="74" stroke="currentColor" strokeWidth="3" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 120 120" className="size-3/5 text-muted-foreground/45" fill="none" aria-hidden="true">
        <rect x="30" y="20" width="14" height="80" stroke="currentColor" strokeWidth="2.5" />
        <path d="M44 40H54V74H82V62H90V82H44V40Z" stroke="currentColor" strokeWidth="2.5" />
        <line x1="22" y1="58" x2="44" y2="58" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    );
  }

  if (structureType === "wall_mount" || structureType === "folding_wall") {
    return (
      <svg viewBox="0 0 120 120" className="size-3/5 text-muted-foreground/45" fill="none" aria-hidden="true">
        <line x1="28" y1="18" x2="28" y2="102" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
        <line x1="28" y1="30" x2="58" y2="30" stroke="currentColor" strokeWidth="2.5" />
        <line x1="28" y1="90" x2="58" y2="90" stroke="currentColor" strokeWidth="2.5" />
        <rect x="58" y="22" width="7" height="76" stroke="currentColor" strokeWidth="2.5" />
        <rect x="86" y="22" width="7" height="76" stroke="currentColor" strokeWidth="2.5" />
        <line x1="65" y1="30" x2="86" y2="30" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 120" className="size-3/5 text-muted-foreground/45" fill="none" aria-hidden="true">
      <rect x="26" y="20" width="6" height="74" stroke="currentColor" strokeWidth="2" opacity="0.6" />
      <rect x="76" y="20" width="6" height="74" stroke="currentColor" strokeWidth="2" opacity="0.6" />
      <rect x="38" y="28" width="7" height="72" stroke="currentColor" strokeWidth="2.5" />
      <rect x="86" y="28" width="7" height="72" stroke="currentColor" strokeWidth="2.5" />
      <line x1="32" y1="24" x2="76" y2="24" stroke="currentColor" strokeWidth="2" opacity="0.6" />
      <line x1="45" y1="32" x2="86" y2="32" stroke="currentColor" strokeWidth="2.5" />
      <line x1="32" y1="24" x2="38" y2="32" stroke="currentColor" strokeWidth="2" />
      <line x1="82" y1="24" x2="86" y2="32" stroke="currentColor" strokeWidth="2" />
      <line x1="32" y1="92" x2="38" y2="98" stroke="currentColor" strokeWidth="2" />
      <line x1="82" y1="92" x2="86" y2="98" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/**
 * wiki-tpl product photo tile:
 * - Light mode: uses sampled `image.background` (`--tile-bg`) when opaque, otherwise `--tile` (#fff).
 * - Dark mode: unified `dark:bg-tile` (#ececec) + `dark:mix-blend-multiply` so white studio photos blend cleanly.
 * - `fit="card"` + `opaque` -> `object-cover`; transparent or `fit="contain"` -> `object-contain p-[8%]`.
 * - Uses plain `<img>` for Next.js static export (`output: "export"`).
 */
export function ProductTile({
  image,
  fallbackSrc,
  useThumb = false,
  fit = "card",
  alt,
  priority = false,
  fallbackKind = "rack",
  fallbackStructureType = "four_post",
  fallbackAttachmentCategory = "j_cup",
  className,
  imageClassName,
}: ProductTileProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  const primarySrc = useThumb && image?.thumb_src ? image.thumb_src : image?.src;
  const src =
    primarySrc && primarySrc.trim().length > 0
      ? primarySrc
      : fallbackSrc && fallbackSrc.trim().length > 0
        ? fallbackSrc
        : null;

  const showImg = src !== null && failedSrc !== src;
  const isOpaque = Boolean(image?.opaque);
  const bgHex = showImg && image?.background ? image.background : undefined;
  const style = bgHex ? ({ "--tile-bg": bgHex } as React.CSSProperties) : undefined;

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden bg-[var(--tile-bg,var(--tile))] dark:bg-tile",
        className,
      )}
      style={style}
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element -- Static export uses pre-built local WebP files
        <img
          src={src}
          alt={alt ?? image?.alt ?? ""}
          width={image?.width}
          height={image?.height}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailedSrc(src)}
          className={cn(
            "size-full dark:mix-blend-multiply",
            fit === "card" && isOpaque ? "object-cover" : "object-contain p-[8%]",
            imageClassName,
          )}
        />
      ) : (
        <div className="flex size-full items-center justify-center bg-tile dark:bg-card/80">
          <SubtleWireframe
            kind={fallbackKind}
            structureType={fallbackStructureType}
            attachmentCategory={fallbackAttachmentCategory}
          />
        </div>
      )}
    </div>
  );
}
