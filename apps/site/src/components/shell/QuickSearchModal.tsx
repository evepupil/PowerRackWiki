"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  BookOpenIcon,
  Building2Icon,
  CompassIcon,
  Grid3X3Icon,
  RulerIcon,
  SearchIcon,
  WrenchIcon,
  XIcon,
} from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/components/ui/cn";
import {
  getAllAttachments,
  getAllBrands,
  getAllModels,
  getGuides,
  getSeriesById,
  getVariantsByModel,
} from "@/lib/data";
import { formatMsrp, formatMsrpRange } from "@/lib/format";
import { buildLocalizedPath, getShellCopy, getTranslator, type Locale } from "@/lib/i18n";
import { useUnits } from "@/lib/unit-context";

type SearchKind = "tool" | "rack" | "attachment" | "brand" | "guide";

interface SearchEntry {
  readonly id: string;
  readonly kind: SearchKind;
  readonly title: string;
  readonly subtitle: string;
  readonly meta?: string | undefined;
  readonly href: string;
  readonly searchTokens: string;
}

export interface QuickSearchModalProps {
  readonly locale: Locale;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

function buildBigrams(text: string): Set<string> {
  const cleaned = text.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff\u3040-\u30ff]/g, "");
  const set = new Set<string>();
  if (cleaned.length < 2) {
    if (cleaned.length === 1) {
      set.add(cleaned);
    }
    return set;
  }
  for (let i = 0; i < cleaned.length - 1; i += 1) {
    set.add(cleaned.slice(i, i + 2));
  }
  return set;
}

function diceSimilarity(query: string, candidate: string): number {
  const qBigrams = buildBigrams(query);
  const cBigrams = buildBigrams(candidate);
  if (qBigrams.size === 0 || cBigrams.size === 0) {
    return 0;
  }
  let overlap = 0;
  for (const bg of qBigrams) {
    if (cBigrams.has(bg)) {
      overlap += 1;
    }
  }
  return (2 * overlap) / (qBigrams.size + cBigrams.size);
}

function queryEntries(
  corpus: readonly SearchEntry[],
  rawQuery: string,
): {
  readonly exactMatches: readonly SearchEntry[];
  readonly fuzzySuggestions: readonly SearchEntry[];
} {
  const normalized = rawQuery.trim().toLowerCase();
  if (normalized.length === 0) {
    return { exactMatches: [], fuzzySuggestions: [] };
  }

  const terms = normalized.split(/\s+/).filter((term) => term.length > 0);
  const scoredExact: { readonly entry: SearchEntry; readonly rank: number }[] = [];

  for (const entry of corpus) {
    const allMatch = terms.every((term) => entry.searchTokens.includes(term));
    if (!allMatch) {
      continue;
    }
    const titleLower = entry.title.toLowerCase();
    let rank = 10;
    if (titleLower === normalized) {
      rank = 0;
    } else if (titleLower.startsWith(normalized)) {
      rank = 1;
    } else if (titleLower.includes(normalized)) {
      rank = 2;
    } else if (entry.kind === "rack" || entry.kind === "attachment") {
      rank = 3;
    } else if (entry.kind === "tool") {
      rank = 4;
    }
    scoredExact.push({ entry, rank });
  }

  scoredExact.sort((a, b) => a.rank - b.rank || a.entry.title.localeCompare(b.entry.title));
  if (scoredExact.length > 0) {
    return {
      exactMatches: scoredExact.slice(0, 10).map((item) => item.entry),
      fuzzySuggestions: [],
    };
  }

  const fuzzyScored: { readonly entry: SearchEntry; readonly score: number }[] = [];
  for (const entry of corpus) {
    const score = diceSimilarity(normalized, entry.title);
    if (score >= 0.22) {
      fuzzyScored.push({
        entry,
        score: entry.kind === "rack" || entry.kind === "attachment" ? score + 0.05 : score,
      });
    }
  }

  fuzzyScored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  return {
    exactMatches: [],
    fuzzySuggestions: fuzzyScored.slice(0, 5).map((item) => item.entry),
  };
}

function EntryKindIcon({ kind }: { readonly kind: SearchKind }) {
  switch (kind) {
    case "tool":
      return <RulerIcon className="size-4" aria-hidden="true" />;
    case "rack":
      return <Grid3X3Icon className="size-4" aria-hidden="true" />;
    case "attachment":
      return <WrenchIcon className="size-4" aria-hidden="true" />;
    case "brand":
      return <Building2Icon className="size-4" aria-hidden="true" />;
    case "guide":
      return <BookOpenIcon className="size-4" aria-hidden="true" />;
  }
}

