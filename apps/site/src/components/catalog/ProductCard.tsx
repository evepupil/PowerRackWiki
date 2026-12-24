"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CheckIcon, PlusIcon } from "lucide-react";
import type { AttachmentCategory, StructureType } from "@powerrack/catalog";

import { cn } from "@/components/ui/cn";
import { ProductTile, type ProductImageMetaLike } from "./ProductTile";

export interface ProductCardProps {
  readonly href: string;
  readonly title: string;
  readonly ariaLabel?: string | undefined;
  /** Row 1 right-aligned key spec, e.g. '76.2 mm · 1"' or 'Pin 1"' */
  readonly headlineSpec?: string | undefined;
  /** Row 2 muted line: Brand · Structure/Category */
  readonly subtitle: string;
  /** Optional extra muted line if needed by detail views */
  readonly metaLine?: string | undefined;
  /** Row 3 bold emphasis value, e.g. '$1,830' or '90" / 100"' */
  readonly emphasis?: string | undefined;
  /** Optional muted unit/secondary text beside emphasis */
  readonly emphasisSecondary?: string | undefined;
  readonly image?: ProductImageMetaLike | null | undefined;
  readonly fallbackSrc?: string | null | undefined;
  readonly fallbackKind?: "rack" | "attachment" | undefined;
  readonly fallbackStructureType?: StructureType | undefined;
  readonly fallbackAttachmentCategory?: AttachmentCategory | undefined;
  /** Optional top-left white pill badge (e.g. 'True 3×3"' or '75 mm') */
  readonly badge?: string | undefined;
  /** Custom top-right action element (overrides built-in compare button) */
  readonly action?: ReactNode | undefined;
  /** Built-in '+' compare circle link when `action` and `onCompareToggle` are omitted */
  readonly compareHref?: string | undefined;
  readonly compareLabel?: string | undefined;
  /** Built-in interactive compare toggle circle button */
  readonly onCompareToggle?: (() => void) | undefined;
  readonly compareSelected?: boolean | undefined;
  readonly compareDisabled?: boolean | undefined;
  readonly priority?: boolean | undefined;
  readonly className?: string | undefined;
}

/**
 * wiki-tpl / Airbnb-style product card:
 * - Square rounded-xl ProductTile with subtle 4% hover scale
 * - Optional top-left crisp white pill badge
 * - Top-right circular '+' compare button
 * - 3 crisp text lines below the tile (Model + key spec, Brand · Type, Emphasis price/size)
 */
export function ProductCard({
  href,
  title,
  ariaLabel,
  headlineSpec,
  subtitle,
  metaLine,
  emphasis,
  emphasisSecondary,
  image,
  fallbackSrc,
  fallbackKind = "rack",
  fallbackStructureType,
  fallbackAttachmentCategory,
  badge,
  action,
  compareHref,
  compareLabel = "Compare",
  onCompareToggle,
  compareSelected = false,
  compareDisabled = false,
  priority = false,
  className,
}: ProductCardProps) {
  return (
    <article className={cn("group relative", className)}>
      <div className="relative">
        <ProductTile
          image={image}
          fallbackSrc={fallbackSrc}
          useThumb
          fit="card"
          priority={priority}
          alt={ariaLabel ?? title}
          fallbackKind={fallbackKind}
          fallbackStructureType={fallbackStructureType}
          fallbackAttachmentCategory={fallbackAttachmentCategory}
          className="aspect-square rounded-xl ring-1 ring-border/60"
          imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
        />

        {badge ? (
          <span className="pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-card px-2.5 py-1 text-xs leading-4 font-semibold text-card-foreground shadow-[0_1px_4px_rgb(0_0_0/0.18)]">
            {badge}
          </span>
        ) : null}

        {action ? (
          <div className="absolute top-3 right-3 z-10">{action}</div>
        ) : onCompareToggle ? (
          <button
            type="button"
            aria-label={compareLabel}
            aria-pressed={compareSelected}
            disabled={compareDisabled}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onCompareToggle();
            }}
            className={cn(
              "absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-full shadow-[0_1px_4px_rgb(0_0_0/0.18)] transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100",
              compareSelected ? "bg-foreground text-background" : "bg-card text-foreground",
            )}
          >
            {compareSelected ? (
              <CheckIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <PlusIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
            )}
          </button>
        ) : compareHref ? (
          <Link
            href={compareHref}
            aria-label={compareLabel}
            className="absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-full bg-card text-foreground shadow-[0_1px_4px_rgb(0_0_0/0.18)] transition-transform hover:scale-105"
          >
            <PlusIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      <div className="mt-3 text-[15px] leading-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="min-w-0 truncate font-medium text-foreground">
            <Link href={href} aria-label={ariaLabel ?? title} className="after:absolute after:inset-0 after:rounded-xl">
              {title}
            </Link>
          </h3>
          {headlineSpec ? (
            <span className="shrink-0 text-[13px] leading-5 font-medium text-foreground tabular-nums">
              {headlineSpec}
            </span>
          ) : null}
        </div>

        <p className="truncate text-sm leading-5 text-muted-foreground">{subtitle}</p>

        {metaLine ? <p className="truncate text-sm leading-5 text-muted-foreground">{metaLine}</p> : null}

        {emphasis ? (
          <p className="mt-1 truncate text-[15px] leading-5 tabular-nums">
            <span className="font-semibold text-foreground">{emphasis}</span>
            {emphasisSecondary ? <span className="text-muted-foreground"> {emphasisSecondary}</span> : null}
          </p>
        ) : null}
      </div>
    </article>
  );
}
