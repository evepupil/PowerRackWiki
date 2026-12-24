"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";

export interface ProductDirectoryItem {
  readonly key: string;
  readonly href: string;
  readonly name: string;
  readonly spec: string;
}

export interface ProductDirectoryTab {
  readonly id: string;
  readonly label: string;
  readonly items: readonly ProductDirectoryItem[];
}

export interface ProductDirectoryProps {
  readonly title: string;
  readonly tabs: readonly ProductDirectoryTab[];
  readonly showMoreLabel: string;
  readonly className?: string | undefined;
}

const SHOWN = { base: 7, sm: 8, md: 11, lg: 17 } as const;

const LIST_CLASS = cn(
  "group grid grid-cols-2 gap-x-2 gap-y-6 pt-8 text-sm leading-[18px] sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6",
  "[&>li]:min-w-0 [&_a]:block [&_a]:rounded-sm [&_span]:block [&_span]:truncate",
  "[&_a>span:first-child]:font-medium [&_a>span:first-child]:text-foreground [&_a>span:last-child]:text-muted-foreground",
  "[&_a:hover>span:first-child]:underline [&_a:hover>span:first-child]:underline-offset-2",
  "data-[state=closed]:max-sm:[&>li:nth-child(n+8):not(:last-child)]:hidden",
  "data-[state=closed]:sm:max-md:[&>li:nth-child(n+9):not(:last-child)]:hidden",
  "data-[state=closed]:md:max-lg:[&>li:nth-child(n+12):not(:last-child)]:hidden",
  "data-[state=closed]:lg:[&>li:nth-child(n+18):not(:last-child)]:hidden",
);

function moreVisibilityClass(count: number): string | null {
  if (count <= SHOWN.base) return null;
  if (count <= SHOWN.sm) return "sm:hidden";
  if (count <= SHOWN.md) return "md:hidden";
  if (count <= SHOWN.lg) return "lg:hidden";
  return "";
}

/**
 * wiki-tpl 6-column bottom SEO directory with category tabs and 'Show more' expansion.
 * All links across all tabs are kept in the DOM for search engine crawlability.
 */
export function ProductDirectory({ title, tabs, showMoreLabel, className }: ProductDirectoryProps) {
  const baseId = React.useId();
  const [active, setActive] = React.useState(0);
  const [expanded, setExpanded] = React.useState(false);

  const nonEmptyTabs = tabs.filter((tab) => tab.items.length > 0);
  if (nonEmptyTabs.length === 0) {
    return null;
  }

  const selectTab = (index: number) => {
    setActive(index);
    setExpanded(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const next = (index + (event.key === "ArrowRight" ? 1 : -1) + nonEmptyTabs.length) % nonEmptyTabs.length;
    selectTab(next);
    document.getElementById(`${baseId}-tab-${String(next)}`)?.focus();
  };

  const tabbed = nonEmptyTabs.length > 1;

  return (
    <section aria-labelledby={`${baseId}-heading`} className={cn("w-full pt-2 pb-4", className)}>
      <h2
        id={`${baseId}-heading`}
        className="mb-2 font-heading text-xl font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
      >
        {title}
      </h2>

      {tabbed ? (
        <div
          role="tablist"
          className="no-scrollbar -mx-5 flex gap-8 overflow-x-auto border-b border-border px-5 sm:-mx-6 sm:px-6 md:mx-0 md:px-0"
        >
          {nonEmptyTabs.map((tab, index) => (
            <button
              key={tab.id}
              id={`${baseId}-tab-${String(index)}`}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-controls={`${baseId}-panel-${String(index)}`}
              tabIndex={index === active ? 0 : -1}
              onClick={() => selectTab(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "relative shrink-0 py-[11px] text-sm leading-[18px] font-medium whitespace-nowrap transition-colors duration-200",
                index === active
                  ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      {nonEmptyTabs.map((tab, index) => {
        const moreClass = moreVisibilityClass(tab.items.length);
        return (
          <ul
            key={tab.id}
            id={`${baseId}-panel-${String(index)}`}
            role={tabbed ? "tabpanel" : undefined}
            aria-labelledby={tabbed ? `${baseId}-tab-${String(index)}` : undefined}
            hidden={index !== active}
            data-state={expanded ? "open" : "closed"}
            className={LIST_CLASS}
          >
            {tab.items.map((item) => (
              <li key={item.key}>
                <Link href={item.href}>
                  <span>{item.name}</span>
                  <span className="tabular-nums">{item.spec}</span>
                </Link>
              </li>
            ))}
            {moreClass !== null && !expanded ? (
              <li className={moreClass}>
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="inline-flex items-center gap-1 rounded-sm text-sm leading-[18px] font-medium text-foreground hover:underline hover:underline-offset-2"
                >
                  <span>{showMoreLabel}</span>
                  <ChevronDownIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
                </button>
              </li>
            ) : null}
          </ul>
        );
      })}
    </section>
  );
}
