"use client";

import Link from "next/link";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  BoxIcon,
  CheckIcon,
  Columns2Icon,
  FoldHorizontalIcon,
  Grid2x2Icon,
  Grid3x3Icon,
  LayoutGridIcon,
  PanelLeftIcon,
  PlusIcon,
  RectangleVerticalIcon,
  SearchIcon,
  ShieldIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  TableIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  formatBrandProductName,
  REGIONS,
  STRUCTURE_TYPES,
  type Brand,
  type Locale,
  type RackModel,
  type RackSeries,
  type RackVariant,
  type Region,
  type StructureType,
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
import { getAllBrands, getAllModels, getAllSeries, getAllVariants } from "@/lib/catalog-data";
import { formatMsrpRange } from "@/lib/format";
import { useTranslator } from "@/lib/i18n-context";
import { useUnits } from "@/lib/unit-context";

import { classifyTubeEcosystem, getCatalogCopy, type TubeEcosystemBucket } from "./catalog-copy";
import { ProductCard } from "./ProductCard";
import { hasRealProductImage, ProductTile, resolveProductImage } from "./ProductTile";

export interface RackCatalogFilterProps {
  readonly locale: Locale;
  readonly initialBrandSlug?: string | undefined;
}

type CategoryTabId =
  | "all"
  | "true_3x3"
  | "metric_75"
  | "german_80"
  | "swedish_70"
  | "rect_small"
  | "four_post"
  | "six_post"
  | "half_rack"
  | "folding_wall";

type HoleBucket = "all" | "1_inch" | "5_8_inch" | "11_16_inch" | "21mm" | "17mm";
type SpacingBucket = "all" | "50_8mm" | "50mm" | "westside";
type AvailabilityFilter = "all" | "current" | "discontinued";
type ViewMode = "card" | "table";
type SortKey =
  "featured" | "name_asc" | "price_asc" | "price_desc" | "height_asc" | "height_desc" | "capacity_desc" | "tube_desc";

interface EnrichedRack {
  readonly model: RackModel;
  readonly brand: Brand;
  readonly series: RackSeries;
  readonly variants: readonly RackVariant[];
  readonly tubeBucket: TubeEcosystemBucket;
  readonly minHeightMm: number | null;
  readonly maxHeightMm: number | null;
  readonly minPriceUsd: number | null;
  readonly priceRange: string | null;
  readonly hasPhoto: boolean;
}

interface FilterUiCopy {
  readonly filters: string;
  readonly clearAll: string;
  readonly showPrefix: string;
  readonly racksNoun: string;
  readonly noMatchesBtn: string;
  readonly sortLabel: string;
  readonly sortFeatured: string;
  readonly sortName: string;
  readonly sortPriceAsc: string;
  readonly sortPriceDesc: string;
  readonly sortHeightAsc: string;
  readonly sortHeightDesc: string;
  readonly sortCapacityDesc: string;
  readonly cardView: string;
  readonly tableView: string;
  readonly heightRange: string;
  readonly priceRange: string;
  readonly availability: string;
  readonly modelCol: string;
  readonly anyLabel: string;
  readonly catTrue3x3: string;
  readonly catMetric75: string;
  readonly catGerman80: string;
  readonly catSwedish70: string;
  readonly catRectSmall: string;
  readonly catFourPost: string;
  readonly catSixPost: string;
  readonly catHalfRack: string;
  readonly catFoldingWall: string;
}

