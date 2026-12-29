"use client";

import Link from "next/link";
import {
  AnchorIcon,
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CircleDotIcon,
  CompassIcon,
  DiscIcon,
  GitForkIcon,
  LayoutGridIcon,
  Link2Icon,
  MoveUpRightIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  TableIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  ATTACHMENT_CATEGORIES,
  formatBrandProductName,
  MOUNT_TYPES,
  REGIONS,
  type Attachment,
  type AttachmentCategory,
  type Locale,
  type MountType,
  type Region,
} from "@powerrack/catalog";

import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  cn,
} from "@/components/ui";
import { getAllAttachments, getAllBrands } from "@/lib/catalog-data";
import { useTranslator } from "@/lib/i18n-context";
import { useUnits } from "@/lib/unit-context";

import { classifyTubeEcosystem, getCatalogCopy, type TubeEcosystemBucket } from "./catalog-copy";
import { ProductCard } from "./ProductCard";
import { hasRealProductImage, ProductTile, resolveProductImage } from "./ProductTile";

export interface AttachmentCatalogFilterProps {
  readonly locale: Locale;
  readonly initialBrandSlug?: string | undefined;
}

type ViewMode = "card" | "table";
type SortKey = "featured" | "name_asc" | "price_asc" | "price_desc" | "capacity_desc" | "pin_desc";

interface AttFilterUiCopy {
  readonly filters: string;
  readonly clearAll: string;
  readonly showPrefix: string;
  readonly itemsNoun: string;
  readonly noMatchesBtn: string;
  readonly sortLabel: string;
  readonly sortFeatured: string;
  readonly sortName: string;
  readonly sortPriceAsc: string;
  readonly sortPriceDesc: string;
  readonly sortCapacityDesc: string;
  readonly sortPinDesc: string;
  readonly cardView: string;
  readonly tableView: string;
  readonly pinRange: string;
  readonly capacityRange: string;
  readonly anyLabel: string;
  readonly modelCol: string;
  readonly pinPrefix: string;
  readonly safetyOptions: string;
}

const ATT_UI: Record<Locale, AttFilterUiCopy> = {
  en: {
    filters: "Filters",
    clearAll: "Clear all",
    showPrefix: "Show",
    itemsNoun: "attachments",
    noMatchesBtn: "No matches",
    sortLabel: "Sort",
    sortFeatured: "Featured",
    sortName: "Name A–Z",
    sortPriceAsc: "Price: Low to High",
    sortPriceDesc: "Price: High to Low",
    sortCapacityDesc: "Capacity: Highest",
    sortPinDesc: "Pin Size: Largest",
    cardView: "Card view",
    tableView: "Table view",
    pinRange: "Pin diameter (mm)",
    capacityRange: "Rated weight capacity",
    anyLabel: "Any",
    modelCol: "Attachment",
    pinPrefix: "Pin",
    safetyOptions: "Safety & protection",
  },
  de: {
    filters: "Filter",
    clearAll: "Alle löschen",
    showPrefix: "Zeige",
    itemsNoun: "Zubehörteile",
    noMatchesBtn: "Keine Treffer",
    sortLabel: "Sortieren",
    sortFeatured: "Empfohlen",
    sortName: "Name A–Z",
    sortPriceAsc: "Preis: aufsteigend",
    sortPriceDesc: "Preis: absteigend",
    sortCapacityDesc: "Belastbarkeit: höchste",
    sortPinDesc: "Bolzenmaß: größtes",
    cardView: "Kartenansicht",
    tableView: "Tabellenansicht",
    pinRange: "Bolzendurchmesser (mm)",
    capacityRange: "Max. Belastbarkeit",
    anyLabel: "Alle",
    modelCol: "Zubehör",
    pinPrefix: "Bolzen",
    safetyOptions: "Sicherheit & Schutz",
  },
  fr: {
    filters: "Filtres",
    clearAll: "Tout effacer",
    showPrefix: "Afficher",
    itemsNoun: "accessoires",
    noMatchesBtn: "Aucun résultat",
    sortLabel: "Trier",
    sortFeatured: "Pertinence",
    sortName: "Nom A–Z",
    sortPriceAsc: "Prix croissant",
    sortPriceDesc: "Prix décroissant",
    sortCapacityDesc: "Charge max.",
    sortPinDesc: "Diamètre d'axe",
    cardView: "Vue cartes",
    tableView: "Vue tableau",
    pinRange: "Diamètre d'axe (mm)",
    capacityRange: "Charge maximale",
    anyLabel: "Tous",
    modelCol: "Accessoire",
    pinPrefix: "Axe",
    safetyOptions: "Sécurité et protection",
  },
  es: {
    filters: "Filtros",
    clearAll: "Borrar todo",
    showPrefix: "Mostrar",
    itemsNoun: "accesorios",
    noMatchesBtn: "Sin resultados",
    sortLabel: "Ordenar",
    sortFeatured: "Destacados",
    sortName: "Nombre A–Z",
    sortPriceAsc: "Precio: menor a mayor",
    sortPriceDesc: "Precio: mayor a menor",
    sortCapacityDesc: "Capacidad: mayor",
    sortPinDesc: "Diámetro de pin",
    cardView: "Vista tarjetas",
    tableView: "Vista tabla",
    pinRange: "Diámetro de pin (mm)",
    capacityRange: "Capacidad de carga",
    anyLabel: "Todos",
    modelCol: "Accesorio",
    pinPrefix: "Pin",
    safetyOptions: "Seguridad y protección",
  },
  ja: {
    filters: "絞り込み",
    clearAll: "すべてクリア",
    showPrefix: "表示",
    itemsNoun: "件のパーツ",
    noMatchesBtn: "該当なし",
    sortLabel: "並び替え",
    sortFeatured: "おすすめ順",
    sortName: "名前順",
    sortPriceAsc: "価格が安い順",
    sortPriceDesc: "価格が高い順",
    sortCapacityDesc: "耐荷重が高い順",
    sortPinDesc: "ピン径が大きい順",
    cardView: "カード表示",
    tableView: "テーブル表示",
    pinRange: "ピン径 (mm)",
    capacityRange: "耐荷重",
    anyLabel: "すべて",
    modelCol: "アタッチメント",
    pinPrefix: "ピン",
    safetyOptions: "安全・保護仕様",
  },
  zh: {
    filters: "筛选",
    clearAll: "清空全部",
    showPrefix: "查看",
    itemsNoun: "款配件",
    noMatchesBtn: "无匹配项",
    sortLabel: "排序",
    sortFeatured: "默认排序",
    sortName: "名称 A–Z",
    sortPriceAsc: "价格从低到高",
    sortPriceDesc: "价格从高到低",
    sortCapacityDesc: "承重从高到低",
    sortPinDesc: "插销直径从大到小",
    cardView: "卡片视图",
    tableView: "表格视图",
    pinRange: "插销直径 (mm)",
    capacityRange: "标称承重",
    anyLabel: "不限",
    modelCol: "配件型号",
    pinPrefix: "插销",
    safetyOptions: "安全与防护",
  },
};

