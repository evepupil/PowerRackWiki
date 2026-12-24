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
import type { Brand, CompatibilityLevel, Locale, RackModel, RackSeries } from "@powerrack/catalog";
import { discoverCompatibleAttachments } from "@powerrack/rack-core";

import {
  AlternativesCard,
  getCatalogCopy,
  getCompatBadgeVariant,
  getConfidenceBadgeVariant,
  RackSpecTable,
  RackVisualPlaceholder,
  RegionBuyCard,
  VariantMatrix,
} from "@/components/catalog";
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
  getGenerationDiffsByBrand,
  getModelPercentiles,
  getOverridesForSeries,
  getSourcesForEntity,
  getVariantsByModel,
} from "@/lib/data";
import { formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd, buildRackProductJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface RackDetailViewProps {
  readonly locale: Locale;
  readonly model: RackModel;
  readonly brand: Brand;
  readonly series: RackSeries;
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

  const variants = getVariantsByModel(model.slug);
  const percentiles = getModelPercentiles(model.slug);
  const sources = [...getSourcesForEntity("rack_model", model.slug), ...getSourcesForEntity("rack_series", series.id)];
  const generationDiffs = getGenerationDiffsByBrand(brand.slug).filter(
    (diff) => diff.current_series_id === series.id || diff.previous_series_id === series.id,
  );
  const priceRange = formatMsrpRange(variants, locale);
  const primaryProductUrl = variants[0]?.product_url ?? model.source_url;

  const discovered = discoverCompatibleAttachments({
    rackSeries: series,
    rackModel: model,
    attachments: getAllAttachments(),
    overrides: getOverridesForSeries(series.id),
    filter: { compatibleOnly: true },
  });
  const brandBySlug = new Map(getAllBrands().map((b) => [b.slug, b]));
  const previewAttachments = discovered.items.slice(0, 6);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.racks, routePath: "/racks/" },
    { name: brand.name, routePath: `/brands/${brand.slug}/` },
    { name: model.name, routePath: `/racks/${model.slug}/` },
  ];

  const compatHref = `${translator.path("/compatibility/")}?mode=discover&series=${encodeURIComponent(series.id)}&rack=${encodeURIComponent(model.slug)}`;
  const simHref = `${translator.path("/space-simulator/")}?rack=${encodeURIComponent(model.slug)}`;
  const compareHref = `${translator.path("/compare/")}?items=${encodeURIComponent(model.slug)}`;

  const factSentence =
    model.summary_fact ??
    `${brand.name} ${model.name} (${series.name}) is a ${copy.structureTypes[model.structure_type]} built on ${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm uprights with ${String(series.hole_diameter_mm)} mm holes on ${String(series.hole_spacing_main_mm)} mm centers.`;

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
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <JsonLd data={buildRackProductJsonLd(locale, { model, brand, series, variants })} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Column: Engineering Specs & Evidence */}
        <div className="min-w-0 space-y-6">
          {/* Header & Fact Sentence */}
          <Card className="overflow-hidden py-0">
            <div className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:p-5">
              <RackVisualPlaceholder
                kind="rack"
                structureType={model.structure_type}
                imagePublicPath={model.image_public_path}
                imageAlt={model.image_alt ?? `${brand.name} ${model.name}`}
                dimensionTag={`${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm`}
                aspect="square"
              />

              <div className="flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Link
                      href={translator.path(`/brands/${brand.slug}/`)}
                      className="font-semibold text-brand hover:underline"
                    >
                      {brand.name}
                    </Link>
                    <span className="text-muted-foreground">/</span>
                    <span className="text-muted-foreground">{series.name}</span>
                    <Badge variant="outline" className="text-[11px]">
                      {series.generation}
                    </Badge>
                    <Badge variant={getConfidenceBadgeVariant(model.confidence)} className="text-[11px]">
                      {translator.t(`confidence.${model.confidence}`)}
                    </Badge>
                    {model.availability === "discontinued" ? (
                      <Badge variant="muted" className="text-[11px]">
                        {copy.common.discontinued}
                      </Badge>
                    ) : null}
                  </div>

                  <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{model.name}</h1>

                  <p className="text-base leading-[26px] text-foreground/90">{factSentence}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
                  <span>
                    {copy.common.verifiedOn}:{" "}
                    <strong className="text-foreground">{translator.formatDate(model.last_verified_at)}</strong>
                  </span>
                  <span>·</span>
                  <span>{copy.structureTypes[model.structure_type]}</span>
                  {model.has_bottom_gusset ? (
                    <>
                      <span>·</span>
                      <Badge variant="warn" className="text-[11px]">
                        {copy.common.bottomGussetNote} ({String(model.gusset_blocked_holes)})
                      </Badge>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </Card>

          {/* Percentile Position */}
          {percentileRows.length > 0 && percentiles !== undefined ? (
            <Card className="py-4">
              <CardHeader className="px-4 pb-0 sm:px-5">
                <CardTitle className="text-base leading-6 font-semibold">{copy.detail.percentilesTitle}</CardTitle>
                <CardDescription className="text-xs">
                  {copy.detail.percentilesSub} (n = {String(percentiles.peer_count)})
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-3 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-5">
                {percentileRows.map((row) => (
                  <div key={row.key} className="space-y-1.5 rounded-lg border border-border bg-secondary/20 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">{row.label}</span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        P{String(Math.round(row.value))}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${String(Math.max(4, Math.min(100, row.value)))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Cross-Generation Diff Alert (e.g. PRx V1 -> V2, Strength Shop Legacy -> MRR) */}
          {generationDiffs.length > 0 ? (
            <Card className="overflow-hidden border-status-warn-stroke/60 py-0">
              <CardHeader className="border-b border-border bg-status-warn-bg/60 px-4 py-3 sm:px-5">
                <CardTitle className="flex items-center gap-2 text-base leading-6 font-semibold text-status-warn-fg">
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
                    <div className="bg-secondary/25 px-4 py-2 text-xs font-semibold text-foreground sm:px-5">
                      {diff.previous_generation} → {diff.current_generation}
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-4 text-xs sm:pl-5">{copy.detail.genField}</TableHead>
                          <TableHead className="text-xs">{copy.detail.genPrevious}</TableHead>
                          <TableHead className="text-xs">{copy.detail.genCurrent}</TableHead>
                          <TableHead className="pr-4 text-xs sm:pr-5">{copy.detail.genImpact}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {diff.changes.map((chg) => {
                          const genFieldLabel: Record<string, string> = {
                            tube_front_mm: `${copy.spec.tubeCrossSection} (Front)`,
                            tube_side_mm: `${copy.spec.tubeCrossSection} (Side)`,
                            hole_diameter_mm: copy.spec.holeDiameter,
                            hole_spacing_main_mm: copy.spec.holeSpacingMain,
                            hole_spacing_bench_mm: copy.spec.holeSpacingBench,
                            hole_faces: copy.spec.holeFaces,
                            has_keyhole_slots: copy.spec.keyholeSlots,
                            hardware_bolt_size: copy.spec.hardwareBolt,
                          };
                          return (
                            <TableRow key={chg.field}>
                              <TableCell className="pl-4 text-xs font-medium text-foreground sm:pl-5">
                                {genFieldLabel[chg.field] ?? chg.field}
                              </TableCell>
                              <TableCell className="font-mono text-xs tabular-nums">{chg.previous}</TableCell>
                              <TableCell className="font-mono text-xs font-semibold tabular-nums">
                                {chg.current}
                              </TableCell>
                              <TableCell className="pr-4 sm:pr-5">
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

          {/* 4-Layer Variant Matrix */}
          <VariantMatrix locale={locale} modelSlug={model.slug} variants={variants} />

          {/* Grouped Spec Table with Source Popovers & Tri-State Missing */}
          <RackSpecTable locale={locale} model={model} series={series} sources={sources} />

          {/* Compatible Attachments Preview */}
          <Card className="py-5">
            <CardHeader className="px-4 pb-0 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg leading-6 font-semibold">{copy.detail.compatPreviewTitle}</CardTitle>
                  <CardDescription className="mt-0.5 text-xs">{copy.detail.compatPreviewSub}</CardDescription>
                </div>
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

            <CardContent className="mt-4 space-y-3 px-4 sm:px-5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {previewAttachments.map((entry) => {
                  const attBrand = brandBySlug.get(entry.attachment.brand_slug);
                  return (
                    <Link
                      key={entry.attachment.slug}
                      href={translator.path(`/attachments/${entry.attachment.slug}/`)}
                      className="flex items-start justify-between gap-2.5 rounded-lg border border-border bg-secondary/20 p-3 transition-colors hover:border-foreground"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {attBrand?.name ?? entry.attachment.brand_slug} ·{" "}
                          {copy.attachmentCategories[entry.attachment.category]}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-sm leading-5 font-semibold text-foreground">
                          {entry.attachment.name}
                        </p>
                        {entry.evaluation.recommendedShimMm !== null ? (
                          <p className="mt-1 font-mono text-[11px] text-status-warn-fg tabular-nums">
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

              <Button asChild variant="outline" className="w-full justify-between">
                <Link href={compatHref}>
                  <span>
                    {copy.detail.openFullMatrix} ({String(discovered.counts.compatibleCount)})
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right Sticky 360px Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-[88px]">
          {/* Key Physical Specs & Tool Launchers */}
          <Card className="py-5">
            <CardHeader className="px-4 pb-0 sm:px-5">
              <CardTitle className="text-base leading-6 font-semibold">{copy.detail.physicalInterface}</CardTitle>
            </CardHeader>
            <CardContent className="mt-3 space-y-4 px-4 sm:px-5">
              <dl className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.tubeCrossSection}</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-foreground tabular-nums">
                    {String(series.tube_front_mm)}×{String(series.tube_side_mm)} mm
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.holeDiameter}</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-foreground tabular-nums">
                    {String(series.hole_diameter_mm)} mm ({series.hole_diameter_nominal})
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.holeSpacingMain}</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-foreground tabular-nums">
                    {String(series.hole_spacing_main_mm)} mm
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.holeFaces}</dt>
                  <dd className="mt-1 text-sm font-bold text-foreground tabular-nums">
                    {series.hole_faces === 4 ? copy.common.fourSidedHoles : copy.common.twoSidedHoles}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2">
                <Button asChild variant="brand" className="w-full justify-between">
                  <Link href={compatHref}>
                    <span className="inline-flex items-center gap-2">
                      <LayersIcon className="size-4" aria-hidden="true" />
                      <span>{copy.detail.checkCompatibility}</span>
                    </span>
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>

                <Button asChild variant="default" className="w-full justify-between">
                  <Link href={simHref}>
                    <span className="inline-flex items-center gap-2">
                      <CompassIcon className="size-4" aria-hidden="true" />
                      <span>{copy.detail.simulateInGarage}</span>
                    </span>
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>

                <Button asChild variant="outline" className="w-full justify-between">
                  <Link href={compareHref}>
                    <span className="inline-flex items-center gap-2">
                      <GitCompareArrowsIcon className="size-4" aria-hidden="true" />
                      <span>{copy.detail.compareWithOthers}</span>
                    </span>
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Regional Affiliate / Buy Card */}
          <RegionBuyCard
            locale={locale}
            brand={brand}
            productName={model.name}
            productUrl={primaryProductUrl}
            priceLabel={priceRange}
            verifiedAt={model.last_verified_at}
            availableRegions={brand.regions}
          />

          {/* Non-affiliate Alternatives & Universal Attachments (e.g., Eleiko / REP) */}
          <AlternativesCard locale={locale} targetBrand={brand} targetSeries={series} targetModel={model} />
        </aside>
      </div>
    </div>
  );
}
