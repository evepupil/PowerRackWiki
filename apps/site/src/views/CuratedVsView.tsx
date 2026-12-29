import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, CheckCircle2Icon, WrenchIcon, XCircleIcon } from "lucide-react";
import { formatBrandProductName, type CompatibilityLevel, type CuratedVsEntry, type Locale } from "@powerrack/catalog";
import { compareRacks } from "@powerrack/rack-core";

import {
  CompareTable,
  getCatalogCopy,
  getCompatBadgeVariant,
  ProductTile,
  resolveProductImage,
} from "@/components/catalog";
import { RegionBuyCard } from "@/components/catalog/RegionBuyCard";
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
  getAllCompatibilityOverrides,
  getAllModels,
  getAttachmentBySlug,
  getBrandBySlug,
  getCuratedVsEntries,
  getModelBySlug,
  getSeriesById,
  getVariantsByModel,
} from "@/lib/data";
import { extractMsrpRangeData, formatMsrp, formatMsrpRange, formatToleranceDeltaMm } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface CuratedVsViewProps {
  readonly locale: Locale;
  readonly entry: CuratedVsEntry;
}

function CompatIcon({ level }: { readonly level: CompatibilityLevel }) {
  switch (level) {
    case "L1_exact_fit":
      return <CheckCircle2Icon className="size-3.5" aria-hidden="true" />;
    case "L2_minor_play":
      return <AlertTriangleIcon className="size-3.5" aria-hidden="true" />;
    case "L3_adapter_required":
      return <WrenchIcon className="size-3.5" aria-hidden="true" />;
    case "L4_incompatible":
      return <XCircleIcon className="size-3.5" aria-hidden="true" />;
  }
}

