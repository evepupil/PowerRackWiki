"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";

import { BrandAvatar } from "@/components/catalog/BrandAvatar";
import type { BrandMarkMetaLike, ProductImageMetaLike } from "@/components/catalog/media-helpers";
import { ProductTile } from "@/components/catalog/ProductTile";
import { cn } from "@/components/ui/cn";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buildLocalizedPath, type Locale } from "@/lib/i18n-shared";
import { useUnits } from "@/lib/unit-context";

export interface SearchPillProps {
  readonly locale: Locale;
  readonly className?: string | undefined;
}

type PillEntryKind = "rack" | "attachment" | "brand";

interface SearchIndexBrandItem {
  readonly slug: string;
  readonly name: string;
  readonly country_code: string;
  readonly icon_mark: BrandMarkMetaLike | null;
}

interface SearchIndexRackItem {
  readonly slug: string;
  readonly name: string;
  readonly brand_slug: string;
  readonly brand_name: string;
  readonly series_name: string | null;
  readonly structure_type: string;
  readonly tube_front_mm: number | null;
  readonly tube_side_mm: number | null;
  readonly tube_width_nominal: string | null;
  readonly hole_diameter_mm: number | null;
  readonly hole_diameter_nominal: string | null;
  readonly thumb_src: string | null;
  readonly opaque: boolean;
  readonly background: string | null;
}

interface SearchIndexAttachmentItem {
  readonly slug: string;
  readonly name: string;
  readonly brand_slug: string;
  readonly brand_name: string;
  readonly category: string;
  readonly mount_type: string;
  readonly pin_diameter_mm: number | null;
  readonly pin_diameter_nominal: string | null;
  readonly target_tube_front_mm: number | null;
  readonly target_tube_side_mm: number | null;
  readonly target_tube_nominal: string | null;
  readonly thumb_src: string | null;
  readonly opaque: boolean;
  readonly background: string | null;
}

interface SearchIndexBundle {
  readonly brands: readonly SearchIndexBrandItem[];
  readonly racks: readonly SearchIndexRackItem[];
  readonly attachments: readonly SearchIndexAttachmentItem[];
}

interface PillSearchEntry {
  readonly id: string;
  readonly kind: PillEntryKind;
  readonly title: string;
  readonly subtitle: string;
  readonly href: string;
  readonly image: ProductImageMetaLike | null;
  readonly brandIcon: BrandMarkMetaLike | null;
  readonly tokens: string;
}

interface UprightOption {
  readonly id: string;
  readonly label: string;
  readonly ecoParam: string | null;
}

interface SearchPillCopy {
  readonly placeholder: string;
  readonly submitAria: string;
  readonly anyUpright: string;
  readonly uprightAria: string;
  readonly didYouMean: string;
  readonly matchingAria: string;
  readonly rectSmallLabel: string;
  readonly loadingLabel: string;
  readonly noMatchesTitle: string;
  readonly browseAllRacks: string;
}

