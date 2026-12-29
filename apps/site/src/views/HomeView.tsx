import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import {
  formatBrandProductName,
  getDefaultUnitSystem,
  type Attachment,
  type Brand,
  type CountryCode,
  type Locale,
  type RackModel,
  type RackSeries,
  type RackVariant,
  type UnitSystem,
} from "@powerrack/catalog";

import {
  BrandAvatar,
  classifyTubeEcosystem,
  CountryCard,
  getCatalogCopy,
  hasRealProductImage,
  ProductCard,
  ProductCarousel,
  ProductDirectory,
  ProductTile,
  resolveBrandMarks,
  resolveProductImage,
  type ImageStripItem,
  type ProductDirectoryItem,
  type ProductDirectoryTab,
} from "@/components/catalog";
import { HomeQuickWorkbench } from "@/features/home/HomeQuickWorkbench";
import {
  getAllAttachments,
  getAllBrands,
  getAllModels,
  getAllSeries,
  getAllVariants,
  getCountriesSummary,
  getCuratedVsEntries,
} from "@/lib/data";
import { formatHeightDimension, formatHoleSize, formatMsrp, formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildPageMetadata, buildWebsiteJsonLd } from "@/lib/seo";

export interface HomeViewProps {
  readonly locale: Locale;
}

interface HomeCopy {
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly carouselTrue3x3: string;
  readonly carouselMetric75: string;
  readonly carouselAttachments: string;
  readonly browseByCountry: string;
  readonly popularVs: string;
  readonly directoryTitle: string;
  readonly showMore: string;
  readonly prevPrefix: string;
  readonly nextPrefix: string;
  readonly compareLabel: string;
  readonly racksUnit: string;
  readonly pinPrefix: string;
  readonly badgeTrue3x3: string;
  readonly tabs: {
    readonly true3x3: string;
    readonly metric75: string;
    readonly eu7080: string;
    readonly rectSmall: string;
    readonly jcupsSafeties: string;
    readonly otherAttachments: string;
  };
  readonly countryNames: Partial<Record<CountryCode, string>>;
}

