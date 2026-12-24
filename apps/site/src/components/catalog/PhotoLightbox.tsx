"use client";

import * as React from "react";
import { Maximize2Icon, XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { cn } from "@/components/ui/cn";
import type { ProductImageMetaLike } from "./ProductTile";

export interface PhotoLightboxProps {
  readonly image?: ProductImageMetaLike | null | undefined;
  readonly fallbackSrc?: string | null | undefined;
  readonly alt: string;
  readonly title?: string | undefined;
  readonly caption?: string | undefined;
  readonly triggerLabel?: string | undefined;
  readonly closeLabel?: string | undefined;
  /** Optional custom trigger element (wrapped via DialogPrimitive.Trigger asChild). */
  readonly children?: React.ReactNode | undefined;
  readonly className?: string | undefined;
}

/**
 * Clean Radix Dialog fullscreen photo viewer triggered by 'View photo' button (or custom trigger) on detail pages.
 */
export function PhotoLightbox({
  image,
  fallbackSrc,
  alt,
  title,
  caption,
  triggerLabel = "View photo",
  closeLabel = "Close",
  children,
  className,
}: PhotoLightboxProps) {
  const src =
    image?.src && image.src.trim().length > 0
      ? image.src
      : fallbackSrc && fallbackSrc.trim().length > 0
        ? fallbackSrc
        : null;

  if (src === null) {
    return children ? <>{children}</> : null;
  }

  const bgHex = image?.background ?? undefined;
  const tileStyle = bgHex ? ({ "--tile-bg": bgHex } as React.CSSProperties) : undefined;

  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger asChild>
        {children ?? (
          <button
            type="button"
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-card/95 px-3.5 text-sm font-medium text-foreground shadow-pill transition-colors hover:border-foreground/50 hover:bg-card",
              className,
            )}
          >
            <Maximize2Icon className="size-3.5" aria-hidden="true" />
            <span>{triggerLabel}</span>
          </button>
        )}
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[92vh] w-[min(94vw,1040px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-float outline-none sm:p-5 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="flex items-center justify-between gap-3 px-1">
            <DialogPrimitive.Title className="min-w-0 truncate font-heading text-base font-semibold text-foreground sm:text-lg">
              {title ?? alt}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label={closeLabel}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          <div
            className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-[var(--tile-bg,var(--tile))] p-4 dark:bg-tile sm:p-6"
            style={tileStyle}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Fullscreen static WebP image viewer */}
            <img
              src={src}
              alt={alt}
              width={image?.width}
              height={image?.height}
              decoding="async"
              className="max-h-[72vh] w-auto max-w-full object-contain dark:mix-blend-multiply"
            />
          </div>

          {caption ? <p className="px-1 text-xs text-muted-foreground">{caption}</p> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