export function CuratedVsView({ locale, entry }: CuratedVsViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.compare, routePath: "/compare/" },
    { name: entry.title, routePath: `/vs/${entry.pair_slug}/` },
  ];

  const otherMatchups = getCuratedVsEntries()
    .filter((item) => item.pair_slug !== entry.pair_slug)
    .slice(0, 6);
  const modelMap = new Map(getAllModels().map((m) => [m.slug, m]));
  const attachmentMap = new Map(getAllAttachments().map((a) => [a.slug, a]));

  const otherMatchupsSection =
    otherMatchups.length > 0 ? (
      <section className="space-y-4 pt-2">
        <h2 className="font-heading text-xl font-semibold text-foreground">{copy.compare.curatedMatchups}</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {otherMatchups.map((item) => {
            const isRack = item.entity_type === "rack_model";
            const leftEnt = isRack ? modelMap.get(item.left_slug) : attachmentMap.get(item.left_slug);
            const rightEnt = isRack ? modelMap.get(item.right_slug) : attachmentMap.get(item.right_slug);
            const lm = isRack ? modelMap.get(item.left_slug) : undefined;
            const rm = isRack ? modelMap.get(item.right_slug) : undefined;
            const la = !isRack ? attachmentMap.get(item.left_slug) : undefined;
            const ra = !isRack ? attachmentMap.get(item.right_slug) : undefined;

            return (
              <Link
                key={item.pair_slug}
                href={translator.path(`/vs/${item.pair_slug}/`)}
                className="group flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/60"
              >
                <div className="relative flex shrink-0 items-center gap-1">
                  <ProductTile
                    image={resolveProductImage(leftEnt)}
                    useThumb
                    fit="contain"
                    alt=""
                    fallbackKind={isRack ? "rack" : "attachment"}
                    fallbackStructureType={lm?.structure_type}
                    fallbackAttachmentCategory={la?.category}
                    className="size-12 rounded-lg ring-1 ring-border/70"
                  />
                  <span className="z-10 -mx-2 grid size-5 place-items-center rounded-full border border-border bg-card text-[9px] font-bold text-muted-foreground uppercase shadow-xs">
                    vs
                  </span>
                  <ProductTile
                    image={resolveProductImage(rightEnt)}
                    useThumb
                    fit="contain"
                    alt=""
                    fallbackKind={isRack ? "rack" : "attachment"}
                    fallbackStructureType={rm?.structure_type}
                    fallbackAttachmentCategory={ra?.category}
                    className="size-12 rounded-lg ring-1 ring-border/70"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-semibold text-foreground group-hover:underline">
                    {item.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{item.highlight_reason}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    ) : null;

  if (entry.entity_type === "attachment") {
    const leftAtt = getAttachmentBySlug(entry.left_slug);
    const rightAtt = getAttachmentBySlug(entry.right_slug);
    const leftBrand = leftAtt !== undefined ? getBrandBySlug(leftAtt.brand_slug) : undefined;
    const rightBrand = rightAtt !== undefined ? getBrandBySlug(rightAtt.brand_slug) : undefined;

    if (leftAtt === undefined || rightAtt === undefined || leftBrand === undefined || rightBrand === undefined) {
      return null;
    }

    const attRows = [
      {
        label: copy.spec.category,
        left: copy.attachmentCategories[leftAtt.category],
        right: copy.attachmentCategories[rightAtt.category],
      },
      {
        label: copy.spec.mountType,
        left: copy.mountTypes[leftAtt.mount_type],
        right: copy.mountTypes[rightAtt.mount_type],
      },
      {
        label: copy.spec.targetUpright,
        left:
          leftAtt.target_tube_front_mm !== null && leftAtt.target_tube_side_mm !== null
            ? `${String(leftAtt.target_tube_front_mm)}×${String(leftAtt.target_tube_side_mm)} mm`
            : "—",
        right:
          rightAtt.target_tube_front_mm !== null && rightAtt.target_tube_side_mm !== null
            ? `${String(rightAtt.target_tube_front_mm)}×${String(rightAtt.target_tube_side_mm)} mm`
            : "—",
      },
      {
        label: copy.spec.pinDiameter,
        left: leftAtt.pin_diameter_mm !== null ? `${String(leftAtt.pin_diameter_mm)} mm` : "—",
        right: rightAtt.pin_diameter_mm !== null ? `${String(rightAtt.pin_diameter_mm)} mm` : "—",
      },
      {
        label: copy.spec.pinCount,
        left: String(leftAtt.pin_count),
        right: String(rightAtt.pin_count),
      },
      {
        label: copy.spec.weightCapacity,
        left: leftAtt.weight_capacity_kg !== null ? `${String(leftAtt.weight_capacity_kg)} kg` : "—",
        right: rightAtt.weight_capacity_kg !== null ? `${String(rightAtt.weight_capacity_kg)} kg` : "—",
      },
      {
        label: copy.spec.uhmwLined,
        left: leftAtt.uhmw_lined ? copy.common.yes : copy.common.no,
        right: rightAtt.uhmw_lined ? copy.common.yes : copy.common.no,
      },
      {
        label: copy.commerce.officialMsrp,
        left: formatMsrp(leftAtt.msrp_cents, leftAtt.currency, locale) ?? "—",
        right: formatMsrp(rightAtt.msrp_cents, rightAtt.currency, locale) ?? "—",
      },
    ];

    return (
      <div className="space-y-6">
        <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
        <div>
          <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
          <header className="space-y-2">
            <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
              {entry.title}
            </h1>
            <p className="max-w-3xl text-base leading-6 text-muted-foreground">{entry.highlight_reason}</p>
          </header>
        </div>

        <Card className="overflow-hidden rounded-2xl border-border py-0 shadow-none">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 w-[160px] border-r border-border bg-card pl-4 align-bottom sm:pl-6">
                    {copy.compare.specColumn}
                  </TableHead>
                  {[
                    { att: leftAtt, brand: leftBrand },
                    { att: rightAtt, brand: rightBrand },
                  ].map(({ att, brand }) => (
                    <TableHead key={att.slug} className="min-w-[180px] px-4 py-4 align-top">
                      <div className="space-y-2">
                        <Link href={translator.path(`/attachments/${att.slug}/`)} className="block">
                          <ProductTile
                            image={resolveProductImage(att)}
                            useThumb
                            fit="contain"
                            alt={formatBrandProductName(brand.name, att.name)}
                            fallbackKind="attachment"
                            fallbackAttachmentCategory={att.category}
                            className="h-28 w-full rounded-xl ring-1 ring-border/70"
                          />
                        </Link>
                        <div>
                          <p className="text-xs font-normal text-muted-foreground">{brand.name}</p>
                          <Link
                            href={translator.path(`/attachments/${att.slug}/`)}
                            className="line-clamp-2 text-sm font-semibold text-foreground hover:underline"
                          >
                            {att.name}
                          </Link>
                        </div>
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {attRows.map((row) => (
                  <TableRow key={row.label}>
                    <TableCell className="sticky left-0 z-10 border-r border-border bg-card pl-4 text-muted-foreground sm:pl-6">
                      {row.label}
                    </TableCell>
                    <TableCell className="px-4 font-mono text-xs tabular-nums sm:text-sm">{row.left}</TableCell>
                    <TableCell className="px-4 font-mono text-xs tabular-nums sm:text-sm">{row.right}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <RegionBuyCard
            locale={locale}
            brand={leftBrand}
            productName={leftAtt.name}
            productUrl={leftAtt.product_url}
            priceLabel={formatMsrp(leftAtt.msrp_cents, leftAtt.currency, locale)}
            priceRangeData={
              leftAtt.msrp_cents !== null
                ? { minCents: leftAtt.msrp_cents, maxCents: leftAtt.msrp_cents, currency: leftAtt.currency }
                : null
            }
            verifiedAt={leftAtt.last_verified_at}
            availableRegions={leftAtt.regions}
            compact
          />
          <RegionBuyCard
            locale={locale}
            brand={rightBrand}
            productName={rightAtt.name}
            productUrl={rightAtt.product_url}
            priceLabel={formatMsrp(rightAtt.msrp_cents, rightAtt.currency, locale)}
            priceRangeData={
              rightAtt.msrp_cents !== null
                ? { minCents: rightAtt.msrp_cents, maxCents: rightAtt.msrp_cents, currency: rightAtt.currency }
                : null
            }
            verifiedAt={rightAtt.last_verified_at}
            availableRegions={rightAtt.regions}
            compact
          />
        </div>

        {otherMatchupsSection}
      </div>
    );
  }

  const leftModel = getModelBySlug(entry.left_slug);
  const rightModel = getModelBySlug(entry.right_slug);
  const leftBrand = leftModel !== undefined ? getBrandBySlug(leftModel.brand_slug) : undefined;
  const rightBrand = rightModel !== undefined ? getBrandBySlug(rightModel.brand_slug) : undefined;
  const leftSeries = leftModel !== undefined ? getSeriesById(leftModel.series_id) : undefined;
  const rightSeries = rightModel !== undefined ? getSeriesById(rightModel.series_id) : undefined;

  if (
    leftModel === undefined ||
    rightModel === undefined ||
    leftBrand === undefined ||
    rightBrand === undefined ||
    leftSeries === undefined ||
    rightSeries === undefined
  ) {
    return null;
  }

  const leftVariants = getVariantsByModel(leftModel.slug);
  const rightVariants = getVariantsByModel(rightModel.slug);

  const diff = compareRacks(
    { label: formatBrandProductName(leftBrand.name, leftModel.name), series: leftSeries, model: leftModel },
    { label: formatBrandProductName(rightBrand.name, rightModel.name), series: rightSeries, model: rightModel },
    { attachments: getAllAttachments(), overrides: getAllCompatibilityOverrides() },
  );

  const probeLabel = (
    probeType: "single_pin_j_cup" | "dual_pin_spotter_4_hole" | "single_pin_accessory" | "crossmember_span",
  ): string => {
    switch (probeType) {
      case "single_pin_j_cup":
        return copy.compare.probeSingleJcup;
      case "dual_pin_spotter_4_hole":
        return copy.compare.probeDualSpotter;
      case "single_pin_accessory":
        return copy.compare.probeSingleAcc;
      case "crossmember_span":
        return copy.compare.probeCrossmember;
    }
  };

  return (
    <div className="space-y-6">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header className="space-y-2">
          <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
            {entry.title}
          </h1>
          <p className="max-w-3xl text-base leading-6 text-muted-foreground">{entry.highlight_reason}</p>
        </header>
      </div>

      {/* Head-to-head Real-Photo Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { model: leftModel, brand: leftBrand, series: leftSeries, variants: leftVariants },
          { model: rightModel, brand: rightBrand, series: rightSeries, variants: rightVariants },
        ].map((side) => (
          <Card key={side.model.slug} className="overflow-hidden rounded-2xl border-border py-0 shadow-none">
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-[140px_minmax(0,1fr)]">
              <Link href={translator.path(`/racks/${side.model.slug}/`)} className="block">
                <ProductTile
                  image={resolveProductImage(side.model)}
                  useThumb
                  fit="contain"
                  priority
                  alt={formatBrandProductName(side.brand.name, side.model.name)}
                  fallbackKind="rack"
                  fallbackStructureType={side.model.structure_type}
                  className="aspect-square w-full rounded-xl ring-1 ring-border/70"
                />
              </Link>
              <div className="flex flex-col justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{side.brand.name}</p>
                  <Link
                    href={translator.path(`/racks/${side.model.slug}/`)}
                    className="line-clamp-2 font-heading text-lg leading-6 font-semibold text-foreground hover:underline"
                  >
                    {side.model.name}
                  </Link>
                  <p className="mt-1.5 font-mono text-xs text-muted-foreground tabular-nums">
                    {String(side.series.tube_front_mm)}×{String(side.series.tube_side_mm)} mm · Ø{" "}
                    {String(side.series.hole_diameter_mm)} mm · {String(side.series.hole_spacing_main_mm)} mm
                  </p>
                </div>
                <p className="text-base font-bold text-foreground tabular-nums">
                  {formatMsrpRange(side.variants, locale) ?? copy.variants.msrpNotListed}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Directional tolerance & interchange analysis from rack-core compareRacks */}
      <Card className="rounded-2xl border-border py-5 shadow-none">
        <CardHeader className="px-4 pb-0 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
                {copy.compare.directionalTitle}
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs">{copy.compare.directionalSub}</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline" className="rounded-full">
              <Link
                href={`${translator.path("/compatibility/")}?m=diff&r=${encodeURIComponent(leftSeries.id)}&r2=${encodeURIComponent(rightSeries.id)}`}
              >
                <span>{copy.compare.openInMatrix}</span>
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <div className="mt-3">
            {diff.isDirectionallyAsymmetric ? (
              <Badge variant="warn" className="whitespace-normal">
                <AlertTriangleIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.compare.asymmetricWarning}</span>
              </Badge>
            ) : (
              <Badge variant="l1" className="whitespace-normal">
                <CheckCircle2Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.compare.symmetricNote}</span>
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="mt-4 space-y-5 px-4 sm:px-6">
          {/* Numeric tolerance diff rows */}
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/35">
                  <TableHead className="text-xs">{copy.compare.specColumn}</TableHead>
                  <TableHead className="text-xs">{leftModel.name}</TableHead>
                  <TableHead className="text-xs">{rightModel.name}</TableHead>
                  <TableHead className="text-xs">Δ (mm)</TableHead>
                  <TableHead className="text-xs">{copy.detail.genImpact}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {diff.specDiffs.map((row) => {
                  const specFieldLabel: Record<string, string> = {
                    tube_front_mm: `${copy.spec.tubeCrossSection} (Front)`,
                    tube_side_mm: `${copy.spec.tubeCrossSection} (Side)`,
                    hole_diameter_mm: copy.spec.holeDiameter,
                    hole_spacing_main_mm: copy.spec.holeSpacingMain,
                    hole_spacing_bench_mm: copy.spec.holeSpacingBench,
                    hole_faces: copy.spec.holeFaces,
                    inside_width_mm: copy.spec.insideWidth,
                    outside_width_mm: copy.spec.outsideWidth,
                  };
                  return (
                    <TableRow key={row.field}>
                      <TableCell className="text-xs font-medium text-foreground">
                        {specFieldLabel[row.field] ?? row.field}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {row.leftMm !== null ? String(row.leftMm) : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {row.rightMm !== null ? String(row.rightMm) : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold tabular-nums">
                        {row.deltaMm !== null
                          ? row.field === "hole_faces"
                            ? String(row.deltaMm)
                            : formatToleranceDeltaMm(row.deltaMm)
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={row.impact === "breaking" ? "l4" : row.impact === "minor" ? "l2" : "l1"}
                          className="text-[11px]"
                        >
                          {row.impact === "breaking"
                            ? copy.detail.impactBreaking
                            : row.impact === "minor"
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

          {/* Directional synthetic probes */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {diff.syntheticProbes.map((probe) => (
              <div key={probe.probeType} className="rounded-xl border border-border bg-secondary/20 p-3.5">
                <p className="text-sm font-semibold text-foreground">{probeLabel(probe.probeType)}</p>
                <div className="mt-2.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
                    <span className="truncate text-muted-foreground">
                      {leftBrand.name} → {rightModel.name}
                    </span>
                    <Badge variant={getCompatBadgeVariant(probe.leftOnRight.level)}>
                      <CompatIcon level={probe.leftOnRight.level} />
                      <span>{translator.t(`compat.level.${probe.leftOnRight.level}`)}</span>
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
                    <span className="truncate text-muted-foreground">
                      {rightBrand.name} → {leftModel.name}
                    </span>
                    <Badge variant={getCompatBadgeVariant(probe.rightOnLeft.level)}>
                      <CompatIcon level={probe.rightOnLeft.level} />
                      <span>{translator.t(`compat.level.${probe.rightOnLeft.level}`)}</span>
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Full Spec Comparison Table with Real ProductTile Column Headers */}
      <CompareTable
        locale={locale}
        items={[
          { model: leftModel, brand: leftBrand, series: leftSeries, variants: leftVariants },
          { model: rightModel, brand: rightBrand, series: rightSeries, variants: rightVariants },
        ]}
      />

      {/* Side-by-side Regional Buy Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <RegionBuyCard
          locale={locale}
          brand={leftBrand}
          productName={leftModel.name}
          productUrl={leftVariants[0]?.product_url ?? leftModel.source_url}
          priceLabel={formatMsrpRange(leftVariants, locale)}
          priceRangeData={extractMsrpRangeData(leftVariants)}
          verifiedAt={leftModel.last_verified_at}
          availableRegions={leftBrand.regions}
        />
        <RegionBuyCard
          locale={locale}
          brand={rightBrand}
          productName={rightModel.name}
          productUrl={rightVariants[0]?.product_url ?? rightModel.source_url}
          priceLabel={formatMsrpRange(rightVariants, locale)}
          priceRangeData={extractMsrpRangeData(rightVariants)}
          verifiedAt={rightModel.last_verified_at}
          availableRegions={rightBrand.regions}
        />
      </div>

      {/* More curated comparisons with side-by-side mini ProductTile thumbnails */}
      {otherMatchupsSection}
    </div>
  );
}