const PILL_COPY: Record<Locale, SearchPillCopy> = {
  en: {
    placeholder: "Search racks",
    submitAria: "Search",
    anyUpright: "Any upright",
    uprightAria: "Filter by upright tube size",
    didYouMean: "Did you mean",
    matchingAria: "Matching racks and attachments",
    rectSmallLabel: '2×3" / 2×2"',
    loadingLabel: "Loading index...",
    noMatchesTitle: "No matching racks, attachments, or brands.",
    browseAllRacks: "Browse all racks",
  },
  de: {
    placeholder: "Racks suchen",
    submitAria: "Suchen",
    anyUpright: "Alle Pfosten",
    uprightAria: "Nach Pfostenmaß filtern",
    didYouMean: "Meintest du",
    matchingAria: "Passende Racks und Zubehör",
    rectSmallLabel: '2×3" / 2×2"',
    loadingLabel: "Suchindex wird geladen...",
    noMatchesTitle: "Keine passenden Racks, Zubehörteile oder Marken.",
    browseAllRacks: "Alle Racks durchsuchen",
  },
  fr: {
    placeholder: "Chercher un rack",
    submitAria: "Rechercher",
    anyUpright: "Tous montants",
    uprightAria: "Filtrer par section de montant",
    didYouMean: "Vouliez-vous dire",
    matchingAria: "Racks et accessoires correspondants",
    rectSmallLabel: '2×3" / 2×2"',
    loadingLabel: "Chargement de l'index...",
    noMatchesTitle: "Aucun rack, accessoire ou marque correspondant.",
    browseAllRacks: "Voir tous les racks",
  },
  es: {
    placeholder: "Buscar racks",
    submitAria: "Buscar",
    anyUpright: "Cualquier poste",
    uprightAria: "Filtrar por sección de poste",
    didYouMean: "Quizás buscabas",
    matchingAria: "Racks y accesorios coincidentes",
    rectSmallLabel: '2×3" / 2×2"',
    loadingLabel: "Cargando índice...",
    noMatchesTitle: "Sin racks, accesorios ni marcas coincidentes.",
    browseAllRacks: "Ver todos los racks",
  },
  ja: {
    placeholder: "ラックを検索",
    submitAria: "検索",
    anyUpright: "支柱サイズ",
    uprightAria: "支柱サイズで絞り込む",
    didYouMean: "もしかして",
    matchingAria: "一致するラック・パーツ",
    rectSmallLabel: '2×3" / 2×2"',
    loadingLabel: "検索インデックスを読み込み中...",
    noMatchesTitle: "一致するラック・パーツ・ブランドはありません。",
    browseAllRacks: "すべてのラックを見る",
  },
  zh: {
    placeholder: "搜索深蹲架",
    submitAria: "搜索",
    anyUpright: "不限立柱",
    uprightAria: "按立柱尺寸筛选",
    didYouMean: "您是不是要找",
    matchingAria: "匹配的深蹲架与配件",
    rectSmallLabel: '2×3" / 2×2"',
    loadingLabel: "正在加载搜索索引...",
    noMatchesTitle: "未找到匹配的深蹲架、配件或品牌。",
    browseAllRacks: "浏览全部深蹲架",
  },
};

let cachedSearchIndex: SearchIndexBundle | null = null;
let cachedSearchIndexPromise: Promise<SearchIndexBundle | null> | null = null;

function loadSearchIndex(): Promise<SearchIndexBundle | null> {
  if (cachedSearchIndex !== null) {
    return Promise.resolve(cachedSearchIndex);
  }
  if (cachedSearchIndexPromise !== null) {
    return cachedSearchIndexPromise;
  }
  cachedSearchIndexPromise = fetch("/data/search-index.json")
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as SearchIndexBundle;
      cachedSearchIndex = data;
      return data;
    })
    .catch(() => null);
  return cachedSearchIndexPromise;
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

function queryPillEntries(
  corpus: readonly PillSearchEntry[],
  rawQuery: string,
): { readonly items: readonly PillSearchEntry[]; readonly fuzzy: boolean } {
  const normalized = rawQuery.trim().toLowerCase();
  if (normalized.length === 0) {
    return { items: [], fuzzy: false };
  }

  const terms = normalized.split(/\s+/).filter((t) => t.length > 0);
  const scored: { readonly entry: PillSearchEntry; readonly rank: number }[] = [];

  for (const entry of corpus) {
    if (!terms.every((t) => entry.tokens.includes(t))) {
      continue;
    }
    const titleLower = entry.title.toLowerCase();
    let rank = 6;
    if (titleLower === normalized) rank = 0;
    else if (titleLower.startsWith(normalized)) rank = 1;
    else if (titleLower.includes(normalized)) rank = 2;
    else if (entry.kind === "rack") rank = 3;
    else if (entry.kind === "attachment") rank = 4;
    else rank = 5;
    scored.push({ entry, rank });
  }

  if (scored.length > 0) {
    scored.sort((a, b) => a.rank - b.rank || a.entry.title.localeCompare(b.entry.title));
    return { items: scored.slice(0, 6).map((s) => s.entry), fuzzy: false };
  }

  if (normalized.length < 3) {
    return { items: [], fuzzy: false };
  }

  const fuzzyScored: { readonly entry: PillSearchEntry; readonly score: number }[] = [];
  for (const entry of corpus) {
    const score = diceSimilarity(normalized, entry.title);
    if (score >= 0.24) {
      fuzzyScored.push({ entry, score: entry.kind === "rack" ? score + 0.04 : score });
    }
  }
  fuzzyScored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  return { items: fuzzyScored.slice(0, 4).map((s) => s.entry), fuzzy: true };
}