const HOME_COPY: Record<Locale, HomeCopy> = {
  en: {
    seoTitle: "Power Rack Compatibility & 2D Garage Space Reference",
    seoDescription:
      'Compare true millimeter upright tolerances (76.2 mm vs 75 mm, 1" vs 5/8"), simulate 2D garage clearance, and browse 90 power racks & 163 attachments.',
    carouselTrue3x3: 'True 3×3" Imperial Racks',
    carouselMetric75: "Metric 75×75mm Racks",
    carouselAttachments: "Popular Cross-Brand Attachments",
    browseByCountry: "Browse by country",
    popularVs: "Popular tolerance showdowns",
    directoryTitle: "All power racks & attachments",
    showMore: "Show more",
    prevPrefix: "Previous",
    nextPrefix: "Next",
    compareLabel: "Compare",
    racksUnit: "racks",
    pinPrefix: "Pin",
    badgeTrue3x3: 'True 3×3"',
    tabs: {
      true3x3: 'True 3×3" Racks',
      metric75: "Metric 75mm Racks",
      eu7080: "EU 70/80mm Racks",
      rectSmall: '2×3" & 2×2" Racks',
      jcupsSafeties: "J-Cups & Safeties",
      otherAttachments: "Rack Attachments",
    },
    countryNames: {
      US: "United States",
      DE: "Germany",
      SE: "Sweden",
      CA: "Canada",
      AU: "Australia",
      GB: "United Kingdom",
      JP: "Japan",
      CN: "China",
      IT: "Italy",
      NL: "Netherlands",
      FR: "France",
    },
  },
  de: {
    seoTitle: "Power-Rack Kompatibilität & 2D-Raumplaner",
    seoDescription:
      'Echte Millimeter-Pfostenmaße (76,2 mm vs 75 mm, 1" vs 5/8"), 2D-Garagenplaner und 90 Power Racks mit 163 Zubehörteilen.',
    carouselTrue3x3: 'Echte 3×3" Zoll-Racks',
    carouselMetric75: "Metrische 75×75mm Racks",
    carouselAttachments: "Beliebtes Zubehör",
    browseByCountry: "Nach Land entdecken",
    popularVs: "Beliebte Toleranz-Duelle",
    directoryTitle: "Alle Power Racks & Zubehör",
    showMore: "Mehr anzeigen",
    prevPrefix: "Zurück",
    nextPrefix: "Weiter",
    compareLabel: "Vergleichen",
    racksUnit: "Racks",
    pinPrefix: "Bolzen",
    badgeTrue3x3: 'Echt 3×3"',
    tabs: {
      true3x3: 'Echte 3×3" Racks',
      metric75: "Metrisch 75mm Racks",
      eu7080: "EU 70/80mm Racks",
      rectSmall: '2×3" & 2×2" Racks',
      jcupsSafeties: "J-Cups & Ablagen",
      otherAttachments: "Rack-Zubehör",
    },
    countryNames: {
      US: "USA",
      DE: "Deutschland",
      SE: "Schweden",
      CA: "Kanada",
      AU: "Australien",
      GB: "Vereinigtes Königreich",
      JP: "Japan",
      CN: "China",
      IT: "Italien",
      NL: "Niederlande",
      FR: "Frankreich",
    },
  },
  fr: {
    seoTitle: "Compatibilité Power Rack & Simulateur 2D Garage",
    seoDescription:
      'Tolérances réelles en millimètres (76,2 mm vs 75 mm, 1" vs 5/8"), simulateur 2D garage, 90 racks et 163 accessoires.',
    carouselTrue3x3: 'Racks 3×3" Impériaux',
    carouselMetric75: "Racks Métriques 75×75mm",
    carouselAttachments: "Accessoires populaires",
    browseByCountry: "Par pays",
    popularVs: "Duels de tolérance",
    directoryTitle: "Tous les racks et accessoires",
    showMore: "Afficher plus",
    prevPrefix: "Précédent",
    nextPrefix: "Suivant",
    compareLabel: "Comparer",
    racksUnit: "racks",
    pinPrefix: "Axe",
    badgeTrue3x3: 'Vrai 3×3"',
    tabs: {
      true3x3: 'Racks 3×3"',
      metric75: "Racks 75mm",
      eu7080: "Racks EU 70/80mm",
      rectSmall: 'Racks 2×3" & 2×2"',
      jcupsSafeties: "J-Cups & Sécurités",
      otherAttachments: "Accessoires Rack",
    },
    countryNames: {
      US: "États-Unis",
      DE: "Allemagne",
      SE: "Suède",
      CA: "Canada",
      AU: "Australie",
      GB: "Royaume-Uni",
      JP: "Japon",
      CN: "Chine",
      IT: "Italie",
      NL: "Pays-Bas",
      FR: "France",
    },
  },
  es: {
    seoTitle: "Compatibilidad de Power Racks y Simulador 2D",
    seoDescription:
      'Tolerancias exactas en milímetros (76,2 mm vs 75 mm, 1" vs 5/8"), simulador 2D de garaje, 90 racks y 163 accesorios.',
    carouselTrue3x3: 'Racks 3×3" Imperiales',
    carouselMetric75: "Racks Métricos 75×75mm",
    carouselAttachments: "Accesorios populares",
    browseByCountry: "Explorar por país",
    popularVs: "Duelos de tolerancia",
    directoryTitle: "Todos los racks y accesorios",
    showMore: "Mostrar más",
    prevPrefix: "Anterior",
    nextPrefix: "Siguiente",
    compareLabel: "Comparar",
    racksUnit: "racks",
    pinPrefix: "Pin",
    badgeTrue3x3: '3×3" Real',
    tabs: {
      true3x3: 'Racks 3×3"',
      metric75: "Racks 75mm",
      eu7080: "Racks EU 70/80mm",
      rectSmall: 'Racks 2×3" y 2×2"',
      jcupsSafeties: "J-Cups y Seguros",
      otherAttachments: "Accesorios Rack",
    },
    countryNames: {
      US: "Estados Unidos",
      DE: "Alemania",
      SE: "Suecia",
      CA: "Canadá",
      AU: "Australia",
      GB: "Reino Unido",
      JP: "Japón",
      CN: "China",
      IT: "Italia",
      NL: "Países Bajos",
      FR: "Francia",
    },
  },
  ja: {
    seoTitle: "パワーラック互換性 & 2D ガレージ空間診断",
    seoDescription:
      "76.2mm インチ規格と 75mm メトリック規格の実測公差比較、2D ガレージ空間シミュレーション、全 90 ラック・163 アタッチメント。",
    carouselTrue3x3: '真 3×3" インチ規格ラック',
    carouselMetric75: "メトリック 75×75mm ラック",
    carouselAttachments: "人気のアタッチメント",
    browseByCountry: "国別に見る",
    popularVs: "人気の公差対決",
    directoryTitle: "全パワーラック・アタッチメント一覧",
    showMore: "もっと見る",
    prevPrefix: "前へ",
    nextPrefix: "次へ",
    compareLabel: "比較",
    racksUnit: "ラック",
    pinPrefix: "ピン",
    badgeTrue3x3: '真 3×3"',
    tabs: {
      true3x3: '真 3×3" ラック',
      metric75: "75mm ラック",
      eu7080: "欧州 70/80mm",
      rectSmall: '2×3" & 2×2" ラック',
      jcupsSafeties: "Jカップ・セーフティ",
      otherAttachments: "各種アタッチメント",
    },
    countryNames: {
      US: "アメリカ",
      DE: "ドイツ",
      SE: "スウェーデン",
      CA: "カナダ",
      AU: "オーストラリア",
      GB: "イギリス",
      JP: "日本",
      CN: "中国",
      IT: "イタリア",
      NL: "オランダ",
      FR: "フランス",
    },
  },
  zh: {
    seoTitle: "深蹲架跨品牌兼容与 2D 车库空间参考",
    seoDescription:
      "对比真美制 76.2mm 与公制 75mm 立柱公差、实时 2D 车库装片与净高模拟，浏览 90 款深蹲架与 163 款配件。",
    carouselTrue3x3: '真美制 3×3" 深蹲架',
    carouselMetric75: "公制 75×75mm 深蹲架",
    carouselAttachments: "热门跨品牌配件",
    browseByCountry: "按品牌产地浏览",
    popularVs: "热门架型公差对决",
    directoryTitle: "全部深蹲架与配件索引",
    showMore: "展开更多",
    prevPrefix: "上一页",
    nextPrefix: "下一页",
    compareLabel: "对比",
    racksUnit: "款架子",
    pinPrefix: "插销",
    badgeTrue3x3: '真美制 3×3"',
    tabs: {
      true3x3: '真美制 3×3" 架',
      metric75: "公制 75mm 架",
      eu7080: "欧系 70/80mm 架",
      rectSmall: '2×3" & 2×2" 架',
      jcupsSafeties: "挂钩与保护杠",
      otherAttachments: "扩展配件",
    },
    countryNames: {
      US: "美国",
      DE: "德国",
      SE: "瑞典",
      CA: "加拿大",
      AU: "澳大利亚",
      GB: "英国",
      JP: "日本",
      CN: "中国",
      IT: "意大利",
      NL: "荷兰",
      FR: "法国",
    },
  },
};

