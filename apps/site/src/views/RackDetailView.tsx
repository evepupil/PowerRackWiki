import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CompassIcon,
  GitCompareArrowsIcon,
  LayersIcon,
  WrenchIcon,
} from "lucide-react";
import {
  buildLocalizedRackFactSentence,
  formatBrandProductName,
  getDefaultUnitSystem,
  type Brand,
  type CompatibilityLevel,
  type CuratedVsEntry,
  type GuideEntry,
  type Locale,
  type RackModel,
  type RackSeries,
} from "@powerrack/catalog";
import { discoverCompatibleAttachments } from "@powerrack/rack-core";

import {
  BrandAvatar,
  getCatalogCopy,
  getCompatBadgeVariant,
  PhotoLightbox,
  ProductTile,
  RackSpecTable,
  resolveBrandMarks,
  resolveProductImage,
  VariantMatrix,
} from "@/components/catalog";
import { AlternativesCard } from "@/components/catalog/AlternativesCard";
import { RegionBuyCard } from "@/components/catalog/RegionBuyCard";
import { DetailActionBar } from "@/components/catalog/SpecTable";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import {
  getAllAttachments,
  getAllBrands,
  getCuratedVsEntries,
  getGenerationDiffsByBrand,
  getGuides,
  getModelBySlug,
  getModelPercentiles,
  getModelsByBrand,
  getOverridesForSeries,
  getSeriesById,
  getSourcesForEntity,
  getVariantsByModel,
} from "@/lib/data";
import { buildRackEngineeringInsights, selectDiverseCompatibleAttachmentItems } from "@/lib/detail-insights";
import { extractMsrpRangeData, formatHoleSize, formatHoleSpacing, formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd, buildRackProductJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface RackDetailViewProps {
  readonly locale: Locale;
  readonly model: RackModel;
  readonly brand: Brand;
  readonly series: RackSeries;
}

const DETAIL_UI_COPY: Record<
  Locale,
  {
    readonly viewPhoto: string;
    readonly closePhoto: string;
    readonly madeBy: string;
    readonly racksHere: string;
    readonly uprightsWord: string;
    readonly holesWord: string;
    readonly spacingWord: string;
    readonly vsSectionTitle: (name: string) => string;
    readonly guideSectionTitle: string;
    readonly viewComparison: string;
    readonly readGuide: string;
  }
> = {
  en: {
    viewPhoto: "View photo",
    closePhoto: "Close",
    madeBy: "Made by",
    racksHere: "racks here",
    uprightsWord: "uprights",
    holesWord: "holes",
    spacingWord: "spacing",
    vsSectionTitle: (name) => `Head-to-Head Comparisons with ${name}`,
    guideSectionTitle: "Related Engineering Guides",
    viewComparison: "View matchup",
    readGuide: "Read guide",
  },
  de: {
    viewPhoto: "Foto ansehen",
    closePhoto: "Schließen",
    madeBy: "Hergestellt von",
    racksHere: "Racks hier",
    uprightsWord: "Pfosten",
    holesWord: "Löcher",
    spacingWord: "Abstand",
    vsSectionTitle: (name) => `Direktvergleiche zu ${name}`,
    guideSectionTitle: "Passende Technik-Ratgeber",
    viewComparison: "Vergleich öffnen",
    readGuide: "Ratgeber lesen",
  },
  fr: {
    viewPhoto: "Voir la photo",
    closePhoto: "Fermer",
    madeBy: "Fabriqué par",
    racksHere: "racks ici",
    uprightsWord: "montants",
    holesWord: "trous",
    spacingWord: "entraxe",
    vsSectionTitle: (name) => `Comparatifs face à ${name}`,
    guideSectionTitle: "Guides techniques associés",
    viewComparison: "Voir le duel",
    readGuide: "Lire le guide",
  },
  es: {
    viewPhoto: "Ver foto",
    closePhoto: "Cerrar",
    madeBy: "Fabricado por",
    racksHere: "racks aquí",
    uprightsWord: "postes",
    holesWord: "orificios",
    spacingWord: "paso",
    vsSectionTitle: (name) => `Comparativas directas con ${name}`,
    guideSectionTitle: "Guías técnicas relacionadas",
    viewComparison: "Ver duelo",
    readGuide: "Leer guía",
  },
  ja: {
    viewPhoto: "写真を見る",
    closePhoto: "閉じる",
    madeBy: "メーカー",
    racksHere: "モデル収録",
    uprightsWord: "支柱",
    holesWord: "穴径",
    spacingWord: "ピッチ",
    vsSectionTitle: (name) => `${name} の人気比較`,
    guideSectionTitle: "関連エンジニアリングガイド",
    viewComparison: "比較を見る",
    readGuide: "ガイドを読む",
  },
  zh: {
    viewPhoto: "查看大图",
    closePhoto: "关闭",
    madeBy: "品牌制造商",
    racksHere: "款架子已收录",
    uprightsWord: "立柱",
    holesWord: "孔径",
    spacingWord: "孔距",
    vsSectionTitle: (name) => `${name} 热门对比`,
    guideSectionTitle: "相关工程选型指南",
    viewComparison: "查看对比",
    readGuide: "阅读指南",
  },
};

function hashPairSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function selectRelatedRackVs(model: RackModel, series: RackSeries): readonly CuratedVsEntry[] {
  const all = getCuratedVsEntries().filter((e) => e.entity_type === "rack_model");
  const exact = all.filter((e) => e.left_slug === model.slug || e.right_slug === model.slug);
  if (exact.length >= 2) {
    return exact.slice(0, 4);
  }
  const seen = new Set(exact.map((e) => e.pair_slug));
  const candidates = all.filter((entry) => {
    if (seen.has(entry.pair_slug)) return false;
    const left = getModelBySlug(entry.left_slug);
    const right = getModelBySlug(entry.right_slug);
    const sameBrand = left?.brand_slug === model.brand_slug || right?.brand_slug === model.brand_slug;
    const leftSeries = left ? getSeriesById(left.series_id) : undefined;
    const rightSeries = right ? getSeriesById(right.series_id) : undefined;
    const sameTube =
      (leftSeries !== undefined && Math.abs(leftSeries.tube_front_mm - series.tube_front_mm) <= 0.5) ||
      (rightSeries !== undefined && Math.abs(rightSeries.tube_front_mm - series.tube_front_mm) <= 0.5);
    return sameBrand || sameTube;
  });
  const ordered = [...candidates].sort(
    (a, b) =>
      (hashPairSeed(`${model.slug}:${a.pair_slug}`) % 997) - (hashPairSeed(`${model.slug}:${b.pair_slug}`) % 997),
  );
  return [...exact, ...ordered].slice(0, exact.length > 0 ? 3 : 2);
}

function selectRelatedRackGuides(
  locale: Locale,
  model: RackModel,
  series: RackSeries,
  brand: Brand,
): readonly GuideEntry[] {
  const guides = getGuides(locale);
  const exact = guides.filter((g) => g.related_rack_slugs.includes(model.slug));
  if (exact.length >= 1) {
    return exact.slice(0, 3);
  }
  const wantsMetric75 = Math.abs(series.tube_front_mm - 75) <= 0.5 || Math.abs(series.tube_front_mm - 76.2) <= 0.5;
  const wantsEu = brand.regions.includes("EU") && !brand.regions.includes("NA");
  const wantsWallOrFlat =
    model.structure_type === "flat_foot" ||
    model.structure_type === "wall_mount" ||
    model.structure_type === "folding_wall";

  const matches = guides.filter(
    (guide) =>
      (wantsMetric75 && guide.slug.includes("75mm-metric")) ||
      (wantsEu && guide.slug.includes("european-metric")) ||
      (wantsWallOrFlat && guide.slug.includes("flat-foot-gusset")),
  );
  const ordered = [...matches].sort(
    (a, b) => (hashPairSeed(`${model.slug}:${a.slug}`) % 997) - (hashPairSeed(`${model.slug}:${b.slug}`) % 997),
  );
  return ordered.slice(0, 1);
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function CompatIcon({ level }: { readonly level: CompatibilityLevel }) {
  switch (level) {
    case "L1_exact_fit":
      return <CheckCircle2Icon className="size-3" aria-hidden="true" />;
    case "L2_minor_play":
      return <AlertTriangleIcon className="size-3" aria-hidden="true" />;
    case "L3_adapter_required":
      return <WrenchIcon className="size-3" aria-hidden="true" />;
    case "L4_incompatible":
      return null;
  }
}

export function RackDetailView({ locale, model, brand, series }: RackDetailViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const ui = DETAIL_UI_COPY[locale];
  const unitSystem = getDefaultUnitSystem(locale);

  const variants = getVariantsByModel(model.slug);
  const percentiles = getModelPercentiles(model.slug);
  const sources = [...getSourcesForEntity("rack_model", model.slug), ...getSourcesForEntity("rack_series", series.id)];
  const generationDiffs = getGenerationDiffsByBrand(brand.slug).filter(
    (diff) => diff.current_series_id === series.id || diff.previous_series_id === series.id,
  );
  const priceRange = formatMsrpRange(variants, locale);
  const primaryProductUrl = variants[0]?.product_url ?? model.source_url;
  const peerBrandModels = getModelsByBrand(brand.slug);
  const brandRackCount = peerBrandModels.length;

  const discoveredAll = discoverCompatibleAttachments({
    rackSeries: series,
    rackModel: model,
    attachments: getAllAttachments(),
    overrides: getOverridesForSeries(series.id),
  });
  const discovered = discoverCompatibleAttachments({
    rackSeries: series,
    rackModel: model,
    attachments: getAllAttachments(),
    overrides: getOverridesForSeries(series.id),
    filter: { compatibleOnly: true },
  });
  const brandBySlug = new Map(getAllBrands().map((b) => [b.slug, b]));
  const previewAttachments = selectDiverseCompatibleAttachmentItems(
    discovered.items,
    model.structure_type,
    model.slug,
    6,
  );
  const peerModelMetrics = peerBrandModels.map((p) => {
    const pVariants = getVariantsByModel(p.slug);
    const priced = pVariants.filter((v): v is typeof v & { readonly msrp_cents: number } => v.msrp_cents !== null);
    return {
      slug: p.slug,
      name: p.name,
      structure_type: p.structure_type,
      maxDepthMm: pVariants.length > 0 ? Math.max(...pVariants.map((v) => v.depth_mm)) : null,
      maxHeightMm: pVariants.length > 0 ? Math.max(...pVariants.map((v) => v.height_mm)) : null,
      minPriceCents: priced.length > 0 ? Math.min(...priced.map((v) => v.msrp_cents)) : null,
      currency: priced[0]?.currency ?? null,
    };
  });
  const fullDisplayName = formatBrandProductName(brand.name, model.name);
  const relatedVs = selectRelatedRackVs(model, series);
  const relatedGuides = selectRelatedRackGuides(locale, model, series, brand);
  const insights = buildRackEngineeringInsights({
    locale,
    brand,
    series,
    model,
    variants,
    percentiles,
    discoveredAttachments: discoveredAll.items,
    brandMap: brandBySlug,
    peerBrandModels,
    peerModelMetrics,
    generationDiffs,
    unitSystem,
  });

  const productImage = resolveProductImage(model);
  const { iconMark } = resolveBrandMarks(brand);
  const countryName = copy.countriesMap[brand.country_code] ?? brand.country_code;
  const brandDomain = extractDomain(brand.website_url);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.racks, routePath: "/racks/" },
    { name: brand.name, routePath: `/brands/${brand.slug}/` },
    { name: model.name, routePath: `/racks/${model.slug}/` },
  ];

  const compatHref = `${translator.path("/compatibility/")}?mode=discover&series=${encodeURIComponent(series.id)}&rack=${encodeURIComponent(model.slug)}`;
  const simHref = `${translator.path("/space-simulator/")}?rack=${encodeURIComponent(model.slug)}`;
  const compareHref = `${translator.path("/compare/")}?items=${encodeURIComponent(model.slug)}`;

  const holeFormatted = formatHoleSize(series.hole_diameter_mm, unitSystem);
  const spacingFormatted = formatHoleSpacing(series.hole_spacing_main_mm, series.hole_spacing_bench_mm, unitSystem);

  const keySpecLine = [
    `${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm ${ui.uprightsWord}`,
    `${holeFormatted} ${ui.holesWord}`,
    `${spacingFormatted} ${ui.spacingWord}`,
    series.hole_faces === 4 ? copy.common.fourSidedHoles : copy.common.twoSidedHoles,
  ].join(" · ");

  const factSentence = buildLocalizedRackFactSentence(
    locale,
    brand,
    series,
    model,
    variants,
    unitSystem,
    copy.structureTypes[model.structure_type],
  );

  const percentileRows =
    percentiles !== undefined
      ? [
          { key: "cap", label: copy.detail.pctCapacity, value: percentiles.weight_capacity_percentile },
          { key: "h", label: copy.detail.pctHeight, value: percentiles.max_height_percentile },
          { key: "d", label: copy.detail.pctDepth, value: percentiles.max_depth_percentile },
          { key: "p", label: copy.detail.pctPrice, value: percentiles.min_price_percentile },
        ].filter((row): row is { key: string; label: string; value: number } => row.value !== null)
      : [];

  return (
    <div className="space-y-6">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <JsonLd data={buildRackProductJsonLd(locale, { model, brand, series, variants })} />

      {/* Top Breadcrumbs + Title Row (grinderwiki product-desktop.png) */}
      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
              {model.name}
            </h1>
            {series.generation ? (
              <Badge variant="outline" className="text-xs font-medium">
                {series.generation}
              </Badge>
            ) : null}
            {model.availability === "discontinued" ? (
              <Badge variant="muted" className="text-xs">
                {copy.common.discontinued}
              </Badge>
            ) : null}
          </div>

          <DetailActionBar locale={locale} compareHref={compareHref} />
        </div>
      </div>

      {/* Full-Width Wide Centered Real-Photo Showcase Stage */}
      <div className="relative aspect-[16/9] max-h-[420px] w-full overflow-hidden rounded-2xl border border-border/70 md:aspect-[21/9]">
        <ProductTile
          image={productImage}
          fit="contain"
          priority
          alt={model.image_alt ?? fullDisplayName}
          fallbackKind="rack"
          fallbackStructureType={model.structure_type}
          className="size-full"
        />

        {productImage !== null ? (
          <PhotoLightbox
            image={productImage}
            alt={model.image_alt ?? fullDisplayName}
            title={fullDisplayName}
            caption={keySpecLine}
            triggerLabel={ui.viewPhoto}
            closeLabel={ui.closePhoto}
            className="absolute right-4 bottom-4 z-10"
          />
        ) : null}
      </div>

      {/* Below Photo Stage: 2-Column Layout (Main Spec Flow + Sticky 360px Summary Card) */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Column: Engineering Overview, Brand Row, Variants, Specs, Compatibility */}
        <div className="min-w-0 space-y-6">
          {/* One-line Engineering Subtitle + Key Spec Line */}
          <div className="space-y-1.5">
            <h2 className="font-heading text-xl leading-7 font-semibold text-foreground sm:text-[22px]">
              {copy.structureTypes[model.structure_type]} · {series.name}
            </h2>
            <p className="text-sm leading-5 text-muted-foreground tabular-nums">{keySpecLine}</p>
          </div>

          {/* Real Brand Avatar Row (40px BrandAvatar) */}
          <div className="flex items-center gap-3.5 border-y border-border py-5">
            <Link href={translator.path(`/brands/${brand.slug}/`)} className="shrink-0 rounded-full">
              <BrandAvatar name={brand.name} icon={iconMark} size="md" />
            </Link>
            <div className="min-w-0">
              <p className="text-[15px] leading-5 font-medium text-foreground">
                {ui.madeBy}{" "}
                <Link
                  href={translator.path(`/brands/${brand.slug}/`)}
                  className="font-semibold underline underline-offset-3 hover:opacity-75"
                >
                  {brand.name}
                </Link>
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm leading-5 text-muted-foreground tabular-nums">
                <Link
                  href={translator.path(`/countries/${brand.country_code.toLowerCase()}/`)}
                  className="hover:text-foreground hover:underline"
                >
                  {countryName}
                </Link>
                <span>·</span>
                <span>
                  {String(brandRackCount)} {ui.racksHere}
                </span>
                <span>·</span>
                <a
                  href={brand.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  {brandDomain}
                </a>
              </p>
            </div>
          </div>

          {/* Concise Fact Sentence + Verified Date */}
          <div className="space-y-2.5 border-b border-border pb-6">
            <p className="text-base leading-7 text-foreground/90">{factSentence}</p>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground tabular-nums">
              <span>
                {copy.common.verifiedOn}: {translator.formatDate(model.last_verified_at)}
              </span>
              <span>·</span>
              <span>{translator.t(`confidence.${model.confidence}`)}</span>
              {model.has_bottom_gusset ? (
                <>
                  <span>·</span>
                  <Badge variant="warn" className="text-xs">
                    {copy.common.bottomGussetNote} ({String(model.gusset_blocked_holes)})
                  </Badge>
                </>
              ) : null}
            </div>
          </div>

          {/* Differentiated Engineering Notes */}
          <section className="space-y-4 rounded-2xl border border-border bg-secondary/20 p-5 sm:p-6">
            <h2 className="font-heading text-base leading-6 font-semibold text-foreground sm:text-lg">
              {insights.sectionTitle}
            </h2>
            <div className="space-y-3.5">
              {insights.blocks.map((block) => (
                <div key={block.id} className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">{block.heading}</h3>
                  <p className="text-sm leading-6 text-foreground/85">{block.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 4-Layer Variant Matrix */}
          <VariantMatrix locale={locale} modelSlug={model.slug} variants={variants} />

          {/* Cross-Generation Diff Alert (e.g. PRx V1 -> V2, Strength Shop Legacy -> MRR) */}
          {generationDiffs.length > 0 ? (
            <Card className="overflow-hidden rounded-2xl border-status-warn-stroke/60 py-0 shadow-none">
              <CardHeader className="border-b border-border bg-status-warn-bg/50 px-4 py-3.5 sm:px-6">
                <CardTitle className="flex items-center gap-2 font-heading text-base leading-6 font-semibold text-status-warn-fg">
                  <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{copy.detail.generationDiffTitle}</span>
                </CardTitle>
                <CardDescription className="text-xs text-status-warn-fg/90">
                  {copy.detail.generationDiffSub}
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {generationDiffs.map((diff) => (
                  <div key={`${diff.previous_series_id}-${diff.current_series_id}`} className="p-0">
                    <div className="bg-secondary/30 px-4 py-2 text-xs font-semibold text-foreground sm:px-6">
                      {diff.previous_generation} → {diff.current_generation}
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-4 text-xs sm:pl-6">{copy.detail.genField}</TableHead>
                          <TableHead className="text-xs">{copy.detail.genPrevious}</TableHead>
                          <TableHead className="text-xs">{copy.detail.genCurrent}</TableHead>
                          <TableHead className="pr-4 text-xs sm:pr-6">{copy.detail.genImpact}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {diff.changes.map((chg) => {
                          const genFieldLabel: Record<string, string> = {
                            tube_size_mm: copy.spec.tubeCrossSection,
                            tube_front_mm: `${copy.spec.tubeCrossSection} (Front)`,
                            tube_side_mm: `${copy.spec.tubeCrossSection} (Side)`,
                            hole_diameter_mm: copy.spec.holeDiameter,
                            hole_spacing_main_mm: copy.spec.holeSpacingMain,
                            hole_spacing_bench_mm: copy.spec.holeSpacingBench,
                            hole_faces: copy.spec.holeFaces,
                            keyhole_slots: copy.spec.keyholeSlots,
                            has_keyhole_slots: copy.spec.keyholeSlots,
                            steel_gauge: copy.spec.steelGauge,
                            hardware_bolt_size: copy.spec.hardwareBolt,
                          };
                          return (
                            <TableRow key={chg.field}>
                              <TableCell className="pl-4 text-xs font-medium text-foreground sm:pl-6">
                                {genFieldLabel[chg.field] ?? chg.field}
                              </TableCell>
                              <TableCell className="font-mono text-xs tabular-nums">{chg.previous}</TableCell>
                              <TableCell className="font-mono text-xs font-semibold tabular-nums">
                                {chg.current}
                              </TableCell>
                              <TableCell className="pr-4 sm:pr-6">
                                <Badge
                                  variant={
                                    chg.compatibility_impact === "breaking"
                                      ? "l4"
                                      : chg.compatibility_impact === "minor"
                                        ? "l2"
                                        : "muted"
                                  }
                                >
                                  {chg.compatibility_impact === "breaking"
                                    ? copy.detail.impactBreaking
                                    : chg.compatibility_impact === "minor"
                                      ? copy.detail.impactMinor
                                      : copy.detail.impactNone}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Percentile Position (Neutral black/gray bars, zero red fill bars) */}
          {percentileRows.length > 0 && percentiles !== undefined ? (
            <Card className="rounded-2xl border-border py-5 shadow-none">
              <CardHeader className="px-4 pb-0 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
                    {copy.detail.percentilesTitle}
                  </CardTitle>
                  <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                    n = {String(percentiles.peer_count)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="mt-4 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-6">
                {percentileRows.map((row) => (
                  <div key={row.key} className="space-y-2 rounded-xl border border-border bg-secondary/20 p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">{row.label}</span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        P{String(Math.round(row.value))}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-foreground"
                        style={{ width: `${String(Math.max(4, Math.min(100, row.value)))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Clean 2-Column Grouped Spec Table */}
          <RackSpecTable locale={locale} model={model} series={series} sources={sources} />

          {/* Compatible Attachments Preview with 48x48px Real Thumbnails */}
          <Card className="rounded-2xl border-border py-5 shadow-none">
            <CardHeader className="px-4 pb-0 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
                  {copy.detail.compatPreviewTitle}
                </CardTitle>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="l1" className="tabular-nums">
                    L1: {String(discovered.counts.L1_exact_fit)}
                  </Badge>
                  <Badge variant="l2" className="tabular-nums">
                    L2: {String(discovered.counts.L2_minor_play)}
                  </Badge>
                  <Badge variant="l3" className="tabular-nums">
                    L3: {String(discovered.counts.L3_adapter_required)}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="mt-4 space-y-3 px-4 sm:px-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {previewAttachments.map((entry) => {
                  const attBrand = brandBySlug.get(entry.attachment.brand_slug);
                  return (
                    <Link
                      key={entry.attachment.slug}
                      href={translator.path(`/attachments/${entry.attachment.slug}/`)}
                      className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-foreground/60"
                    >
                      <ProductTile
                        image={resolveProductImage(entry.attachment)}
                        useThumb
                        fit="contain"
                        alt=""
                        fallbackKind="attachment"
                        fallbackAttachmentCategory={entry.attachment.category}
                        className="size-12 shrink-0 rounded-lg ring-1 ring-border/70"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs text-muted-foreground">
                          {attBrand?.name ?? entry.attachment.brand_slug} ·{" "}
                          {copy.attachmentCategories[entry.attachment.category]}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-sm leading-5 font-semibold text-foreground group-hover:underline">
                          {formatBrandProductName(attBrand?.name ?? entry.attachment.brand_slug, entry.attachment.name)}
                        </p>
                        {entry.evaluation.recommendedShimMm !== null ? (
                          <p className="mt-0.5 font-mono text-[11px] text-status-warn-fg tabular-nums">
                            +{String(entry.evaluation.recommendedShimMm)} mm UHMW / side
                          </p>
                        ) : null}
                      </div>
                      <Badge variant={getCompatBadgeVariant(entry.evaluation.level)} className="shrink-0">
                        <CompatIcon level={entry.evaluation.level} />
                        <span>{entry.evaluation.level.slice(0, 2)}</span>
                      </Badge>
                    </Link>
                  );
                })}
              </div>

              <Button
                asChild
                variant="outline"
                className="h-auto min-h-10 w-full justify-between gap-2 rounded-xl py-2.5 text-left whitespace-normal"
              >
                <Link href={compatHref}>
                  <span className="min-w-0 flex-1 leading-5">
                    {copy.detail.openFullMatrix} ({String(discovered.counts.compatibleCount)})
                  </span>
                  <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Static Internal Links: Popular VS Comparisons */}
          {relatedVs.length > 0 ? (
            <Card className="rounded-2xl border-border py-5 shadow-none">
              <CardHeader className="px-4 pb-0 sm:px-6">
                <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
                  {ui.vsSectionTitle(model.name)}
                </CardTitle>
              </CardHeader>
              <CardContent className="mt-3.5 grid grid-cols-1 gap-2.5 px-4 sm:grid-cols-2 sm:px-6">
                {relatedVs.map((pair) => {
                  const leftModel = getModelBySlug(pair.left_slug);
                  const rightModel = getModelBySlug(pair.right_slug);
                  const leftBrand = leftModel ? brandBySlug.get(leftModel.brand_slug) : undefined;
                  const rightBrand = rightModel ? brandBySlug.get(rightModel.brand_slug) : undefined;
                  const pairTitle =
                    locale === "en"
                      ? pair.title
                      : `${leftModel ? formatBrandProductName(leftBrand?.name ?? leftModel.brand_slug, leftModel.name) : pair.left_slug} vs ${rightModel ? formatBrandProductName(rightBrand?.name ?? rightModel.brand_slug, rightModel.name) : pair.right_slug}`;
                  return (
                    <Link
                      key={pair.pair_slug}
                      href={translator.path(`/vs/${pair.pair_slug}/`)}
                      className="group flex flex-col justify-between gap-1.5 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/60"
                    >
                      <span className="text-sm leading-5 font-semibold text-foreground group-hover:underline">
                        {pairTitle}
                      </span>
                      {locale === "en" ? (
                        <span className="line-clamp-2 text-xs leading-4 text-muted-foreground">
                          {pair.highlight_reason}
                        </span>
                      ) : null}
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-foreground">
                        <span>{ui.viewComparison}</span>
                        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                      </span>
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          {/* Static Internal Links: Related Engineering Guides */}
          {relatedGuides.length > 0 ? (
            <Card className="rounded-2xl border-border py-5 shadow-none">
              <CardHeader className="px-4 pb-0 sm:px-6">
                <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
                  {ui.guideSectionTitle}
                </CardTitle>
              </CardHeader>
              <CardContent className="mt-3.5 space-y-2.5 px-4 sm:px-6">
                {relatedGuides.map((guide) => (
                  <Link
                    key={guide.slug}
                    href={translator.path(`/guides/${guide.slug}/`)}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm leading-5 font-semibold text-foreground group-hover:underline">
                        {guide.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-4 text-muted-foreground">{guide.summary}</p>
                    </div>
                    <ArrowRightIcon
                      className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>

        {/* Right Sticky 360px Column (grinderwiki product-desktop.png summary card) */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-pill">
            {/* Large Headline Tube & Hole Readout */}
            <div className="flex items-baseline gap-2">
              <span className="font-heading text-2xl leading-8 font-bold tracking-tight text-foreground tabular-nums">
                {String(series.tube_front_mm)}×{String(series.tube_side_mm)} mm
              </span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {holeFormatted} {ui.holesWord}
              </span>
            </div>

            {/* 2x2 Bordered Key Physical Spec Grid (Airbnb / grinderwiki style) */}
            <dl className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-border text-xs">
              <div className="border-r border-b border-border p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.tubeNominal}
                </dt>
                <dd className="mt-1 truncate text-sm font-medium text-foreground tabular-nums">
                  {series.tube_width_nominal}
                </dd>
              </div>
              <div className="border-b border-border p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.holeDiameter}
                </dt>
                <dd className="mt-1 truncate font-mono text-sm font-medium text-foreground tabular-nums">
                  {holeFormatted}
                </dd>
              </div>
              <div className="border-r border-border p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.holeSpacingMain}
                </dt>
                <dd className="mt-1 truncate font-mono text-sm font-medium text-foreground tabular-nums">
                  {spacingFormatted}
                </dd>
              </div>
              <div className="p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.holeFaces}
                </dt>
                <dd className="mt-1 truncate text-sm font-medium text-foreground">
                  {series.hole_faces === 4 ? copy.common.fourSidedHoles : copy.common.twoSidedHoles}
                </dd>
              </div>
            </dl>

            {/* Primary Cast-Iron Red CTA + Neutral Secondary CTAs */}
            <div className="mt-4 space-y-2.5">
              <Button asChild variant="brand" className="h-11 w-full justify-between rounded-xl font-semibold">
                <Link href={compatHref}>
                  <span className="inline-flex items-center gap-2">
                    <LayersIcon className="size-4" aria-hidden="true" />
                    <span>{copy.detail.checkCompatibility}</span>
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>

              <Button asChild variant="default" className="h-10 w-full justify-between rounded-xl">
                <Link href={simHref}>
                  <span className="inline-flex items-center gap-2">
                    <CompassIcon className="size-4" aria-hidden="true" />
                    <span>{copy.detail.simulateInGarage}</span>
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>

              <Button asChild variant="outline" className="h-10 w-full justify-between rounded-xl">
                <Link href={compareHref}>
                  <span className="inline-flex items-center gap-2">
                    <GitCompareArrowsIcon className="size-4" aria-hidden="true" />
                    <span>{copy.detail.compareWithOthers}</span>
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Regional Buy Card */}
          <RegionBuyCard
            locale={locale}
            brand={brand}
            productName={model.name}
            productUrl={primaryProductUrl}
            priceLabel={priceRange}
            priceRangeData={extractMsrpRangeData(variants)}
            verifiedAt={model.last_verified_at}
            availableRegions={brand.regions}
          />

          {/* Non-affiliate Alternatives & Universal Attachments (e.g. Eleiko) */}
          <AlternativesCard locale={locale} targetBrand={brand} targetSeries={series} targetModel={model} />
        </aside>
      </div>
    </div>
  );
}