const FILTER_UI: Record<Locale, FilterUiCopy> = {
  en: {
    filters: "Filters",
    clearAll: "Clear all",
    showPrefix: "Show",
    racksNoun: "racks",
    noMatchesBtn: "No matches",
    sortLabel: "Sort",
    sortFeatured: "Featured",
    sortName: "Name A–Z",
    sortPriceAsc: "Price: Low to High",
    sortPriceDesc: "Price: High to Low",
    sortHeightAsc: "Height: Shortest",
    sortHeightDesc: "Height: Tallest",
    sortCapacityDesc: "Capacity: Highest",
    cardView: "Card view",
    tableView: "Table view",
    heightRange: "Rack height",
    priceRange: "Starting MSRP (USD equiv.)",
    availability: "Availability",
    modelCol: "Model",
    anyLabel: "Any",
    catTrue3x3: 'True 3×3"',
    catMetric75: "Metric 75mm",
    catGerman80: "German 80mm",
    catSwedish70: "Swedish 70mm",
    catRectSmall: '2×3" / 2×2"',
    catFourPost: "4-Post",
    catSixPost: "6-Post",
    catHalfRack: "Half Rack",
    catFoldingWall: "Folding Wall",
  },
  de: {
    filters: "Filter",
    clearAll: "Alle löschen",
    showPrefix: "Zeige",
    racksNoun: "Racks",
    noMatchesBtn: "Keine Treffer",
    sortLabel: "Sortieren",
    sortFeatured: "Empfohlen",
    sortName: "Name A–Z",
    sortPriceAsc: "Preis: aufsteigend",
    sortPriceDesc: "Preis: absteigend",
    sortHeightAsc: "Höhe: niedrigste",
    sortHeightDesc: "Höhe: höchste",
    sortCapacityDesc: "Belastbarkeit: höchste",
    cardView: "Kartenansicht",
    tableView: "Tabellenansicht",
    heightRange: "Rack-Höhe",
    priceRange: "Einstiegspreis (UVP)",
    availability: "Verfügbarkeit",
    modelCol: "Modell",
    anyLabel: "Alle",
    catTrue3x3: '3×3" (76,2mm)',
    catMetric75: "75mm Metrisch",
    catGerman80: "80mm Deutsch",
    catSwedish70: "70mm Schwedisch",
    catRectSmall: '2×3" / 2×2"',
    catFourPost: "4-Pfosten",
    catSixPost: "6-Pfosten",
    catHalfRack: "Half Rack",
    catFoldingWall: "Wand-Klapp",
  },
  fr: {
    filters: "Filtres",
    clearAll: "Tout effacer",
    showPrefix: "Afficher",
    racksNoun: "racks",
    noMatchesBtn: "Aucun résultat",
    sortLabel: "Trier",
    sortFeatured: "Pertinence",
    sortName: "Nom A–Z",
    sortPriceAsc: "Prix croissant",
    sortPriceDesc: "Prix décroissant",
    sortHeightAsc: "Hauteur croissante",
    sortHeightDesc: "Hauteur décroissante",
    sortCapacityDesc: "Charge max.",
    cardView: "Vue cartes",
    tableView: "Vue tableau",
    heightRange: "Hauteur du rack",
    priceRange: "Prix de départ",
    availability: "Disponibilité",
    modelCol: "Modèle",
    anyLabel: "Tous",
    catTrue3x3: '3×3" (76,2mm)',
    catMetric75: "Métrique 75mm",
    catGerman80: "Allemand 80mm",
    catSwedish70: "Suédois 70mm",
    catRectSmall: '2×3" / 2×2"',
    catFourPost: "4 montants",
    catSixPost: "6 montants",
    catHalfRack: "Half Rack",
    catFoldingWall: "Mural pliant",
  },
  es: {
    filters: "Filtros",
    clearAll: "Borrar todo",
    showPrefix: "Mostrar",
    racksNoun: "racks",
    noMatchesBtn: "Sin resultados",
    sortLabel: "Ordenar",
    sortFeatured: "Destacados",
    sortName: "Nombre A–Z",
    sortPriceAsc: "Precio: menor a mayor",
    sortPriceDesc: "Precio: mayor a menor",
    sortHeightAsc: "Altura: menor",
    sortHeightDesc: "Altura: mayor",
    sortCapacityDesc: "Capacidad: mayor",
    cardView: "Vista tarjetas",
    tableView: "Vista tabla",
    heightRange: "Altura del rack",
    priceRange: "Precio inicial",
    availability: "Disponibilidad",
    modelCol: "Modelo",
    anyLabel: "Todos",
    catTrue3x3: '3×3" (76,2mm)',
    catMetric75: "Métrico 75mm",
    catGerman80: "Alemán 80mm",
    catSwedish70: "Sueco 70mm",
    catRectSmall: '2×3" / 2×2"',
    catFourPost: "4 Postes",
    catSixPost: "6 Postes",
    catHalfRack: "Half Rack",
    catFoldingWall: "Plegable pared",
  },
  ja: {
    filters: "絞り込み",
    clearAll: "すべてクリア",
    showPrefix: "表示",
    racksNoun: "件のラック",
    noMatchesBtn: "該当なし",
    sortLabel: "並び替え",
    sortFeatured: "おすすめ順",
    sortName: "名前順",
    sortPriceAsc: "価格が安い順",
    sortPriceDesc: "価格が高い順",
    sortHeightAsc: "高さが低い順",
    sortHeightDesc: "高さが高い順",
    sortCapacityDesc: "耐荷重が高い順",
    cardView: "カード表示",
    tableView: "テーブル表示",
    heightRange: "ラック高さ",
    priceRange: "参考価格帯",
    availability: "販売状況",
    modelCol: "モデル",
    anyLabel: "すべて",
    catTrue3x3: '真 3×3"',
    catMetric75: "75mm規格",
    catGerman80: "独 80mm",
    catSwedish70: "瑞 70mm",
    catRectSmall: '2×3" / 2×2"',
    catFourPost: "4柱ラック",
    catSixPost: "6柱ラック",
    catHalfRack: "ハーフラック",
    catFoldingWall: "壁掛け折畳",
  },
  zh: {
    filters: "筛选",
    clearAll: "清空全部",
    showPrefix: "查看",
    racksNoun: "款深蹲架",
    noMatchesBtn: "无匹配项",
    sortLabel: "排序",
    sortFeatured: "默认排序",
    sortName: "名称 A–Z",
    sortPriceAsc: "价格从低到高",
    sortPriceDesc: "价格从高到低",
    sortHeightAsc: "高度从矮到高",
    sortHeightDesc: "高度从高到矮",
    sortCapacityDesc: "承重从高到低",
    cardView: "卡片视图",
    tableView: "表格视图",
    heightRange: "架体高度",
    priceRange: "起步参考价",
    availability: "在售状态",
    modelCol: "型号",
    anyLabel: "不限",
    catTrue3x3: '真 3×3"',
    catMetric75: "公制 75mm",
    catGerman80: "德系 80mm",
    catSwedish70: "瑞典 70mm",
    catRectSmall: '2×3" / 2×2"',
    catFourPost: "四柱架",
    catSixPost: "六柱架",
    catHalfRack: "半架",
    catFoldingWall: "墙面折叠",
  },
};

const MAX_COMPARE = 4;
const HISTOGRAM_BINS = 12;