export function QuickSearchModal({ locale, open, onOpenChange }: QuickSearchModalProps) {
  const router = useRouter();
  const translator = getTranslator(locale);
  const copy = getShellCopy(locale);
  const { formatTube, formatHole } = useUnits();

  const inputRef = React.useRef<HTMLInputElement>(null);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);

  const corpus = React.useMemo<readonly SearchEntry[]>(() => {
    const brands = getAllBrands();
    const brandNameMap = new Map(brands.map((b) => [b.slug, b.name]));
    const models = getAllModels();
    const attachments = getAllAttachments();
    const guides = getGuides();

    const entries: SearchEntry[] = [
      {
        id: "tool:compatibility",
        kind: "tool",
        title: translator.t("compat.title"),
        subtitle: copy.searchGroupTools,
        href: buildLocalizedPath(locale, "/compatibility/"),
        searchTokens:
          `${translator.t("nav.compatibility")} ${translator.t("compat.title")} compatibility matrix 75mm 76.2mm 3x3 1 inch 5/8`.toLowerCase(),
      },
      {
        id: "tool:space-simulator",
        kind: "tool",
        title: translator.t("space.title"),
        subtitle: copy.searchGroupTools,
        href: buildLocalizedPath(locale, "/space-simulator/"),
        searchTokens:
          `${translator.t("nav.spaceSimulator")} ${translator.t("space.title")} garage ceiling ohp blueprint space simulator`.toLowerCase(),
      },
      {
        id: "tool:compare",
        kind: "tool",
        title: translator.t("nav.compare"),
        subtitle: copy.searchGroupTools,
        href: buildLocalizedPath(locale, "/compare/"),
        searchTokens: `${translator.t("nav.compare")} compare vs diff side by side`.toLowerCase(),
      },
    ];

    for (const model of models) {
      const brandName = brandNameMap.get(model.brand_slug) ?? model.brand_slug;
      const series = getSeriesById(model.series_id);
      const variants = getVariantsByModel(model.slug);
      const priceLabel = formatMsrpRange(variants, locale) ?? undefined;
      const specSummary =
        series !== undefined
          ? `${brandName} · ${formatTube(series.tube_front_mm, series.tube_side_mm, series.tube_width_nominal)} · ${formatHole(series.hole_diameter_mm)}`
          : brandName;

      entries.push({
        id: `rack:${model.slug}`,
        kind: "rack",
        title: `${brandName} ${model.name}`,
        subtitle: specSummary,
        ...(priceLabel !== undefined ? { meta: priceLabel } : {}),
        href: buildLocalizedPath(locale, `/racks/${model.slug}/`),
        searchTokens: [
          brandName,
          model.name,
          model.slug,
          series?.name ?? "",
          series?.tube_width_nominal ?? "",
          series?.hole_diameter_nominal ?? "",
          series !== undefined ? `${String(series.tube_front_mm)}mm` : "",
          series !== undefined ? `${String(series.hole_diameter_mm)}mm` : "",
          copy.searchGroupRacks,
        ]
          .join(" ")
          .toLowerCase(),
      });
    }

    for (const attachment of attachments) {
      const brandName = brandNameMap.get(attachment.brand_slug) ?? attachment.brand_slug;
      const priceLabel = formatMsrp(attachment.msrp_cents, attachment.currency, locale) ?? undefined;
      const pinText =
        attachment.pin_diameter_mm !== null ? formatHole(attachment.pin_diameter_mm) : attachment.mount_type;
      const tubeText =
        attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
          ? formatTube(attachment.target_tube_front_mm, attachment.target_tube_side_mm, attachment.target_tube_nominal)
          : undefined;

      entries.push({
        id: `attachment:${attachment.slug}`,
        kind: "attachment",
        title: `${brandName} ${attachment.name}`,
        subtitle: tubeText !== undefined ? `${brandName} · ${tubeText} · ${pinText}` : `${brandName} · ${pinText}`,
        ...(priceLabel !== undefined ? { meta: priceLabel } : {}),
        href: buildLocalizedPath(locale, `/attachments/${attachment.slug}/`),
        searchTokens: [
          brandName,
          attachment.name,
          attachment.slug,
          attachment.category,
          attachment.mount_type,
          attachment.target_tube_nominal ?? "",
          attachment.pin_diameter_nominal ?? "",
          copy.searchGroupAttachments,
        ]
          .join(" ")
          .toLowerCase(),
      });
    }

    for (const brand of brands) {
      const modelCount = models.filter((m) => m.brand_slug === brand.slug).length;
      const attachmentCount = attachments.filter((a) => a.brand_slug === brand.slug).length;
      entries.push({
        id: `brand:${brand.slug}`,
        kind: "brand",
        title: brand.name,
        subtitle: `${copy.searchGroupBrands} · ${brand.country_code} · ${String(modelCount)} / ${String(attachmentCount)}`,
        href: buildLocalizedPath(locale, `/brands/${brand.slug}/`),
        searchTokens: `${brand.name} ${brand.slug} ${brand.country_code} ${brand.default_unit_system}`.toLowerCase(),
      });
    }

    for (const guide of guides) {
      entries.push({
        id: `guide:${guide.slug}`,
        kind: "guide",
        title: guide.title,
        subtitle: copy.searchGroupGuides,
        href: buildLocalizedPath(locale, `/guides/${guide.slug}/`),
        searchTokens: `${guide.title} ${guide.slug} ${guide.summary} ${guide.target_intent}`.toLowerCase(),
      });
    }

    return entries;
  }, [copy, formatHole, formatTube, locale, translator]);

  const { exactMatches, fuzzySuggestions } = React.useMemo(() => queryEntries(corpus, query), [corpus, query]);
  const defaultEntries = React.useMemo(() => corpus.slice(0, 6), [corpus]);

  const displayedItems =
    query.trim().length === 0 ? defaultEntries : exactMatches.length > 0 ? exactMatches : fuzzySuggestions;

  const isFuzzyFallback = query.trim().length > 0 && exactMatches.length === 0;

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setQuery("");
      }
      setActiveIndex(0);
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  React.useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target !== null &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      handleOpenChange(true);
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [handleOpenChange]);

  React.useEffect(() => {
    if (!open) {
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      handleOpenChange(false);
      return;
    }
    if (displayedItems.length === 0) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % displayedItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + displayedItems.length) % displayedItems.length);
    } else if (event.key === "Enter") {
      const target = displayedItems[activeIndex];
      if (target !== undefined) {
        event.preventDefault();
        handleOpenChange(false);
        router.push(target.href);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="top-[14%] max-h-[76vh] translate-y-0 gap-3 overflow-hidden p-4 sm:max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2 text-base leading-6">
            <CompassIcon className="size-4 text-brand" aria-hidden="true" />
            {copy.searchModalTitle}
          </DialogTitle>
        </DialogHeader>

        <div className="flex h-10 items-center rounded-full border border-input bg-card px-3.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25">
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className="h-full w-full bg-transparent px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label={copy.clearSearch}
              className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none inline-flex h-5 shrink-0 items-center justify-center rounded border border-border bg-secondary px-1.5 font-mono text-[11px] font-medium text-muted-foreground">
              Esc
            </kbd>
          )}
        </div>

        <div className="max-h-[52vh] overflow-y-auto pr-0.5">
          {query.trim().length === 0 && (
            <p className="px-2 pb-2 text-xs leading-4 text-muted-foreground">{copy.searchEmptyHint}</p>
          )}
          {isFuzzyFallback && (
            <p className="px-2 pb-2 text-xs leading-4 text-muted-foreground">{copy.searchNoExactMatch}</p>
          )}

          {displayedItems.length > 0 ? (
            <ul role="listbox" aria-label={copy.searchModalTitle} className="flex flex-col gap-0.5">
              {displayedItems.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={item.id} role="option" aria-selected={isSelected}>
                    <Link
                      href={item.href}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleOpenChange(false)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                        isSelected ? "bg-secondary text-foreground" : "text-foreground hover:bg-secondary/70",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card",
                            item.kind === "tool" ? "text-brand" : "text-muted-foreground",
                          )}
                        >
                          <EntryKindIcon kind={item.kind} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">{item.title}</div>
                          <div className="truncate text-xs leading-4 text-muted-foreground tabular-nums">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {item.meta !== undefined && (
                          <span className="text-xs font-medium text-muted-foreground tabular-nums">{item.meta}</span>
                        )}
                        <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
              0 matches
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