function toThumbImage(
  thumbSrc: string | null,
  opaque: boolean,
  background: string | null,
  alt: string,
): ProductImageMetaLike | null {
  if (thumbSrc === null) return null;
  return {
    src: thumbSrc,
    thumb_src: thumbSrc,
    width: 400,
    height: 400,
    alt,
    opaque,
    background,
  };
}

/**
 * Centered Airbnb / wiki-tpl SearchPill:
 * - Zero static catalog import: lazily fetches & caches `/data/search-index.json` on focus/input
 * - Displays explicit localized empty-state feedback when a query yields no matches
 * - Keyboard '/' shortcut, ArrowUp/ArrowDown/Enter/Escape navigation
 */
export function SearchPill({ locale, className }: SearchPillProps) {
  const router = useRouter();
  const { formatHole } = useUnits();
  const copy = PILL_COPY[locale];

  const [text, setText] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [uprightMenuOpen, setUprightMenuOpen] = React.useState(false);
  const [selectedEco, setSelectedEco] = React.useState<string | null>(null);
  const [searchIndex, setSearchIndex] = React.useState<SearchIndexBundle | null>(() => cachedSearchIndex);
  const [loadingIndex, setLoadingIndex] = React.useState(false);

  const inputRef = React.useRef<HTMLInputElement>(null);
  const listId = React.useId();
  const inputId = React.useId();

  const ensureIndexLoaded = React.useCallback(() => {
    if (searchIndex !== null) return;
    setLoadingIndex(true);
    void loadSearchIndex().then((loaded) => {
      if (loaded !== null) {
        setSearchIndex(loaded);
      }
      setLoadingIndex(false);
    });
  }, [searchIndex]);

  const uprightOptions = React.useMemo<readonly UprightOption[]>(
    () => [
      { id: "any", label: copy.anyUpright, ecoParam: null },
      { id: "true-3x3", label: '76.2 mm (3×3")', ecoParam: "true-3x3" },
      { id: "metric-75", label: "75 mm", ecoParam: "metric-75" },
      { id: "german-80", label: "80 mm", ecoParam: "german-80" },
      { id: "swedish-70", label: "70 mm", ecoParam: "swedish-70" },
      { id: "2x3-2x2", label: copy.rectSmallLabel, ecoParam: "2x3-2x2" },
    ],
    [copy],
  );

  const corpus = React.useMemo<readonly PillSearchEntry[]>(() => {
    if (searchIndex === null) return [];
    const entries: PillSearchEntry[] = [];

    for (const model of searchIndex.racks) {
      const spec =
        model.tube_front_mm !== null && model.tube_side_mm !== null && model.hole_diameter_mm !== null
          ? `${model.brand_name} · ${String(model.tube_front_mm)}×${String(model.tube_side_mm)} mm · ${formatHole(model.hole_diameter_mm)}`
          : model.brand_name;
      entries.push({
        id: `rack:${model.slug}`,
        kind: "rack",
        title: model.name,
        subtitle: spec,
        href: buildLocalizedPath(locale, `/racks/${model.slug}/`),
        image: toThumbImage(model.thumb_src, model.opaque, model.background, `${model.brand_name} ${model.name}`),
        brandIcon: null,
        tokens: [
          model.brand_name,
          model.name,
          model.slug,
          model.series_name ?? "",
          model.tube_width_nominal ?? "",
          model.hole_diameter_nominal ?? "",
          model.tube_front_mm !== null ? `${String(model.tube_front_mm)}mm` : "",
        ]
          .join(" ")
          .toLowerCase(),
      });
    }

    for (const att of searchIndex.attachments) {
      const pinText = att.pin_diameter_mm !== null ? formatHole(att.pin_diameter_mm) : att.mount_type;
      const tubeText =
        att.target_tube_front_mm !== null && att.target_tube_side_mm !== null
          ? `${String(att.target_tube_front_mm)}×${String(att.target_tube_side_mm)} mm`
          : null;
      entries.push({
        id: `att:${att.slug}`,
        kind: "attachment",
        title: att.name,
        subtitle: tubeText ? `${att.brand_name} · ${tubeText} · ${pinText}` : `${att.brand_name} · ${pinText}`,
        href: buildLocalizedPath(locale, `/attachments/${att.slug}/`),
        image: toThumbImage(att.thumb_src, att.opaque, att.background, `${att.brand_name} ${att.name}`),
        brandIcon: null,
        tokens: [
          att.brand_name,
          att.name,
          att.slug,
          att.category.replaceAll("_", " "),
          att.target_tube_nominal ?? "",
          att.pin_diameter_nominal ?? "",
        ]
          .join(" ")
          .toLowerCase(),
      });
    }

    for (const brand of searchIndex.brands) {
      entries.push({
        id: `brand:${brand.slug}`,
        kind: "brand",
        title: brand.name,
        subtitle: brand.country_code,
        href: buildLocalizedPath(locale, `/brands/${brand.slug}/`),
        image: null,
        brandIcon: brand.icon_mark,
        tokens: `${brand.name} ${brand.slug} ${brand.country_code}`.toLowerCase(),
      });
    }

    return entries;
  }, [formatHole, locale, searchIndex]);

  const trimmedQuery = text.trim();
  const { items: suggestions, fuzzy } = React.useMemo(
    () => queryPillEntries(corpus, trimmedQuery),
    [corpus, trimmedQuery],
  );
  const showDropdown = open && trimmedQuery.length > 0;

  // Global '/' shortcut to focus SearchPill
  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function navigateToCatalog(queryValue: string, ecoValue: string | null) {
    setOpen(false);
    const q = queryValue.trim();
    const params = new URLSearchParams();
    if (q.length > 0) params.set("q", q);
    if (ecoValue !== null) params.set("eco", ecoValue);
    const qs = params.toString();
    const base = buildLocalizedPath(locale, "/racks/");
    router.push(qs.length > 0 ? `${base}?${qs}` : base);
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (suggestions.length === 0) return;
      setOpen(true);
      const last = suggestions.length - 1;
      if (event.key === "ArrowDown") {
        setActive((idx) => (idx >= last ? -1 : idx + 1));
      } else {
        setActive((idx) => (idx <= -1 ? last : idx - 1));
      }
    } else if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  }

  const activeItem = active >= 0 ? suggestions[active] : undefined;
  const activeEcoOption = uprightOptions.find((opt) => opt.ecoParam === selectedEco) ?? uprightOptions[0]!;

  return (
    <Popover open={showDropdown} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (activeItem !== undefined) {
              setOpen(false);
              router.push(activeItem.href);
            } else {
              navigateToCatalog(text, selectedEco);
            }
          }}
          className={cn(
            "flex h-11 w-full min-w-0 items-center rounded-full border border-input bg-card shadow-pill transition-shadow hover:shadow-float md:h-12",
            className,
          )}
        >
          <label htmlFor={inputId} className="sr-only">
            {copy.placeholder}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeItem ? `${listId}-${String(active)}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            value={text}
            placeholder={copy.placeholder}
            onChange={(event) => {
              ensureIndexLoaded();
              setText(event.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onFocus={() => {
              ensureIndexLoaded();
              if (text.trim().length > 0) {
                setOpen(true);
              }
            }}
            onKeyDown={handleInputKeyDown}
            className="h-full min-w-0 flex-1 rounded-full bg-transparent pr-2 pl-4 text-sm font-medium text-foreground placeholder:font-medium placeholder:text-muted-foreground focus-visible:outline-none md:pl-5 [&::-webkit-search-cancel-button]:hidden"
          />

          {/* Upright-size quick segment */}
          <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-border md:block lg:hidden xl:block" />
          <Popover open={uprightMenuOpen} onOpenChange={setUprightMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={copy.uprightAria}
                className={cn(
                  "hidden h-full shrink-0 items-center gap-1 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors hover:bg-muted md:flex lg:hidden xl:flex",
                  selectedEco === null ? "text-muted-foreground" : "text-foreground",
                )}
              >
                <span>{activeEcoOption.label}</span>
                <ChevronDownIcon className="size-3.5 opacity-70" aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="center" sideOffset={10} className="w-52 gap-0.5 rounded-2xl p-1.5 shadow-float">
              <div role="menu" aria-label={copy.uprightAria} className="flex flex-col gap-0.5">
                {uprightOptions.map((option) => {
                  const isSelected = option.ecoParam === selectedEco;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setSelectedEco(option.ecoParam);
                        setUprightMenuOpen(false);
                        navigateToCatalog(text, option.ecoParam);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors",
                        isSelected ? "bg-secondary font-semibold text-foreground" : "text-foreground hover:bg-muted",
                      )}
                    >
                      <span className="tabular-nums">{option.label}</span>
                      {isSelected ? <CheckIcon className="size-3.5 text-brand" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>

          <button
            type="submit"
            aria-label={copy.submitAria}
            className="mr-1.5 grid size-8 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground transition hover:brightness-95 md:size-9"
          >
            <SearchIcon className="size-4" strokeWidth={2.75} aria-hidden="true" />
          </button>
        </form>
      </PopoverAnchor>

      <PopoverContent
        align="start"
        sideOffset={10}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-[min(92vw,390px)] rounded-2xl p-2 shadow-float"
      >
        {loadingIndex && searchIndex === null ? (
          <p className="px-3 py-2.5 text-xs text-muted-foreground">{copy.loadingLabel}</p>
        ) : suggestions.length === 0 ? (
          <div className="flex flex-col gap-2 px-3 py-2.5">
            <p className="text-xs font-medium text-muted-foreground">{copy.noMatchesTitle}</p>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => navigateToCatalog("", selectedEco)}
              className="self-start text-xs font-semibold text-foreground underline underline-offset-2 hover:opacity-75"
            >
              {copy.browseAllRacks}
            </button>
          </div>
        ) : (
          <>
            {fuzzy ? (
              <p className="px-2 pt-1 pb-1.5 text-xs font-semibold text-muted-foreground">{copy.didYouMean}</p>
            ) : null}
            <ul
              id={listId}
              role="listbox"
              aria-label={fuzzy ? copy.didYouMean : copy.matchingAria}
              className="flex flex-col"
            >
              {suggestions.map((item, index) => (
                <li key={item.id} id={`${listId}-${String(index)}`} role="option" aria-selected={index === active}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setOpen(false);
                      router.push(item.href);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted",
                      index === active && "bg-muted",
                    )}
                  >
                    {item.kind === "brand" ? (
                      <BrandAvatar name={item.title} icon={item.brandIcon} size="md" className="size-11" />
                    ) : (
                      <ProductTile
                        image={item.image}
                        useThumb
                        fit="contain"
                        alt=""
                        fallbackKind={item.kind === "attachment" ? "attachment" : "rack"}
                        className="size-11 shrink-0 rounded-lg ring-1 ring-border/60"
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
                      <span className="block truncate text-xs text-muted-foreground tabular-nums">{item.subtitle}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
