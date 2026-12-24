"use client";

import * as React from "react";

import { cn } from "@/components/ui/cn";

import { brandInitials, resolveBrandMarks, type BrandMarkMetaLike, type BrandWithMarksLike } from "./media-helpers";

export { brandInitials, resolveBrandMarks, type BrandMarkMetaLike, type BrandWithMarksLike };

export interface BrandAvatarProps {
  readonly name: string;
  readonly icon?: BrandMarkMetaLike | null | undefined;
  /** sm = size-8 (32px), md = size-10 (40px), lg = size-14 (56px) */
  readonly size?: "sm" | "md" | "lg" | undefined;
  readonly className?: string | undefined;
}

const SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-base",
};

/**
 * wiki-tpl circular brand avatar:
 * - Renders official square icon mark with `bg-tile-inverse` for light icons or `bg-tile` + `dark:mix-blend-multiply` for dark icons.
 * - Falls back cleanly to a dark circular initials badge when missing or on load error.
 */
export function BrandAvatar({ name, icon, size = "md", className }: BrandAvatarProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const src = icon?.src && icon.src.trim().length > 0 ? icon.src : null;
  const failed = src !== null && failedSrc === src;

  if (icon && src !== null && !failed) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "relative block shrink-0 overflow-hidden rounded-full ring-1 ring-border",
          SIZE_CLASSES[size],
          icon.tone === "light" ? "bg-tile-inverse" : "bg-tile",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Static export local WebP brand icon */}
        <img
          src={src}
          alt=""
          width={icon.width}
          height={icon.height}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className={cn("size-full object-cover", icon.tone === "dark" && "dark:mix-blend-multiply")}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-foreground font-semibold text-background",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {brandInitials(name)}
    </span>
  );
}