export function buildHomeMetadata(locale: Locale): Metadata {
  const copy = HOME_COPY[locale];
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/",
    title: `${translator.t("site.name")} — ${copy.seoTitle}`,
    description: copy.seoDescription,
    absoluteTitle: true,
  });
}

function roundRobinByBrand<T extends { readonly brand_slug: string }>(items: readonly T[], limit: number): T[] {
  const byBrand = new Map<string, T[]>();
  for (const item of items) {
    const bucket = byBrand.get(item.brand_slug);
    if (bucket !== undefined) {
      bucket.push(item);
    } else {
      byBrand.set(item.brand_slug, [item]);
    }
  }
  const queues = [...byBrand.values()];
  const result: T[] = [];
  let idx = 0;
  while (result.length < limit) {
    let added = false;
    for (const q of queues) {
      const next = q[idx];
      if (next !== undefined) {
        result.push(next);
        added = true;
        if (result.length >= limit) break;
      }
    }
    if (!added) break;
    idx += 1;
  }
  return result;
}

function sortPhotosFirst<T extends { readonly image_public_path?: string | null | undefined }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    const aHas = hasRealProductImage(a) ? 1 : 0;
    const bHas = hasRealProductImage(b) ? 1 : 0;
    return bHas - aHas;
  });
}

