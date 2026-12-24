"use client";

import * as React from "react";

import { cn } from "@/components/ui/cn";
import { BrandAvatar, type BrandMarkMetaLike } from "./BrandAvatar";

export interface BrandLogoTileProps {
  readonly name: string;
  readonly logo?: BrandMarkMetaLike | null | undefined;
  readonly icon?: BrandMarkMetaLike | null | undefined;
  readonly className?: string | undefined;
}

/**
 * wiki-tpl 64px high horizontal brand wordmark tile (`max-h-9`),
 * using `bg-tile-inverse` for light marks and `bg-tile` + `dark:mix-blend-multiply` for dark marks.
 * Falls back to 56px BrandAvatar when no horizontal logo mark is present.
 */
export function BrandLogoTile({ name, logo, icon, className }: BrandLogoTileProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const src = logo?.src && logo.src.trim().length > 0 ? logo.src : null;
  const failed = src !== null && failedSrc === src;

  if (logo && src !== null && !failed) {
    return (
      <span
        className={cn(
          "inline-flex h-16 shrink-0 items-center justify-center rounded-xl border border-border px-4",
          logo.tone === "light" ? "bg-tile-inverse" : "bg-tile",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Static export local WebP brand wordmark */}
        <img
          src={src}
          alt={name}
          width={logo.width}
          height={logo.height}
          loading="eager"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className={cn(
            "max-h-9 w-auto max-w-[200px] object-contain",
            logo.tone === "dark" && "dark:mix-blend-multiply",
          )}
        />
      </span>
    );
  }

  return <BrandAvatar name={name} icon={icon} size="lg" className={className} />;
}