const CURRENCY_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 1.09,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.65,
  JPY: 0.0066,
  SEK: 0.095,
};

function approxUsd(cents: number, currency: string): number {
  const rate = CURRENCY_TO_USD[currency] ?? 1;
  return Math.round((cents / 100) * rate);
}

function matchesHoleBucket(holeMm: number, bucket: HoleBucket): boolean {
  switch (bucket) {
    case "all":
      return true;
    case "1_inch":
      return holeMm >= 24.5;
    case "5_8_inch":
      return holeMm >= 15.5 && holeMm <= 16.5;
    case "11_16_inch":
      return holeMm >= 17.2 && holeMm <= 18.2;
    case "21mm":
      return holeMm >= 20.5 && holeMm <= 21.8;
    case "17mm":
      return holeMm >= 16.6 && holeMm <= 17.1;
  }
}

function matchesCategoryTab(item: EnrichedRack, tab: CategoryTabId): boolean {
  switch (tab) {
    case "all":
      return true;
    case "true_3x3":
      return item.tubeBucket === "true_3x3";
    case "metric_75":
      return item.tubeBucket === "metric_75";
    case "german_80":
      return item.tubeBucket === "german_80";
    case "swedish_70":
      return item.tubeBucket === "swedish_70";
    case "rect_small":
      return item.tubeBucket === "rect_2x3" || item.tubeBucket === "small_2x2";
    case "four_post":
      return item.model.structure_type === "four_post";
    case "six_post":
      return item.model.structure_type === "six_post";
    case "half_rack":
      return item.model.structure_type === "half_rack";
    case "folding_wall":
      return item.model.structure_type === "folding_wall" || item.model.structure_type === "wall_mount";
  }
}

function parseEcoParam(raw: string | null): CategoryTabId | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (val === "true-3x3" || val === "true_3x3" || val === "76.2" || val === "76.2mm") return "true_3x3";
  if (val === "metric-75" || val === "metric_75" || val === "75" || val === "75mm") return "metric_75";
  if (val === "german-80" || val === "german_80" || val === "80" || val === "80mm") return "german_80";
  if (val === "swedish-70" || val === "swedish_70" || val === "70" || val === "70mm") return "swedish_70";
  if (val === "2x3-2x2" || val === "rect_2x3" || val === "small_2x2") return "rect_small";
  if (val === "four_post" || val === "4-post") return "four_post";
  if (val === "six_post" || val === "6-post") return "six_post";
  if (val === "half_rack" || val === "half-rack") return "half_rack";
  if (val === "folding_wall" || val === "folding-wall" || val === "wall_mount") return "folding_wall";
  return null;
}