function formatRackHeights(variants: readonly RackVariant[], unitSystem: UnitSystem): string | undefined {
  if (variants.length === 0) return undefined;
  const uniqueHeights = [...new Set(variants.map((v) => v.height_mm))].sort((a, b) => a - b);
  if (uniqueHeights.length === 1) {
    return formatHeightDimension(uniqueHeights[0]!, unitSystem, { compact: true });
  }
  return `${formatHeightDimension(uniqueHeights[0]!, unitSystem, { compact: true })} / ${formatHeightDimension(uniqueHeights[uniqueHeights.length - 1]!, unitSystem, { compact: true })}`;
}

function selectCountryShowcase(
  countryBrands: readonly Brand[],
  modelsByBrand: ReadonlyMap<string, readonly RackModel[]>,
): ImageStripItem[] {
  const chosen: RackModel[] = [];
  const usedSlugs = new Set<string>();

  // Pass 1: 1 photo-bearing model per brand
  for (const brand of countryBrands) {
    if (chosen.length >= 3) break;
    const models = sortPhotosFirst(modelsByBrand.get(brand.slug) ?? []);
    const candidate = models.find((m) => !usedSlugs.has(m.slug));
    if (candidate !== undefined) {
      chosen.push(candidate);
      usedSlugs.add(candidate.slug);
    }
  }

  // Pass 2: fill remaining slots up to 3 from any brand in this country (photos first)
  if (chosen.length < 3) {
    const pool = sortPhotosFirst(
      countryBrands.flatMap((brand) => (modelsByBrand.get(brand.slug) ?? []).filter((m) => !usedSlugs.has(m.slug))),
    );
    for (const model of pool) {
      if (chosen.length >= 3) break;
      chosen.push(model);
      usedSlugs.add(model.slug);
    }
  }

  return chosen.map((model) => ({
    key: model.slug,
    image: resolveProductImage(model),
    fallbackKind: "rack" as const,
    fallbackStructureType: model.structure_type,
  }));
}

