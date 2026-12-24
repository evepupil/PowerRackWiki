"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";

export interface ProductCarouselSlide {
  readonly key: string;
  readonly node: React.ReactNode;
}

export interface ProductCarouselProps<T = never> {
  readonly title: string;
  /** Server-Component-friendly pre-rendered slides. */
  readonly slides?: readonly ProductCarouselSlide[] | undefined;
  /** Client-Component-friendly typed items + renderer. */
  readonly items?: readonly T[] | undefined;
  readonly getKey?: ((item: T) => string) | undefined;
  readonly renderItem?: ((item: T, index: number) => React.ReactNode) | undefined;
  readonly seeAllHref?: string | undefined;
  readonly onSeeAll?: (() => void) | undefined;
  readonly prevLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
  readonly className?: string | undefined;
}

/**
 * wiki-tpl horizontal snap-scroll carousel:
 * - xl: 5 cards per row, lg: 4, sm: 3, mobile: ~2.2
 * - Clickable section heading with right chevron
 * - Desktop '<' / '>' circular pagination buttons with edge detection
 * - Works from Server Components (`slides`) and Client Components (`items` + `getKey` + `renderItem`).
 */
export function ProductCarousel<T = never>({
  title,
  slides,
  items,
  getKey,
  renderItem,
  seeAllHref,
  onSeeAll,
  prevLabel,
  nextLabel,
  className,
}: ProductCarouselProps<T>) {
  const headingId = React.useId();
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [edges, setEdges] = React.useState({ atStart: true, atEnd: false });

  const resolvedSlides: readonly ProductCarouselSlide[] =
    slides !== undefined
      ? slides
      : items !== undefined && getKey !== undefined && renderItem !== undefined
        ? items.map((item, index) => ({ key: getKey(item), node: renderItem(item, index) }))
        : [];

  React.useEffect(() => {
    const track = trackRef.current;
    if (track === null) {
      return;
    }
    const update = () =>
      setEdges({
        atStart: track.scrollLeft <= 4,
        atEnd: track.scrollLeft + track.clientWidth >= track.scrollWidth - 4,
      });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(track);
    track.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener("scroll", update);
    };
  }, [resolvedSlides.length]);

  if (resolvedSlides.length === 0) {
    return null;
  }

  function page(direction: 1 | -1) {
    const track = trackRef.current;
    if (track === null) {
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({
      left: direction * track.clientWidth,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }

  return (
    <section aria-labelledby={headingId} className={cn("w-full", className)}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2
          id={headingId}
          className="font-heading text-xl font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
        >
          {seeAllHref ? (
            <Link href={seeAllHref} className="group inline-flex items-center gap-1 rounded-md">
              <span>{title}</span>
              <ChevronRightIcon
                className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </Link>
          ) : onSeeAll ? (
            <button type="button" onClick={onSeeAll} className="group inline-flex items-center gap-1 rounded-md">
              <span>{title}</span>
              <ChevronRightIcon
                className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </button>
          ) : (
            title
          )}
        </h2>

        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            aria-label={prevLabel ?? `Previous ${title}`}
            disabled={edges.atStart}
            onClick={() => page(-1)}
            className="grid size-8 place-items-center rounded-full border border-input bg-card text-foreground transition-shadow hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            <ChevronLeftIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={nextLabel ?? `Next ${title}`}
            disabled={edges.atEnd}
            onClick={() => page(1)}
            className="grid size-8 place-items-center rounded-full border border-input bg-card text-foreground transition-shadow hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            <ChevronRightIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:scroll-px-0 md:gap-5 md:px-0"
      >
        {resolvedSlides.map((slide) => (
          <div
            key={slide.key}
            className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3*1.25rem)/4)] xl:w-[calc((100%-4*1.25rem)/5)]"
          >
            {slide.node}
          </div>
        ))}
      </div>
    </section>
  );
}