function buildHistogram(values: readonly number[], min: number, max: number, bins = HISTOGRAM_BINS): readonly number[] {
  const counts = Array.from({ length: bins }, () => 0);
  const span = Math.max(1, max - min);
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
  const span = Math.max(1, domainMax - domainMin);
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

export function RackCatalogFilter({ locale, initialBrandSlug }: RackCatalogFilterProps) {
  const units = useUnits();
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const ui = FILTER_UI[locale];

  const brands = getAllBrands();
  const models = getAllModels();
  const allSeries = getAllSeries();
  const allVariants = getAllVariants();

  const enrichedModels = useMemo<readonly EnrichedRack[]>(() => {
    const brandMap = new Map(brands.map((b) => [b.slug, b]));
    const seriesMap = new Map(allSeries.map((s) => [s.id, s]));
    const variantsMap = new Map<string, RackVariant[]>();

    for (const v of allVariants) {
      const list = variantsMap.get(v.model_slug);
      if (list !== undefined) list.push(v);
      else variantsMap.set(v.model_slug, [v]);
    }

    return models.flatMap((model) => {
      const brand = brandMap.get(model.brand_slug);
      const series = seriesMap.get(model.series_id);
      if (brand === undefined || series === undefined) return [];
      const variants = variantsMap.get(model.slug) ?? [];
      const heights = variants.map((v) => v.height_mm);
      const pricesUsd = variants
        .filter((v): v is RackVariant & { readonly msrp_cents: number } => v.msrp_cents !== null)
        .map((v) => approxUsd(v.msrp_cents, v.currency));

      return [
        {
          model,
          brand,
          series,
          variants,
          tubeBucket: classifyTubeEcosystem(series.tube_front_mm, series.tube_side_mm),
          minHeightMm: heights.length > 0 ? Math.min(...heights) : null,
          maxHeightMm: heights.length > 0 ? Math.max(...heights) : null,
          minPriceUsd: pricesUsd.length > 0 ? Math.min(...pricesUsd) : null,
          priceRange: formatMsrpRange(variants, locale),
          hasPhoto: hasRealProductImage(model),
        },
      ];
    });
  }, [allSeries, allVariants, brands, locale, models]);

  // Numeric domains for histograms
  const heightDomain = useMemo(() => {
    const vals = enrichedModels.flatMap((m) => m.variants.map((v) => Math.round(v.height_mm)));
    if (vals.length === 0) return { min: 1800, max: 2600, values: [] as number[] };
    const min = Math.floor(Math.min(...vals) / 50) * 50;
    const max = Math.ceil(Math.max(...vals) / 50) * 50;
    const repVals = enrichedModels.map((m) => m.maxHeightMm).filter((v): v is number => v !== null);
    return { min, max, values: repVals };
  }, [enrichedModels]);

  const priceDomain = useMemo(() => {
    const vals = enrichedModels.map((m) => m.minPriceUsd).filter((v): v is number => v !== null);
    if (vals.length === 0) return { min: 200, max: 5000, values: [] as number[] };
    const min = Math.floor(Math.min(...vals) / 100) * 100;
    const max = Math.ceil(Math.max(...vals) / 100) * 100;
    return { min, max, values: vals };
  }, [enrichedModels]);

  const heightHistogram = useMemo(
    () => buildHistogram(heightDomain.values, heightDomain.min, heightDomain.max),
    [heightDomain],
  );
  const priceHistogram = useMemo(
    () => buildHistogram(priceDomain.values, priceDomain.min, priceDomain.max),
    [priceDomain],
  );

  // Filter state
  const [query, setQuery] = useState("");
  const [categoryTab, setCategoryTab] = useState<CategoryTabId>("all");
  const [holeBucket, setHoleBucket] = useState<HoleBucket>("all");
  const [spacingBucket, setSpacingBucket] = useState<SpacingBucket>("all");
  const [structureFilter, setStructureFilter] = useState<StructureType | "all">("all");
  const [regionFilter, setRegionFilter] = useState<Region | "all">("all");
  const [brandFilter, setBrandFilter] = useState<string>(initialBrandSlug ?? "all");
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>("all");
  const [heightRange, setHeightRange] = useState<[number, number]>([heightDomain.min, heightDomain.max]);
  const [priceRange, setPriceRange] = useState<[number, number]>([priceDomain.min, priceDomain.max]);

  const [viewMode, setViewMode] = useState<ViewMode>("card");
  const [sortKey, setSortKey] = useState<SortKey>("featured");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);

  // Honor URL query params from SearchPill & Homepage carousels (?q, ?eco, ?upright, ?brand, ?view)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q");
    const ecoParam = parseEcoParam(params.get("eco") ?? params.get("upright") ?? params.get("category"));
    const brandParam = params.get("brand");
    const viewParam = params.get("view");

    if (qParam !== null && qParam.trim().length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Static-export URL query hydration on mount
      setQuery(qParam.trim());
    }
    if (ecoParam !== null) {
      setCategoryTab(ecoParam);
    }
    if (brandParam !== null && brands.some((b) => b.slug === brandParam)) {
      setBrandFilter(brandParam);
    }
    if (viewParam === "table" || viewParam === "card") {
      setViewMode(viewParam);
    }
  }, [brands]);

  const isHeightFiltered = heightRange[0] > heightDomain.min || heightRange[1] < heightDomain.max;
  const isPriceFiltered = priceRange[0] > priceDomain.min || priceRange[1] < priceDomain.max;

  interface FilterSnapshot {
    readonly q: string;
    readonly cat: CategoryTabId;
    readonly hole: HoleBucket;
    readonly spacing: SpacingBucket;
    readonly structure: StructureType | "all";
    readonly region: Region | "all";
    readonly brand: string;
    readonly availability: AvailabilityFilter;
    readonly hRange: [number, number];
    readonly pRange: [number, number];
  }

  const currentSnapshot: FilterSnapshot = useMemo(
    () => ({
      q: query,
      cat: categoryTab,
      hole: holeBucket,
      spacing: spacingBucket,
      structure: structureFilter,
      region: regionFilter,
      brand: brandFilter,
      availability: availabilityFilter,
      hRange: heightRange,
      pRange: priceRange,
    }),
    [
      availabilityFilter,
      brandFilter,
      categoryTab,
      heightRange,
      holeBucket,
      priceRange,
      query,
      regionFilter,
      spacingBucket,
      structureFilter,
    ],
  );

  const matchesSnapshot = (item: EnrichedRack, snap: FilterSnapshot): boolean => {
    const q = snap.q.trim().toLowerCase();
    if (q.length > 0) {
      const hay =
        `${item.brand.name} ${item.series.name} ${item.model.name} ${item.series.tube_width_nominal} ${String(item.series.tube_front_mm)}mm`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (!matchesCategoryTab(item, snap.cat)) return false;
    if (snap.brand !== "all" && item.brand.slug !== snap.brand) return false;
    if (!matchesHoleBucket(item.series.hole_diameter_mm, snap.hole)) return false;
    if (snap.spacing === "50_8mm" && Math.abs(item.series.hole_spacing_main_mm - 50.8) > 0.3) return false;
    if (snap.spacing === "50mm" && Math.abs(item.series.hole_spacing_main_mm - 50) > 0.3) return false;
    if (snap.spacing === "westside" && item.series.hole_spacing_bench_mm === null) return false;
    if (snap.structure !== "all" && item.model.structure_type !== snap.structure) return false;
    if (snap.region !== "all" && !item.brand.regions.includes(snap.region)) return false;
    if (snap.availability !== "all" && item.model.availability !== snap.availability) return false;

    if (snap.hRange[0] > heightDomain.min || snap.hRange[1] < heightDomain.max) {
      if (item.variants.length === 0) return false;
      const ok = item.variants.some((v) => v.height_mm >= snap.hRange[0] && v.height_mm <= snap.hRange[1]);
      if (!ok) return false;
    }

    if (snap.pRange[0] > priceDomain.min || snap.pRange[1] < priceDomain.max) {
      if (item.minPriceUsd === null) return false;
      if (item.minPriceUsd < snap.pRange[0] || item.minPriceUsd > snap.pRange[1]) return false;
    }

    return true;
  };

  const filtered = useMemo(() => {
    const list = enrichedModels.filter((item) => matchesSnapshot(item, currentSnapshot));
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case "featured": {
          const photoDiff = (b.hasPhoto ? 1 : 0) - (a.hasPhoto ? 1 : 0);
          if (photoDiff !== 0) return photoDiff;
          return a.model.name.localeCompare(b.model.name);
        }
        case "name_asc":
          return a.model.name.localeCompare(b.model.name);
        case "price_asc":
          return (a.minPriceUsd ?? 999_999) - (b.minPriceUsd ?? 999_999);
        case "price_desc":
          return (b.minPriceUsd ?? -1) - (a.minPriceUsd ?? -1);
        case "height_asc":
          return (a.minHeightMm ?? 99_999) - (b.minHeightMm ?? 99_999);
        case "height_desc":
          return (b.maxHeightMm ?? -1) - (a.maxHeightMm ?? -1);
        case "capacity_desc":
          return (b.model.weight_capacity_kg ?? -1) - (a.model.weight_capacity_kg ?? -1);
        case "tube_desc":
          return b.series.tube_front_mm - a.series.tube_front_mm || a.model.name.localeCompare(b.model.name);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- matchesSnapshot closes over stable domains
  }, [currentSnapshot, enrichedModels, sortKey]);

  const countWith = (override: Partial<FilterSnapshot>): number => {
    const next: FilterSnapshot = { ...currentSnapshot, ...override };
    let total = 0;
    for (const item of enrichedModels) {
      if (matchesSnapshot(item, next)) total += 1;
    }
    return total;
  };

  const dialogFilterCount =
    (holeBucket !== "all" ? 1 : 0) +
    (spacingBucket !== "all" ? 1 : 0) +
    (structureFilter !== "all" ? 1 : 0) +
    (regionFilter !== "all" ? 1 : 0) +
    (brandFilter !== "all" && brandFilter !== initialBrandSlug ? 1 : 0) +
    (availabilityFilter !== "all" ? 1 : 0) +
    (isHeightFiltered ? 1 : 0) +
    (isPriceFiltered ? 1 : 0);

  const resetDialogFilters = () => {
    setHoleBucket("all");
    setSpacingBucket("all");
    setStructureFilter("all");
    setRegionFilter("all");
    setBrandFilter(initialBrandSlug ?? "all");
    setAvailabilityFilter("all");
    setHeightRange([heightDomain.min, heightDomain.max]);
    setPriceRange([priceDomain.min, priceDomain.max]);
  };

  const resetAll = () => {
    setQuery("");
    setCategoryTab("all");
    resetDialogFilters();
  };

  const activeChips = (() => {
    const chips: { readonly key: string; readonly label: string; readonly clear: () => void }[] = [];
    if (query.trim().length > 0) {
      chips.push({ key: "q", label: `"${query.trim()}"`, clear: () => setQuery("") });
    }
    if (holeBucket !== "all") {
      const holeLabels: Record<Exclude<HoleBucket, "all">, string> = {
        "1_inch": '1" (25.4/26mm)',
        "5_8_inch": '5/8" (16mm)',
        "11_16_inch": '11/16" (17.5mm)',
        "21mm": "21 mm",
        "17mm": "17 mm",
      };
      chips.push({ key: "hole", label: holeLabels[holeBucket], clear: () => setHoleBucket("all") });
    }
    if (spacingBucket !== "all") {
      const spLabel =
        spacingBucket === "50_8mm" ? '2" (50.8mm)' : spacingBucket === "50mm" ? "50.0 mm" : copy.filters.westsideBench;
      chips.push({ key: "spacing", label: spLabel, clear: () => setSpacingBucket("all") });
    }
    if (structureFilter !== "all") {
      chips.push({
        key: "struct",
        label: copy.structureTypes[structureFilter],
        clear: () => setStructureFilter("all"),
      });
    }
    if (regionFilter !== "all") {
      chips.push({
        key: "region",
        label: `${copy.filters.region}: ${regionFilter}`,
        clear: () => setRegionFilter("all"),
      });
    }
    if (brandFilter !== "all" && brandFilter !== initialBrandSlug) {
      const bName = brands.find((b) => b.slug === brandFilter)?.name ?? brandFilter;
      chips.push({ key: "brand", label: bName, clear: () => setBrandFilter(initialBrandSlug ?? "all") });
    }
    if (availabilityFilter !== "all") {
      chips.push({
        key: "avail",
        label: availabilityFilter === "current" ? copy.common.current : copy.common.discontinued,
        clear: () => setAvailabilityFilter("all"),
      });
    }
    if (isHeightFiltered) {
      chips.push({
        key: "height",
        label: `${units.formatHeight(heightRange[0], { compact: true })}–${units.formatHeight(heightRange[1], { compact: true })}`,
        clear: () => setHeightRange([heightDomain.min, heightDomain.max]),
      });
    }
    if (isPriceFiltered) {
      chips.push({
        key: "price",
        label: `$${String(priceRange[0])}–$${String(priceRange[1])}`,
        clear: () => setPriceRange([priceDomain.min, priceDomain.max]),
      });
    }
    return chips;
  })();

  const toggleCompare = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((item) => item !== slug);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, slug];
    });
  };

  const selectedItems = useMemo(
    () => selectedSlugs.flatMap((slug) => enrichedModels.filter((item) => item.model.slug === slug)),
    [enrichedModels, selectedSlugs],
  );

  const categoryTabs: readonly {
    readonly id: CategoryTabId;
    readonly label: string;
    readonly icon: LucideIcon;
  }[] = [
    { id: "all", label: copy.common.all, icon: LayoutGridIcon },
    { id: "true_3x3", label: ui.catTrue3x3, icon: SquareIcon },
    { id: "metric_75", label: ui.catMetric75, icon: BoxIcon },
    { id: "german_80", label: ui.catGerman80, icon: ShieldIcon },
    { id: "swedish_70", label: ui.catSwedish70, icon: Columns2Icon },
    { id: "rect_small", label: ui.catRectSmall, icon: RectangleVerticalIcon },
    { id: "four_post", label: ui.catFourPost, icon: Grid2x2Icon },
    { id: "six_post", label: ui.catSixPost, icon: Grid3x3Icon },
    { id: "half_rack", label: ui.catHalfRack, icon: PanelLeftIcon },
    { id: "folding_wall", label: ui.catFoldingWall, icon: FoldHorizontalIcon },
  ];

  const holeOptions: readonly { readonly value: HoleBucket; readonly label: string }[] = [
    { value: "all", label: ui.anyLabel },
    { value: "1_inch", label: '1" (25.4 / 26 mm)' },
    { value: "5_8_inch", label: '5/8" (15.9 / 16 mm)' },
    { value: "11_16_inch", label: '11/16" (17.5 mm)' },
    { value: "21mm", label: "21 mm (ATX)" },
    { value: "17mm", label: "17 mm" },
  ];

  const spacingOptions: readonly { readonly value: SpacingBucket; readonly label: string }[] = [
    { value: "all", label: ui.anyLabel },
    { value: "50_8mm", label: '2" (50.8 mm)' },
    { value: "50mm", label: "50.0 mm" },
    { value: "westside", label: copy.filters.westsideBench },
  ];

  const toggleTableSort = (ascKey: SortKey, descKey: SortKey) => {
    setSortKey((prev) => (prev === descKey ? ascKey : descKey));
  };

  return (
    <div className="space-y-5">
      {/* Sticky Minimal Horizontal Icon Category Bar + Right-Pinned Filters Pill (grinderwiki home-desktop.png) */}
      <div className="sticky top-[72px] z-30 -mx-5 border-b border-border bg-background/95 px-5 backdrop-blur-md sm:-mx-6 sm:px-6 md:top-20">
        <div className="flex items-center gap-3">
          <nav
            aria-label={copy.filters.tubeEcosystem}
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-5 overflow-x-auto sm:gap-7"
          >
            {categoryTabs.map((tab) => {
              const Icon = tab.icon;
              const active = categoryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoryTab(tab.id)}
                  className={cn(
                    "group relative flex shrink-0 flex-col items-center gap-1.5 py-3 text-xs leading-4 whitespace-nowrap transition-colors",
                    active
                      ? "font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{tab.label}</span>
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
            {/* Height Histogram + Dual Range Slider */}
            <section className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-foreground">{ui.heightRange}</h3>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {units.formatHeight(heightRange[0], { compact: true })} –{" "}
                  {units.formatHeight(heightRange[1], { compact: true })}
                </span>
              </div>
              <div className="rounded-xl border border-border bg-card p-3.5">
                <MiniHistogram
                  bins={heightHistogram}
                  domainMin={heightDomain.min}
                  domainMax={heightDomain.max}
                  rangeMin={heightRange[0]}
                  rangeMax={heightRange[1]}
                />
                <div className="mt-2">
                  <Slider
                    variant="default"
                    min={heightDomain.min}
                    max={heightDomain.max}
                    step={25}
                    value={heightRange}
                    onValueChange={(vals) => {
                      if (vals.length === 2) {
                        setHeightRange([vals[0]!, vals[1]!]);
                      }
                    }}
                    aria-label={ui.heightRange}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    { label: ui.anyLabel, range: [heightDomain.min, heightDomain.max] as [number, number] },
                    {
                      label: copy.filters.heightLow,
                      range: [heightDomain.min, Math.min(2085, heightDomain.max)] as [number, number],
                    },
                    {
                      label: copy.filters.heightMid,
                      range: [Math.max(2085, heightDomain.min), Math.min(2370, heightDomain.max)] as [number, number],
                    },
                    {
                      label: copy.filters.heightTall,
                      range: [Math.max(2370, heightDomain.min), heightDomain.max] as [number, number],
                    },
                  ].map((preset) => {
                    const active = heightRange[0] === preset.range[0] && heightRange[1] === preset.range[1];
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setHeightRange(preset.range)}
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

            {/* MSRP Histogram + Dual Range Slider */}
            <section className="space-y-3 border-t border-border pt-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-foreground">{ui.priceRange}</h3>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  ${String(priceRange[0])} – ${String(priceRange[1])}
                </span>
              </div>
              <div className="rounded-xl border border-border bg-card p-3.5">
                <MiniHistogram
                  bins={priceHistogram}
                  domainMin={priceDomain.min}
                  domainMax={priceDomain.max}
                  rangeMin={priceRange[0]}
                  rangeMax={priceRange[1]}
                />
                <div className="mt-2">
                  <Slider
                    variant="default"
                    min={priceDomain.min}
                    max={priceDomain.max}
                    step={50}
                    value={priceRange}
                    onValueChange={(vals) => {
                      if (vals.length === 2) {
                        setPriceRange([vals[0]!, vals[1]!]);
                      }
                    }}
                    aria-label={ui.priceRange}
                  />
                </div>
              </div>
            </section>

            {/* Hole Diameter Chips */}
            <section className="space-y-2.5 border-t border-border pt-5">
              <h3 className="text-[15px] font-semibold text-foreground">{copy.filters.holeDiameter}</h3>
              <div className="flex flex-wrap gap-2">
                {holeOptions.map((opt) => {
                  const active = holeBucket === opt.value;
                  const count = countWith({ hole: opt.value });
                  const disabled = !active && count === 0;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setHoleBucket(opt.value)}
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

            {/* Hole Spacing Chips */}
            <section className="space-y-2.5 border-t border-border pt-5">
              <h3 className="text-[15px] font-semibold text-foreground">{copy.filters.holeSpacing}</h3>
              <div className="flex flex-wrap gap-2">
                {spacingOptions.map((opt) => {
                  const active = spacingBucket === opt.value;
                  const count = countWith({ spacing: opt.value });
                  const disabled = !active && count === 0;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSpacingBucket(opt.value)}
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

            {/* Structure Type Chips */}
            <section className="space-y-2.5 border-t border-border pt-5">
              <h3 className="text-[15px] font-semibold text-foreground">{copy.filters.structureType}</h3>
              <div className="flex flex-wrap gap-2">
                {(["all", ...STRUCTURE_TYPES] as const).map((st) => {
                  const active = structureFilter === st;
                  const count = countWith({ structure: st });
                  const disabled = !active && count === 0;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={disabled}
                      onClick={() => setStructureFilter(st)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        active
                          ? "border-foreground bg-foreground text-background"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      <span>{st === "all" ? ui.anyLabel : copy.structureTypes[st]}</span>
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

            {/* Region & Availability */}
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
                <h3 className="text-[15px] font-semibold text-foreground">{ui.availability}</h3>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { value: "all", label: ui.anyLabel },
                      { value: "current", label: copy.common.current },
                      { value: "discontinued", label: copy.common.discontinued },
                    ] as const
                  ).map((opt) => {
                    const active = availabilityFilter === opt.value;
                    const count = countWith({ availability: opt.value });
                    const disabled = !active && count === 0;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => setAvailabilityFilter(opt.value)}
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
              </div>
            </section>
          </div>

          {/* Sticky Footer */}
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
              {filtered.length === 0 ? ui.noMatchesBtn : `${ui.showPrefix} ${String(filtered.length)} ${ui.racksNoun}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Result Bar: Count + Inline Search + Active Chips + Sort Dropdown + Card/Table Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="text-sm font-semibold text-foreground tabular-nums">
            {String(filtered.length)} {ui.racksNoun}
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
              placeholder={copy.common.searchPlaceholderRacks}
              aria-label={copy.common.searchPlaceholderRacks}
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
              <SelectItem value="height_asc">{ui.sortHeightAsc}</SelectItem>
              <SelectItem value="height_desc">{ui.sortHeightDesc}</SelectItem>
              <SelectItem value="capacity_desc">{ui.sortCapacityDesc}</SelectItem>
            </SelectContent>
          </Select>

          {/* Card / Table Dual View Toggle */}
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
        /* 5-Column Airbnb / grinderwiki ProductCard Grid */
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((item, idx) => {
            const isSelected = selectedSlugs.includes(item.model.slug);
            const compareDisabled = !isSelected && selectedSlugs.length >= MAX_COMPARE;
            const tubeSpec = `${String(item.series.tube_front_mm)} mm · ${units.formatHole(item.series.hole_diameter_mm)}`;
            const heightFallback =
              item.minHeightMm !== null && item.maxHeightMm !== null
                ? item.minHeightMm === item.maxHeightMm
                  ? units.formatHeight(item.minHeightMm, { compact: true })
                  : `${units.formatHeight(item.minHeightMm, { compact: true })} / ${units.formatHeight(item.maxHeightMm, { compact: true })}`
                : undefined;
            const badge =
              Math.abs(item.series.tube_front_mm - 76.2) <= 0.4
                ? 'True 3×3"'
                : Math.abs(item.series.tube_front_mm - 75) <= 0.6
                  ? "75 mm"
                  : `${String(item.series.tube_front_mm)} mm`;

            return (
              <ProductCard
                key={item.model.slug}
                href={translator.path(`/racks/${item.model.slug}/`)}
                title={item.model.name}
                ariaLabel={formatBrandProductName(item.brand.name, item.model.name)}
                headlineSpec={tubeSpec}
                subtitle={`${item.brand.name} · ${copy.structureTypes[item.model.structure_type]}`}
                emphasis={item.priceRange ?? heightFallback}
                image={resolveProductImage(item.model)}
                fallbackKind="rack"
                fallbackStructureType={item.model.structure_type}
                badge={badge}
                onCompareToggle={() => toggleCompare(item.model.slug)}
                compareSelected={isSelected}
                compareDisabled={compareDisabled}
                compareLabel={`${copy.filters.addToCompare} ${item.model.name}`}
                priority={idx < 10}
              />
            );
          })}
        </div>
      ) : (
        /* Clean White wiki-tpl Table View (72px rows, 48x48px thumbnails, sortable numeric columns) */
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                <th className="py-3 pr-3 pl-4 font-medium">{ui.modelCol}</th>
                <th className="px-3 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => setSortKey("tube_desc")}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>{copy.spec.tubeCrossSection}</span>
                    <span className="grid size-6 place-items-center rounded-full hover:bg-secondary">
                      {sortKey === "tube_desc" ? (
                        <ArrowDownIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      ) : (
                        <ArrowUpDownIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </th>
                <th className="px-3 py-3 font-medium">{copy.spec.holeDiameter}</th>
                <th className="px-3 py-3 font-medium">{copy.spec.holeSpacingMain}</th>
                <th className="px-3 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleTableSort("height_asc", "height_desc")}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>{copy.variants.heightRow}</span>
                    <span className="grid size-6 place-items-center rounded-full hover:bg-secondary">
                      {sortKey === "height_asc" ? (
                        <ArrowUpIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      ) : sortKey === "height_desc" ? (
                        <ArrowDownIcon className="size-3.5 text-foreground" aria-hidden="true" />
                      ) : (
                        <ArrowUpDownIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </th>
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
                <th className="px-3 py-3 font-medium">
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
                <th className="w-14 py-3 pr-4 pl-2 text-right font-medium" aria-label={copy.common.compare} />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((item) => {
                const isSelected = selectedSlugs.includes(item.model.slug);
                const compareDisabled = !isSelected && selectedSlugs.length >= MAX_COMPARE;
                const heightText =
                  item.minHeightMm !== null && item.maxHeightMm !== null
                    ? item.minHeightMm === item.maxHeightMm
                      ? units.formatHeight(item.minHeightMm, { compact: true })
                      : `${units.formatHeight(item.minHeightMm, { compact: true })}–${units.formatHeight(item.maxHeightMm, { compact: true })}`
                    : "—";

                return (
                  <tr key={item.model.slug} className="h-[72px] transition-colors hover:bg-secondary/40">
                    <td className="py-2 pr-3 pl-4">
                      <div className="flex items-center gap-3">
                        <ProductTile
                          image={resolveProductImage(item.model)}
                          useThumb
                          fit="contain"
                          alt=""
                          fallbackKind="rack"
                          fallbackStructureType={item.model.structure_type}
                          className="size-12 shrink-0 rounded-lg ring-1 ring-border/70"
                        />
                        <div className="min-w-0">
                          <Link
                            href={translator.path(`/racks/${item.model.slug}/`)}
                            className="block truncate font-medium text-foreground hover:underline"
                          >
                            {item.model.name}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.brand.name} · {copy.structureTypes[item.model.structure_type]}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 font-mono text-xs text-foreground tabular-nums">
                      {String(item.series.tube_front_mm)}×{String(item.series.tube_side_mm)} mm
                    </td>
                    <td className="px-3 font-mono text-xs text-foreground tabular-nums">
                      {units.formatHole(item.series.hole_diameter_mm)}
                    </td>
                    <td className="px-3 font-mono text-xs text-foreground tabular-nums">
                      {units.formatHoleSpacing(item.series.hole_spacing_main_mm, item.series.hole_spacing_bench_mm)}
                    </td>
                    <td className="px-3 text-xs text-foreground tabular-nums">{heightText}</td>
                    <td className="px-3 text-xs text-foreground tabular-nums">
                      {item.model.weight_capacity_kg !== null ? units.formatWeight(item.model.weight_capacity_kg) : "—"}
                    </td>
                    <td className="px-3 text-xs font-semibold text-foreground tabular-nums">
                      {item.priceRange ?? "—"}
                    </td>
                    <td className="py-2 pr-4 pl-2 text-right">
                      <button
                        type="button"
                        aria-label={`${copy.filters.addToCompare} ${item.model.name}`}
                        aria-pressed={isSelected}
                        disabled={compareDisabled}
                        onClick={() => toggleCompare(item.model.slug)}
                        className={cn(
                          "inline-grid size-8 place-items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                          isSelected
                            ? "border-foreground bg-foreground text-background"
                            : "border-input bg-card text-foreground hover:border-foreground",
                        )}
                      >
                        {isSelected ? (
                          <CheckIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
                        ) : (
                          <PlusIcon className="size-4" strokeWidth={2.25} aria-hidden="true" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Sticky Bottom Compare Floating Bar */}
      {selectedItems.length > 0 ? (
        <div className="sticky bottom-4 z-30 mx-auto max-w-4xl">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/98 p-3.5 shadow-float backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground tabular-nums">
                {copy.filters.compareBarTitle} ({String(selectedItems.length)}/{String(MAX_COMPARE)})
              </span>
              {selectedItems.map((item) => (
                <span
                  key={item.model.slug}
                  className="inline-flex max-w-[200px] items-center gap-1.5 rounded-full border border-border bg-secondary py-0.5 pr-1.5 pl-2.5 text-xs font-medium text-foreground"
                >
                  <span className="truncate">{item.model.name}</span>
                  <button
                    type="button"
                    aria-label={`${copy.compare.remove} ${item.model.name}`}
                    onClick={() => toggleCompare(item.model.slug)}
                    className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedSlugs([])}>
                {copy.filters.clearCompare}
              </Button>
              <Button asChild size="sm" variant="brand" className="rounded-full px-4">
                <Link href={`${translator.path("/compare/")}?items=${encodeURIComponent(selectedSlugs.join(","))}`}>
                  {copy.filters.compareNow} ({String(selectedItems.length)})
                </Link>
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