export function HomeView({ locale }: HomeViewProps) {
  const translator = getTranslator(locale);
  const copy = HOME_COPY[locale];
  const catalogCopy = getCatalogCopy(locale);
  const unitSystem = getDefaultUnitSystem(locale);

  const brands = getAllBrands();
  const seriesList = getAllSeries();
  const models = getAllModels();
  const attachments = getAllAttachments();
  const variants = getAllVariants();
  const curatedVs = getCuratedVsEntries();
  const countries = getCountriesSummary();

  const brandMap = new Map<string, Brand>(brands.map((b) => [b.slug, b]));
  const seriesMap = new Map<string, RackSeries>(seriesList.map((s) => [s.id, s]));
  const modelMap = new Map<string, RackModel>(models.map((m) => [m.slug, m]));

  const variantsByModel = new Map<string, RackVariant[]>();
  for (const v of variants) {
    const list = variantsByModel.get(v.model_slug);
    if (list !== undefined) list.push(v);
    else variantsByModel.set(v.model_slug, [v]);
  }

  const modelsByBrand = new Map<string, RackModel[]>();
  for (const m of models) {
    const list = modelsByBrand.get(m.brand_slug);
    if (list !== undefined) list.push(m);
    else modelsByBrand.set(m.brand_slug, [m]);
  }

  // Classify racks for carousels & SEO directory
  const racksTrue3x3: RackModel[] = [];
  const racksMetric75: RackModel[] = [];
  const racksEu7080: RackModel[] = [];
  const racksRectSmall: RackModel[] = [];

  for (const model of models) {
    const series = seriesMap.get(model.series_id);
    const bucket = series ? classifyTubeEcosystem(series.tube_front_mm, series.tube_side_mm) : "small_2x2";
    if (bucket === "true_3x3") racksTrue3x3.push(model);
    else if (bucket === "metric_75") racksMetric75.push(model);
    else if (bucket === "german_80" || bucket === "swedish_70") racksEu7080.push(model);
    else racksRectSmall.push(model);
  }

  // Prioritize real photos first & diversify across brands in carousels
  const carouselTrue3x3Items = roundRobinByBrand(sortPhotosFirst(racksTrue3x3), 15);
  const carouselMetric75Items = roundRobinByBrand(sortPhotosFirst(racksMetric75), 15);
  const carouselAttachmentItems = roundRobinByBrand(sortPhotosFirst(attachments), 15);

  const renderRackCard = (model: RackModel, priority: boolean) => {
    const brand = brandMap.get(model.brand_slug);
    const series = seriesMap.get(model.series_id);
    const modelVariants = variantsByModel.get(model.slug) ?? [];
    const price = formatMsrpRange(modelVariants, locale);
    const heightFallback = formatRackHeights(modelVariants, unitSystem);
    const tubeSpec = series
      ? `${String(series.tube_front_mm)} mm · ${formatHoleSize(series.hole_diameter_mm, unitSystem)}`
      : undefined;
    const badge = series
      ? Math.abs(series.tube_front_mm - 76.2) <= 0.4
        ? copy.badgeTrue3x3
        : Math.abs(series.tube_front_mm - 75) <= 0.6
          ? "75 mm"
          : `${String(series.tube_front_mm)} mm`
      : undefined;

    return (
      <ProductCard
        href={translator.path(`/racks/${model.slug}/`)}
        title={model.name}
        ariaLabel={formatBrandProductName(brand?.name ?? model.brand_slug, model.name)}
        headlineSpec={tubeSpec}
        subtitle={`${brand?.name ?? model.brand_slug} · ${catalogCopy.structureTypes[model.structure_type]}`}
        emphasis={price ?? heightFallback}
        image={resolveProductImage(model)}
        fallbackKind="rack"
        fallbackStructureType={model.structure_type}
        badge={badge}
        compareHref={`${translator.path("/compare/")}?items=${encodeURIComponent(model.slug)}`}
        compareLabel={`${copy.compareLabel} ${model.name}`}
        priority={priority}
      />
    );
  };

  const renderAttachmentCard = (att: Attachment) => {
    const brand = brandMap.get(att.brand_slug);
    const price = formatMsrp(att.msrp_cents, att.currency, locale);
    const pinSpec =
      att.pin_diameter_mm !== null ? `${copy.pinPrefix} ${formatHoleSize(att.pin_diameter_mm, unitSystem)}` : undefined;
    const tubeFallback =
      att.target_tube_front_mm !== null && att.target_tube_side_mm !== null
        ? `${String(att.target_tube_front_mm)}×${String(att.target_tube_side_mm)} mm`
        : undefined;

    return (
      <ProductCard
        href={translator.path(`/attachments/${att.slug}/`)}
        title={att.name}
        ariaLabel={formatBrandProductName(brand?.name ?? att.brand_slug, att.name)}
        headlineSpec={pinSpec}
        subtitle={`${brand?.name ?? att.brand_slug} · ${catalogCopy.attachmentCategories[att.category]}`}
        emphasis={price ?? tubeFallback}
        image={resolveProductImage(att)}
        fallbackKind="attachment"
        fallbackAttachmentCategory={att.category}
        badge={att.target_tube_front_mm !== null ? `${String(att.target_tube_front_mm)} mm` : undefined}
      />
    );
  };

  // Build bottom 6-column SEO ProductDirectory tabs (covers ALL 90 racks & 150 attachments)
  const toRackDirectoryItem = (model: RackModel): ProductDirectoryItem => {
    const brand = brandMap.get(model.brand_slug);
    const series = seriesMap.get(model.series_id);
    const spec = series
      ? `${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm · ${formatHoleSize(series.hole_diameter_mm, unitSystem)}`
      : catalogCopy.structureTypes[model.structure_type];
    return {
      key: `rack:${model.slug}`,
      href: translator.path(`/racks/${model.slug}/`),
      name: formatBrandProductName(brand?.name ?? model.brand_slug, model.name),
      spec,
    };
  };

  const toAttachmentDirectoryItem = (att: Attachment): ProductDirectoryItem => {
    const brand = brandMap.get(att.brand_slug);
    const pinText =
      att.pin_diameter_mm !== null
        ? formatHoleSize(att.pin_diameter_mm, unitSystem)
        : catalogCopy.mountTypes[att.mount_type];
    return {
      key: `att:${att.slug}`,
      href: translator.path(`/attachments/${att.slug}/`),
      name: formatBrandProductName(brand?.name ?? att.brand_slug, att.name),
      spec: `${pinText} · ${catalogCopy.attachmentCategories[att.category]}`,
    };
  };

  const safetyCategories = new Set(["j_cup", "spotter_arms", "safety_straps"]);
  const jcupsAndSafeties = attachments
    .filter((a) => safetyCategories.has(a.category))
    .sort((a, b) => a.name.localeCompare(b.name));
  const otherAttachments = attachments
    .filter((a) => !safetyCategories.has(a.category))
    .sort((a, b) => a.name.localeCompare(b.name));

  const sortByName = (list: readonly RackModel[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));

  const directoryTabs: readonly ProductDirectoryTab[] = [
    { id: "true-3x3", label: copy.tabs.true3x3, items: sortByName(racksTrue3x3).map(toRackDirectoryItem) },
    { id: "metric-75", label: copy.tabs.metric75, items: sortByName(racksMetric75).map(toRackDirectoryItem) },
    { id: "eu-70-80", label: copy.tabs.eu7080, items: sortByName(racksEu7080).map(toRackDirectoryItem) },
    { id: "rect-small", label: copy.tabs.rectSmall, items: sortByName(racksRectSmall).map(toRackDirectoryItem) },
    { id: "jcups-safeties", label: copy.tabs.jcupsSafeties, items: jcupsAndSafeties.map(toAttachmentDirectoryItem) },
    {
      id: "other-attachments",
      label: copy.tabs.otherAttachments,
      items: otherAttachments.map(toAttachmentDirectoryItem),
    },
  ];

  const websiteJsonLd = buildWebsiteJsonLd(locale);

  return (
    <div className="flex flex-col gap-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />

      {/* Block 1: Hero Live Interactive 2D Garage Fit & Upright Checker (GolfSimWiki style) */}
      <HomeQuickWorkbench locale={locale} />

      {/* Block 2: Carousel 1 — True 3x3" Imperial Racks */}
      <ProductCarousel
        title={copy.carouselTrue3x3}
        seeAllHref={`${translator.path("/racks/")}?eco=true-3x3`}
        prevLabel={`${copy.prevPrefix} ${copy.carouselTrue3x3}`}
        nextLabel={`${copy.nextPrefix} ${copy.carouselTrue3x3}`}
        slides={carouselTrue3x3Items.map((model, idx) => ({
          key: model.slug,
          node: renderRackCard(model, idx < 5),
        }))}
      />

      {/* Block 3: Carousel 2 — Metric 75x75mm Racks */}
      <ProductCarousel
        title={copy.carouselMetric75}
        seeAllHref={`${translator.path("/racks/")}?eco=metric-75`}
        prevLabel={`${copy.prevPrefix} ${copy.carouselMetric75}`}
        nextLabel={`${copy.nextPrefix} ${copy.carouselMetric75}`}
        slides={carouselMetric75Items.map((model) => ({
          key: model.slug,
          node: renderRackCard(model, false),
        }))}
      />

      {/* Block 4: Carousel 3 — Popular Cross-Brand Attachments */}
      <ProductCarousel
        title={copy.carouselAttachments}
        seeAllHref={translator.path("/attachments/")}
        prevLabel={`${copy.prevPrefix} ${copy.carouselAttachments}`}
        nextLabel={`${copy.nextPrefix} ${copy.carouselAttachments}`}
        slides={carouselAttachmentItems.map((att) => ({
          key: att.slug,
          node: renderAttachmentCard(att),
        }))}
      />

      {/* Block 5: Browse by Country (ImageStrip cards) + 12-Brand Pill Strip */}
      <section aria-labelledby="home-countries-heading" className="w-full">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2
            id="home-countries-heading"
            className="font-heading text-xl font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
          >
            <Link href={translator.path("/countries/")} className="group inline-flex items-center gap-1 rounded-md">
              <span>{copy.browseByCountry}</span>
              <ChevronRightIcon
                className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </Link>
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {countries.map((country) => {
            const countryName = copy.countryNames[country.code] ?? country.code;
            const brandListText = country.brands.map((b) => b.name).join(", ");
            const showcase = selectCountryShowcase(country.brands, modelsByBrand);
            return (
              <CountryCard
                key={country.code}
                href={translator.path(`/countries/${country.code.toLowerCase()}/`)}
                name={countryName}
                summaryLine={`${String(country.modelCount)} ${copy.racksUnit} · ${brandListText}`}
                showcase={showcase}
              />
            );
          })}
        </div>

        {/* Clean 12-Brand Pill Strip with BrandAvatar (size-8) */}
        <div className="mt-6 flex flex-wrap gap-2.5">
          {brands.map((brand) => {
            const { iconMark } = resolveBrandMarks(brand);
            return (
              <Link
                key={brand.slug}
                href={translator.path(`/brands/${brand.slug}/`)}
                className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card py-1.5 pr-4 pl-1.5 text-sm font-medium text-foreground transition-colors hover:border-foreground/50 hover:bg-secondary/45"
              >
                <BrandAvatar name={brand.name} icon={iconMark} size="sm" />
                <span className="whitespace-nowrap">{brand.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Block 6: Popular Tolerance Showdowns (3-column grid with side-by-side mini thumbnails) */}
      {curatedVs.length > 0 ? (
        <section aria-labelledby="home-vs-heading" className="w-full">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2
              id="home-vs-heading"
              className="font-heading text-xl font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
            >
              <Link href={translator.path("/compare/")} className="group inline-flex items-center gap-1 rounded-md">
                <span>{copy.popularVs}</span>
                <ChevronRightIcon
                  className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              </Link>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {curatedVs.slice(0, 6).map((vs) => {
              const leftModel = modelMap.get(vs.left_slug);
              const rightModel = modelMap.get(vs.right_slug);
              return (
                <Link
                  key={vs.pair_slug}
                  href={translator.path(`/vs/${vs.pair_slug}/`)}
                  className="group flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/50"
                >
                  <div className="relative flex shrink-0 items-center gap-1">
                    <ProductTile
                      image={resolveProductImage(leftModel)}
                      useThumb
                      fit="contain"
                      alt=""
                      fallbackKind="rack"
                      fallbackStructureType={leftModel?.structure_type}
                      className="size-14 rounded-lg ring-1 ring-border/70"
                      imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.05]"
                    />
                    <span className="z-10 -mx-2.5 grid size-5 place-items-center rounded-full border border-border bg-card text-[10px] font-bold text-muted-foreground uppercase shadow-xs">
                      vs
                    </span>
                    <ProductTile
                      image={resolveProductImage(rightModel)}
                      useThumb
                      fit="contain"
                      alt=""
                      fallbackKind="rack"
                      fallbackStructureType={rightModel?.structure_type}
                      className="size-14 rounded-lg ring-1 ring-border/70"
                      imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.05]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[15px] leading-5 font-semibold text-foreground group-hover:underline group-hover:underline-offset-2">
                      {vs.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-4 text-muted-foreground">{vs.highlight_reason}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Block 7: Bottom 6-Column SEO Directory (all 90 racks & 150 attachments in DOM) */}
      <ProductDirectory
        title={copy.directoryTitle}
        showMoreLabel={copy.showMore}
        tabs={directoryTabs}
        className="border-t border-border pt-8"
      />
    </div>
  );
}