const CATEGORY_ICON_MAP: Record<AttachmentCategory, LucideIcon> = {
  j_cup: AnchorIcon,
  spotter_arms: ShieldCheckIcon,
  safety_straps: Link2Icon,
  dip_attachment: GitForkIcon,
  landmine: CompassIcon,
  weight_horn: DiscIcon,
  jammer_arms: MoveUpRightIcon,
  leg_roller: CircleDotIcon,
};

const CURRENCY_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 1.09,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.65,
  JPY: 0.0066,
  SEK: 0.095,
};

function approxUsd(cents: number | null, currency: string): number | null {
  if (cents === null) return null;
  const rate = CURRENCY_TO_USD[currency] ?? 1;
  return Math.round((cents / 100) * rate);
}

function buildHistogram(values: readonly number[], min: number, max: number, bins = 12): readonly number[] {
  const counts = Array.from({ length: bins }, () => 0);
  const span = Math.max(0.1, max - min);
  for (const v of values) {
    const ratio = (v - min) / span;
    const idx = Math.max(0, Math.min(bins - 1, Math.floor(ratio * bins)));
    counts[idx] = (counts[idx] ?? 0) + 1;
  }
  return counts;
}

function MiniHistogram({
  bins,
  domainMin,
  domainMax,
  rangeMin,
  rangeMax,
}: {
  readonly bins: readonly number[];
  readonly domainMin: number;
  readonly domainMax: number;
  readonly rangeMin: number;
  readonly rangeMax: number;
}) {
  const maxCount = Math.max(1, ...bins);
  const span = Math.max(0.1, domainMax - domainMin);
  return (
    <div className="flex h-12 items-end gap-1 px-0.5" aria-hidden="true">
      {bins.map((count, idx) => {
        const binStart = domainMin + (idx / bins.length) * span;
        const binEnd = domainMin + ((idx + 1) / bins.length) * span;
        const inRange = binEnd >= rangeMin && binStart <= rangeMax;
        const pct = count === 0 ? 0 : Math.max(10, Math.round((count / maxCount) * 100));
        return (
          <div key={idx} className="flex h-full flex-1 items-end">
            <div
              className={cn(
                "w-full rounded-t-xs transition-colors",
                count === 0 ? "h-[2px] bg-border" : inRange ? "bg-foreground/80" : "bg-border",
              )}
              style={count > 0 ? { height: `${String(pct)}%` } : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}

function parseEcoParam(raw: string | null): TubeEcosystemBucket | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (val === "true-3x3" || val === "true_3x3") return "true_3x3";
  if (val === "metric-75" || val === "metric_75") return "metric_75";
  if (val === "german-80" || val === "german_80") return "german_80";
  if (val === "swedish-70" || val === "swedish_70") return "swedish_70";
  if (val === "rect_2x3") return "rect_2x3";
  if (val === "small_2x2") return "small_2x2";
  return null;
}

export function AttachmentCatalogFilter({ locale, initialBrandSlug }: AttachmentCatalogFilterProps) {
  const units = useUnits();
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const ui = ATT_UI[locale];

  const brands = getAllBrands();
  const attachments = getAllAttachments();
  const brandMap = new Map(brands.map((b) => [b.slug, b]));

  // Numeric domains for histograms (static catalog data)
  const pinVals = attachments.map((a) => a.pin_diameter_mm).filter((v): v is number => v !== null);
  const pinDomainMin = pinVals.length > 0 ? Math.floor(Math.min(...pinVals)) : 14;
  const pinDomainMax = pinVals.length > 0 ? Math.ceil(Math.max(...pinVals)) : 27;

  const capVals = attachments.map((a) => a.weight_capacity_kg).filter((v): v is number => v !== null);
  const capDomainMin = capVals.length > 0 ? Math.floor(Math.min(...capVals) / 50) * 50 : 100;
  const capDomainMax = capVals.length > 0 ? Math.ceil(Math.max(...capVals) / 50) * 50 : 1000;

  const pinHistogram = buildHistogram(pinVals, pinDomainMin, pinDomainMax);
  const capacityHistogram = buildHistogram(capVals, capDomainMin, capDomainMax);

  // State
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AttachmentCategory | "all">("all");
  const [mountType, setMountType] = useState<MountType | "all">("all");
  const [tubeBucket, setTubeBucket] = useState<TubeEcosystemBucket | "all">("all");
  const [regionFilter, setRegionFilter] = useState<Region | "all">("all");
  const [brandFilter, setBrandFilter] = useState<string>(initialBrandSlug ?? "all");
  const [safetyOnly, setSafetyOnly] = useState(false);
  const [uhmwOnly, setUhmwOnly] = useState(false);
  const [pinRange, setPinRange] = useState<[number, number]>([pinDomainMin, pinDomainMax]);
  const [capacityRange, setCapacityRange] = useState<[number, number]>([capDomainMin, capDomainMax]);

  const [viewMode, setViewMode] = useState<ViewMode>("card");
  const [sortKey, setSortKey] = useState<SortKey>("featured");
  const [dialogOpen, setDialogOpen] = useState(false);

  // Honor URL query params (?q, ?category, ?eco, ?upright, ?mount, ?brand, ?view)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q");
    const catParam = params.get("category");
    const ecoParam = parseEcoParam(params.get("eco") ?? params.get("upright"));
    const brandParam = params.get("brand");
    const viewParam = params.get("view");

    if (qParam !== null && qParam.trim().length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Static-export URL query hydration on mount
      setQuery(qParam.trim());
    }
    if (catParam !== null && (ATTACHMENT_CATEGORIES as readonly string[]).includes(catParam)) {
      setCategory(catParam as AttachmentCategory);
    }
    if (ecoParam !== null) {
      setTubeBucket(ecoParam);
    }
    if (brandParam !== null && brands.some((b) => b.slug === brandParam)) {
      setBrandFilter(brandParam);
    }
    if (viewParam === "card" || viewParam === "table") {
      setViewMode(viewParam);
    }
  }, [brands]);

  const isPinFiltered = pinRange[0] > pinDomainMin || pinRange[1] < pinDomainMax;
  const isCapacityFiltered = capacityRange[0] > capDomainMin || capacityRange[1] < capDomainMax;

  interface AttSnapshot {
    readonly q: string;
    readonly cat: AttachmentCategory | "all";
    readonly mount: MountType | "all";
    readonly tube: TubeEcosystemBucket | "all";
    readonly region: Region | "all";
    readonly brand: string;
    readonly safety: boolean;
    readonly uhmw: boolean;
    readonly pRange: [number, number];
    readonly cRange: [number, number];
  }

  const currentSnapshot: AttSnapshot = useMemo(
    () => ({
      q: query,
      cat: category,
      mount: mountType,
      tube: tubeBucket,
      region: regionFilter,
      brand: brandFilter,
      safety: safetyOnly,
      uhmw: uhmwOnly,
      pRange: pinRange,
      cRange: capacityRange,
    }),
    [brandFilter, capacityRange, category, mountType, pinRange, query, regionFilter, safetyOnly, tubeBucket, uhmwOnly],
  );

  const matchesSnapshot = (att: Attachment, snap: AttSnapshot): boolean => {
    const brand = brandMap.get(att.brand_slug);
    const q = snap.q.trim().toLowerCase();
    if (q.length > 0) {
      const hay = `${brand?.name ?? ""} ${att.name} ${att.slug} ${att.target_tube_nominal ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (snap.cat !== "all" && att.category !== snap.cat) return false;
    if (snap.mount !== "all" && att.mount_type !== snap.mount) return false;
    if (snap.brand !== "all" && att.brand_slug !== snap.brand) return false;
    if (snap.region !== "all" && !att.regions.includes(snap.region)) return false;
    if (snap.safety && !att.is_safety_critical) return false;
    if (snap.uhmw && !att.uhmw_lined) return false;
    if (snap.tube !== "all") {
      if (att.target_tube_front_mm === null || att.target_tube_side_mm === null) return false;
      if (classifyTubeEcosystem(att.target_tube_front_mm, att.target_tube_side_mm) !== snap.tube) return false;
    }
    if (snap.pRange[0] > pinDomainMin || snap.pRange[1] < pinDomainMax) {
      if (att.pin_diameter_mm === null) return false;
      if (att.pin_diameter_mm < snap.pRange[0] || att.pin_diameter_mm > snap.pRange[1]) return false;
    }
    if (snap.cRange[0] > capDomainMin || snap.cRange[1] < capDomainMax) {
      if (att.weight_capacity_kg === null) return false;
      if (att.weight_capacity_kg < snap.cRange[0] || att.weight_capacity_kg > snap.cRange[1]) return false;
    }
    return true;
  };

  const filtered = useMemo(() => {
    const list = attachments.filter((att) => matchesSnapshot(att, currentSnapshot));
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case "featured": {
          const photoDiff = (hasRealProductImage(b) ? 1 : 0) - (hasRealProductImage(a) ? 1 : 0);
          if (photoDiff !== 0) return photoDiff;
          return a.name.localeCompare(b.name);
        }
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "price_asc":
          return (approxUsd(a.msrp_cents, a.currency) ?? 999_999) - (approxUsd(b.msrp_cents, b.currency) ?? 999_999);
        case "price_desc":
          return (approxUsd(b.msrp_cents, b.currency) ?? -1) - (approxUsd(a.msrp_cents, a.currency) ?? -1);
        case "capacity_desc":
          return (b.weight_capacity_kg ?? -1) - (a.weight_capacity_kg ?? -1);
        case "pin_desc":
          return (b.pin_diameter_mm ?? -1) - (a.pin_diameter_mm ?? -1);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- matchesSnapshot closes over stable domains
  }, [attachments, currentSnapshot, sortKey]);

  const countWith = (override: Partial<AttSnapshot>): number => {
    const next: AttSnapshot = { ...currentSnapshot, ...override };
    let total = 0;
    for (const att of attachments) {
      if (matchesSnapshot(att, next)) total += 1;
    }
    return total;
  };

  const dialogFilterCount =
    (mountType !== "all" ? 1 : 0) +
    (tubeBucket !== "all" ? 1 : 0) +
    (regionFilter !== "all" ? 1 : 0) +
    (brandFilter !== "all" && brandFilter !== initialBrandSlug ? 1 : 0) +
    (safetyOnly ? 1 : 0) +
    (uhmwOnly ? 1 : 0) +
    (isPinFiltered ? 1 : 0) +
    (isCapacityFiltered ? 1 : 0);

  const resetDialogFilters = () => {
    setMountType("all");
    setTubeBucket("all");
    setRegionFilter("all");
    setBrandFilter(initialBrandSlug ?? "all");
    setSafetyOnly(false);
    setUhmwOnly(false);
    setPinRange([pinDomainMin, pinDomainMax]);
    setCapacityRange([capDomainMin, capDomainMax]);
  };

  const resetAll = () => {
    setQuery("");
    setCategory("all");
    resetDialogFilters();
  };

  const activeChips = (() => {
    const chips: { readonly key: string; readonly label: string; readonly clear: () => void }[] = [];
    if (query.trim().length > 0) {
      chips.push({ key: "q", label: `"${query.trim()}"`, clear: () => setQuery("") });
    }
    if (tubeBucket !== "all") {
      const tubeLabels: Record<TubeEcosystemBucket, string> = {
        true_3x3: copy.filters.tubeTrue3x3,
        metric_75: copy.filters.tubeMetric75,
        german_80: copy.filters.tubeGerman80,
        swedish_70: copy.filters.tubeSwedish70,
        rect_2x3: copy.filters.tube2x3,
        small_2x2: copy.filters.tube2x2,
      };
      chips.push({ key: "tube", label: tubeLabels[tubeBucket], clear: () => setTubeBucket("all") });
    }
    if (mountType !== "all") {
      chips.push({ key: "mount", label: copy.mountTypes[mountType], clear: () => setMountType("all") });
    }
    if (regionFilter !== "all") {
      chips.push({ key: "reg", label: `${copy.filters.region}: ${regionFilter}`, clear: () => setRegionFilter("all") });
    }
    if (brandFilter !== "all" && brandFilter !== initialBrandSlug) {
      chips.push({
        key: "brand",
        label: brandMap.get(brandFilter)?.name ?? brandFilter,
        clear: () => setBrandFilter(initialBrandSlug ?? "all"),
      });
    }
    if (safetyOnly) {
      chips.push({ key: "safety", label: copy.filters.safetyOnly, clear: () => setSafetyOnly(false) });
    }
    if (uhmwOnly) {
      chips.push({ key: "uhmw", label: copy.common.uhmwLined, clear: () => setUhmwOnly(false) });
    }
    if (isPinFiltered) {
      chips.push({
        key: "pin",
        label: `${ui.pinPrefix} ${String(pinRange[0])}–${String(pinRange[1])} mm`,
        clear: () => setPinRange([pinDomainMin, pinDomainMax]),
      });
    }
    if (isCapacityFiltered) {
      chips.push({
        key: "cap",
        label: `${units.formatWeight(capacityRange[0])}–${units.formatWeight(capacityRange[1])}`,
        clear: () => setCapacityRange([capDomainMin, capDomainMax]),
      });
    }
    return chips;
  })();

  const tubeOptions: readonly { readonly value: TubeEcosystemBucket | "all"; readonly label: string }[] = [
    { value: "all", label: ui.anyLabel },
    { value: "true_3x3", label: copy.filters.tubeTrue3x3 },
    { value: "metric_75", label: copy.filters.tubeMetric75 },
    { value: "german_80", label: copy.filters.tubeGerman80 },
    { value: "swedish_70", label: copy.filters.tubeSwedish70 },
    { value: "rect_2x3", label: copy.filters.tube2x3 },
    { value: "small_2x2", label: copy.filters.tube2x2 },
  ];

  const toggleTableSort = (ascKey: SortKey, descKey: SortKey) => {
    setSortKey((prev) => (prev === descKey ? ascKey : descKey));
  };

  return (
    <div className="space-y-5">
      {/* Sticky Minimal Horizontal Icon Category Bar + Right-Pinned Filters Pill */}
      <div className="sticky top-[72px] z-30 -mx-5 border-b border-border bg-background/95 px-5 backdrop-blur-md sm:-mx-6 sm:px-6 md:top-20">
        <div className="flex items-center gap-3">
          <nav
            aria-label={copy.filters.category}
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-5 overflow-x-auto sm:gap-7"
          >
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
              className={cn(
                "group relative flex shrink-0 flex-col items-center gap-1.5 py-3 text-xs leading-4 whitespace-nowrap transition-colors",
                category === "all"
                  ? "font-semibold text-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              <LayoutGridIcon className="size-5" strokeWidth={1.5} aria-hidden="true" />
              <span>{copy.common.all}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-0 bottom-0 h-[2px] transition-colors",
                  category === "all" ? "bg-foreground" : "bg-transparent group-hover:bg-border",
                )}
              />
            </button>

            {ATTACHMENT_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICON_MAP[cat];
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat)}
                  className={cn(
                    "group relative flex shrink-0 flex-col items-center gap-1.5 py-3 text-xs leading-4 whitespace-nowrap transition-colors",
                    active
                      ? "font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{copy.attachmentCategories[cat]}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute inset-x-0 bottom-0 h-[2px] transition-colors",
                      active ? "bg-foreground" : "bg-transparent group-hover:bg-border",
                    )}
                  />
                </button>
              );
            })}
          </nav>

          {/* Right-Pinned Filters Pill Button */}
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground",
              dialogFilterCount > 0 ? "border-foreground" : "border-input",
            )}
          >
            <SlidersHorizontalIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{ui.filters}</span>
            {dialogFilterCount > 0 ? (
              <span className="grid size-5 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background tabular-nums">
                {String(dialogFilterCount)}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {/* Centered wiki-tpl Filter Dialog with 12-Bar Distribution Histograms */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
          <DialogHeader className="border-b border-border px-6 py-4">
            <DialogTitle className="text-center font-heading text-base font-semibold">{ui.filters}</DialogTitle>
          </DialogHeader>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {/* Pin Diameter Histogram + Dual Range Slider */}
            <section className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-foreground">{ui.pinRange}</h3>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {String(pinRange[0])} mm – {String(pinRange[1])} mm
                </span>
              </div>
              <div className="rounded-xl border border-border bg-card p-3.5">
                <MiniHistogram
                  bins={pinHistogram}
                  domainMin={pinDomainMin}
                  domainMax={pinDomainMax}
                  rangeMin={pinRange[0]}
                  rangeMax={pinRange[1]}
                />
                <div className="mt-2">
                  <Slider
                    variant="default"
                    min={pinDomainMin}
                    max={pinDomainMax}
                    step={0.5}
                    value={pinRange}
                    onValueChange={(vals) => {
                      if (vals.length === 2) {
                        setPinRange([vals[0]!, vals[1]!]);
                      }
                    }}
                    aria-label={ui.pinRange}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    { label: ui.anyLabel, range: [pinDomainMin, pinDomainMax] as [number, number] },
                    {
                      label: '5/8" (15.5–16.5 mm)',
                      range: [Math.max(15.5, pinDomainMin), Math.min(16.5, pinDomainMax)] as [number, number],
                    },
                    {
                      label: '1" (24.5–26 mm)',
                      range: [Math.max(24.5, pinDomainMin), pinDomainMax] as [number, number],
                    },
                    {
                      label: "20–21 mm (ATX)",
                      range: [Math.max(19.5, pinDomainMin), Math.min(21.5, pinDomainMax)] as [number, number],
                    },
                  ].map((preset) => {
                    const active = pinRange[0] === preset.range[0] && pinRange[1] === preset.range[1];
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setPinRange(preset.range)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-foreground bg-foreground text-background"
                            : "border-input bg-card text-foreground hover:border-foreground",
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Weight Capacity Histogram + Dual Range Slider */}
            <section className="space-y-3 border-t border-border pt-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-foreground">{ui.capacityRange}</h3>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {units.formatWeight(capacityRange[0])} – {units.formatWeight(capacityRange[1])}
                </span>
              </div>
              <div className="rounded-xl border border-border bg-card p-3.5">
                <MiniHistogram
                  bins={capacityHistogram}
                  domainMin={capDomainMin}
                  domainMax={capDomainMax}
                  rangeMin={capacityRange[0]}
                  rangeMax={capacityRange[1]}
                />
                <div className="mt-2">
                  <Slider
                    variant="default"
                    min={capDomainMin}
                    max={capDomainMax}
                    step={25}
                    value={capacityRange}
                    onValueChange={(vals) => {
                      if (vals.length === 2) {
                        setCapacityRange([vals[0]!, vals[1]!]);
                      }
                    }}
                    aria-label={ui.capacityRange}
                  />
                </div>
              </div>
            </section>

            {/* Target Upright Ecosystem */}
            <section className="space-y-2.5 border-t border-border pt-5">
              <h3 className="text-[15px] font-semibold text-foreground">{copy.filters.tubeEcosystem}</h3>
              <div className="flex flex-wrap gap-2">
                {tubeOptions.map((opt) => {
                  const active = tubeBucket === opt.value;
                  const count = countWith({ tube: opt.value });
                  const disabled = !active && count === 0;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setTubeBucket(opt.value)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        active
                          ? "border-foreground bg-foreground text-background"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      <span>{opt.label}</span>
                      <span className={cn("tabular-nums", active ? "text-background/75" : "text-muted-foreground")}>
                        {String(count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Mount Type */}
            <section className="space-y-2.5 border-t border-border pt-5">
              <h3 className="text-[15px] font-semibold text-foreground">{copy.filters.mountType}</h3>
              <div className="flex flex-wrap gap-2">
                {(["all", ...MOUNT_TYPES] as const).map((mt) => {
                  const active = mountType === mt;
                  const count = countWith({ mount: mt });
                  const disabled = !active && count === 0;
                  return (
                    <button
                      key={mt}
                      type="button"
                      disabled={disabled}
                      onClick={() => setMountType(mt)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        active
                          ? "border-foreground bg-foreground text-background"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      <span>{mt === "all" ? ui.anyLabel : copy.mountTypes[mt]}</span>
                      <span className={cn("tabular-nums", active ? "text-background/75" : "text-muted-foreground")}>
                        {String(count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Brand Chips */}
            {initialBrandSlug === undefined ? (
              <section className="space-y-2.5 border-t border-border pt-5">
                <h3 className="text-[15px] font-semibold text-foreground">{copy.filters.brand}</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setBrandFilter("all")}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      brandFilter === "all"
                        ? "border-foreground bg-foreground text-background"
                        : "border-input bg-card text-foreground hover:border-foreground",
                    )}
                  >
                    <span>{ui.anyLabel}</span>
                    <span
                      className={cn(
                        "tabular-nums",
                        brandFilter === "all" ? "text-background/75" : "text-muted-foreground",
                      )}
                    >
                      {String(countWith({ brand: "all" }))}
                    </span>
                  </button>
                  {brands.map((brand) => {
                    const active = brandFilter === brand.slug;
                    const count = countWith({ brand: brand.slug });
                    const disabled = !active && count === 0;
                    return (
                      <button
                        key={brand.slug}
                        type="button"
                        disabled={disabled}
                        onClick={() => setBrandFilter(brand.slug)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                          active
                            ? "border-foreground bg-foreground text-background"
                            : "border-input bg-card text-foreground hover:border-foreground",
                        )}
                      >
                        <span>{brand.name}</span>
                        <span className={cn("tabular-nums", active ? "text-background/75" : "text-muted-foreground")}>
                          {String(count)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {/* Region & Safety / UHMW */}
            <section className="grid grid-cols-1 gap-5 border-t border-border pt-5 sm:grid-cols-2">
              <div className="space-y-2.5">
                <h3 className="text-[15px] font-semibold text-foreground">{copy.filters.region}</h3>
                <div className="flex flex-wrap gap-2">
                  {(["all", ...REGIONS] as const).map((reg) => {
                    const active = regionFilter === reg;
                    const count = countWith({ region: reg });
                    const disabled = !active && count === 0;
                    return (
                      <button
                        key={reg}
                        type="button"
                        disabled={disabled}
                        onClick={() => setRegionFilter(reg)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                          active
                            ? "border-foreground bg-foreground text-background"
                            : "border-input bg-card text-foreground hover:border-foreground",
                        )}
                      >
                        <span>{reg === "all" ? ui.anyLabel : reg}</span>
                        <span className={cn("tabular-nums", active ? "text-background/75" : "text-muted-foreground")}>
                          {String(count)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-[15px] font-semibold text-foreground">{ui.safetyOptions}</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSafetyOnly((prev) => !prev)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      safetyOnly
                        ? "border-foreground bg-foreground text-background"
                        : "border-input bg-card text-foreground hover:border-foreground",
                    )}
                  >
                    <span>{copy.filters.safetyOnly}</span>
                    <span className={cn("tabular-nums", safetyOnly ? "text-background/75" : "text-muted-foreground")}>
                      {String(countWith({ safety: true }))}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUhmwOnly((prev) => !prev)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      uhmwOnly
                        ? "border-foreground bg-foreground text-background"
                        : "border-input bg-card text-foreground hover:border-foreground",
                    )}
                  >
                    <span>{copy.common.uhmwLined}</span>
                    <span className={cn("tabular-nums", uhmwOnly ? "text-background/75" : "text-muted-foreground")}>
                      {String(countWith({ uhmw: true }))}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          <div className="flex items-center justify-between border-t border-border bg-card px-6 py-4">
            <button
              type="button"
              onClick={resetDialogFilters}
              className="text-sm font-medium text-foreground underline underline-offset-4 hover:opacity-75"
            >
              {ui.clearAll}
            </button>
            <Button
              type="button"
              variant="default"
              disabled={filtered.length === 0}
              onClick={() => setDialogOpen(false)}
              className="h-11 rounded-xl px-6 font-semibold tabular-nums"
            >
              {filtered.length === 0 ? ui.noMatchesBtn : `${ui.showPrefix} ${String(filtered.length)} ${ui.itemsNoun}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Result Bar: Count + Inline Search + Active Chips + Sort + Card/Table Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="text-sm font-semibold text-foreground tabular-nums">
            {String(filtered.length)} {ui.itemsNoun}
          </p>

          <div className="relative w-full sm:w-56">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.common.searchPlaceholderAttachments}
              aria-label={copy.common.searchPlaceholderAttachments}
              className="h-9 w-full rounded-full border border-input bg-card pr-7 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query.length > 0 ? (
              <button
                type="button"
                aria-label={copy.common.clearSearch}
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-foreground"
            >
              <span>{chip.label}</span>
              <XIcon className="size-3 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
            <SelectTrigger size="sm" aria-label={ui.sortLabel} className="w-[180px] rounded-full bg-card text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">{ui.sortFeatured}</SelectItem>
              <SelectItem value="name_asc">{ui.sortName}</SelectItem>
              <SelectItem value="price_asc">{ui.sortPriceAsc}</SelectItem>
              <SelectItem value="price_desc">{ui.sortPriceDesc}</SelectItem>
              <SelectItem value="capacity_desc">{ui.sortCapacityDesc}</SelectItem>
              <SelectItem value="pin_desc">{ui.sortPinDesc}</SelectItem>
            </SelectContent>
          </Select>

          <div className="inline-flex items-center rounded-full border border-input bg-card p-0.5">
            <button
              type="button"
              aria-label={ui.cardView}
              aria-pressed={viewMode === "card"}
              onClick={() => setViewMode("card")}
              className={cn(
                "grid size-8 place-items-center rounded-full transition-colors",
                viewMode === "card" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayoutGridIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={ui.tableView}
              aria-pressed={viewMode === "table"}
              onClick={() => setViewMode("table")}
              className={cn(
                "grid size-8 place-items-center rounded-full transition-colors",
                viewMode === "table" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <TableIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold text-foreground tabular-nums">
            {copy.common.noMatchesTitle}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{copy.common.noMatchesHint}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1.5 rounded-full border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
              >
                <span>{chip.label}</span>
                <XIcon className="size-3" aria-hidden="true" />
              </button>
            ))}
            <Button type="button" variant="default" size="sm" className="rounded-full px-4" onClick={resetAll}>
              {copy.common.clearAllFilters}
            </Button>
          </div>
        </div>
      ) : viewMode === "card" ? (
        /* 5-Column ProductCard Grid */
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((att, idx) => {
            const brand = brandMap.get(att.brand_slug);
            const priceText = units.formatPrice(att.msrp_cents, att.currency);
            const pinSpec =
              att.pin_diameter_mm !== null ? `${ui.pinPrefix} ${units.formatHole(att.pin_diameter_mm)}` : undefined;
            const tubeFallback =
              att.target_tube_front_mm !== null && att.target_tube_side_mm !== null
                ? `${String(att.target_tube_front_mm)}×${String(att.target_tube_side_mm)} mm`
                : undefined;

            return (
              <ProductCard
                key={att.slug}
                href={translator.path(`/attachments/${att.slug}/`)}
                title={att.name}
                ariaLabel={formatBrandProductName(brand?.name ?? att.brand_slug, att.name)}
                headlineSpec={pinSpec}
                subtitle={`${brand?.name ?? att.brand_slug} · ${copy.attachmentCategories[att.category]}`}
                emphasis={priceText ?? tubeFallback}
                image={resolveProductImage(att)}
                fallbackKind="attachment"
                fallbackAttachmentCategory={att.category}
                badge={att.target_tube_front_mm !== null ? `${String(att.target_tube_front_mm)} mm` : undefined}
                priority={idx < 10}
              />
            );
          })}
        </div>
      ) : (
        /* Clean White wiki-tpl Table View */
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                <th className="py-3 pr-3 pl-4 font-medium">{ui.modelCol}</th>
                <th className="px-3 py-3 font-medium">{copy.spec.targetUpright}</th>
                <th className="px-3 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => setSortKey("pin_desc")}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>{copy.spec.pinDiameter}</span>
                    <span className="grid size-6 place-items-center rounded-full hover:bg-secondary">
                      {sortKey === "pin_desc" ? (
                        <ArrowDownIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      ) : (
                        <ArrowUpDownIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </th>
                <th className="px-3 py-3 font-medium">{copy.spec.mountType}</th>
                <th className="px-3 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => setSortKey("capacity_desc")}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>{copy.spec.weightCapacity}</span>
                    <span className="grid size-6 place-items-center rounded-full hover:bg-secondary">
                      {sortKey === "capacity_desc" ? (
                        <ArrowDownIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      ) : (
                        <ArrowUpDownIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </th>
                <th className="py-3 pr-4 pl-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleTableSort("price_asc", "price_desc")}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>{copy.commerce.officialMsrp}</span>
                    <span className="grid size-6 place-items-center rounded-full hover:bg-secondary">
                      {sortKey === "price_asc" ? (
                        <ArrowUpIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      ) : sortKey === "price_desc" ? (
                        <ArrowDownIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      ) : (
                        <ArrowUpDownIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((att) => {
                const brand = brandMap.get(att.brand_slug);
                const priceText = units.formatPrice(att.msrp_cents, att.currency);
                return (
                  <tr key={att.slug} className="h-[72px] transition-colors hover:bg-secondary/40">
                    <td className="py-2 pr-3 pl-4">
                      <div className="flex items-center gap-3">
                        <ProductTile
                          image={resolveProductImage(att)}
                          useThumb
                          fit="contain"
                          alt=""
                          fallbackKind="attachment"
                          fallbackAttachmentCategory={att.category}
                          className="size-12 shrink-0 rounded-lg ring-1 ring-border/70"
                        />
                        <div className="min-w-0">
                          <Link
                            href={translator.path(`/attachments/${att.slug}/`)}
                            className="block truncate font-medium text-foreground hover:underline"
                          >
                            {att.name}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">
                            {brand?.name ?? att.brand_slug} · {copy.attachmentCategories[att.category]}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 font-mono text-xs text-foreground tabular-nums">
                      {att.target_tube_front_mm !== null && att.target_tube_side_mm !== null
                        ? `${String(att.target_tube_front_mm)}×${String(att.target_tube_side_mm)} mm`
                        : "—"}
                    </td>
                    <td className="px-3 font-mono text-xs text-foreground tabular-nums">
                      {att.pin_diameter_mm !== null ? units.formatHole(att.pin_diameter_mm) : "—"}
                    </td>
                    <td className="px-3 text-xs text-foreground">{copy.mountTypes[att.mount_type]}</td>
                    <td className="px-3 text-xs text-foreground tabular-nums">
                      {att.weight_capacity_kg !== null ? units.formatWeight(att.weight_capacity_kg) : "—"}
                    </td>
                    <td className="py-2 pr-4 pl-3 text-xs font-semibold text-foreground tabular-nums">
                      {priceText ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
