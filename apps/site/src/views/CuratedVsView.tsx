import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, CheckCircle2Icon, WrenchIcon, XCircleIcon } from "lucide-react";
import type { CompatibilityLevel, CuratedVsEntry, Locale } from "@powerrack/catalog";
import { compareRacks } from "@powerrack/rack-core";

import {
  CompareTable,
  getCatalogCopy,
  getCompatBadgeVariant,
  RackVisualPlaceholder,
  RegionBuyCard,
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
  getAllCompatibilityOverrides,
  getAttachmentBySlug,
  getBrandBySlug,
  getCuratedVsEntries,
  getModelBySlug,
  getSeriesById,
  getVariantsByModel,
} from "@/lib/data";
import { formatMsrp, formatMsrpRange, formatToleranceDeltaMm } from "@/lib/format";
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
            <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{entry.title}</h1>
            <p className="max-w-3xl text-base leading-[26px] text-muted-foreground">{entry.highlight_reason}</p>
          </header>
        </div>

        <Card className="overflow-hidden py-0">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-card pl-4 sm:pl-5">{copy.compare.specColumn}</TableHead>
                  <TableHead>
                    <Link
                      href={translator.path(`/attachments/${leftAtt.slug}/`)}
                      className="font-semibold hover:underline"
                    >
                      {leftBrand.name} {leftAtt.name}
                    </Link>
                  </TableHead>
                  <TableHead className="pr-4 sm:pr-5">
                    <Link
                      href={translator.path(`/attachments/${rightAtt.slug}/`)}
                      className="font-semibold hover:underline"
                    >
                      {rightBrand.name} {rightAtt.name}
                    </Link>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attRows.map((row) => (
                  <TableRow key={row.label}>
                    <TableCell className="sticky left-0 z-10 bg-card pl-4 text-muted-foreground sm:pl-5">
                      {row.label}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums sm:text-sm">{row.left}</TableCell>
                    <TableCell className="pr-4 font-mono text-xs tabular-nums sm:pr-5 sm:text-sm">
                      {row.right}
                    </TableCell>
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
            verifiedAt={rightAtt.last_verified_at}
            availableRegions={rightAtt.regions}
            compact
          />
        </div>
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
    { label: `${leftBrand.name} ${leftModel.name}`, series: leftSeries, model: leftModel },
    { label: `${rightBrand.name} ${rightModel.name}`, series: rightSeries, model: rightModel },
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
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{entry.title}</h1>
          <p className="max-w-3xl text-base leading-[26px] text-muted-foreground">{entry.highlight_reason}</p>
        </header>
      </div>

      {/* Head-to-head visual cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { model: leftModel, brand: leftBrand, series: leftSeries, variants: leftVariants },
          { model: rightModel, brand: rightBrand, series: rightSeries, variants: rightVariants },
        ].map((side) => (
          <Card key={side.model.slug} className="overflow-hidden py-0">
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-[140px_minmax(0,1fr)]">
              <RackVisualPlaceholder
                kind="rack"
                structureType={side.model.structure_type}
                imagePublicPath={side.model.image_public_path}
                imageAlt={`${side.brand.name} ${side.model.name}`}
                dimensionTag={`${String(side.series.tube_front_mm)}×${String(side.series.tube_side_mm)} mm`}
                aspect="square"
              />
              <div className="flex flex-col justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{side.brand.name}</p>
                  <Link
                    href={translator.path(`/racks/${side.model.slug}/`)}
                    className="line-clamp-2 text-lg leading-6 font-bold text-foreground hover:underline"
                  >
                    {side.model.name}
                  </Link>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="font-mono text-[11px] tabular-nums">
                      {String(side.series.tube_front_mm)}×{String(side.series.tube_side_mm)} mm
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                      Ø {String(side.series.hole_diameter_mm)} mm
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                      {String(side.series.hole_spacing_main_mm)} mm
                    </Badge>
                  </div>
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
      <Card className="py-5">
        <CardHeader className="px-4 pb-0 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg leading-6 font-semibold">{copy.compare.directionalTitle}</CardTitle>
              <CardDescription className="mt-0.5 text-xs">{copy.compare.directionalSub}</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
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

        <CardContent className="mt-4 space-y-5 px-4 sm:px-5">
          {/* Numeric tolerance diff rows */}
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/25">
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
              <div key={probe.probeType} className="rounded-lg border border-border bg-secondary/20 p-3.5">
                <p className="text-sm font-semibold text-foreground">{probeLabel(probe.probeType)}</p>
                <div className="mt-2.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-2">
                    <span className="truncate text-muted-foreground">
                      {leftBrand.name} → {rightModel.name}
                    </span>
                    <Badge variant={getCompatBadgeVariant(probe.leftOnRight.level)}>
                      <CompatIcon level={probe.leftOnRight.level} />
                      <span>{translator.t(`compat.level.${probe.leftOnRight.level}`)}</span>
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-2">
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

      {/* Full Spec Comparison Table */}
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
          verifiedAt={leftModel.last_verified_at}
          availableRegions={leftBrand.regions}
        />
        <RegionBuyCard
          locale={locale}
          brand={rightBrand}
          productName={rightModel.name}
          productUrl={rightVariants[0]?.product_url ?? rightModel.source_url}
          priceLabel={formatMsrpRange(rightVariants, locale)}
          verifiedAt={rightModel.last_verified_at}
          availableRegions={rightBrand.regions}
        />
      </div>

      {/* More curated comparisons */}
      {otherMatchups.length > 0 ? (
        <section className="space-y-3 pt-2">
          <h2 className="text-lg leading-6 font-bold text-foreground">{copy.compare.curatedMatchups}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {otherMatchups.map((item) => (
              <Link key={item.pair_slug} href={translator.path(`/vs/${item.pair_slug}/`)} className="group block">
                <Card className="h-full py-3.5 transition-colors group-hover:border-foreground">
                  <CardContent className="space-y-1 px-4">
                    <p className="line-clamp-2 text-sm font-semibold text-foreground group-hover:underline">
                      {item.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{item.highlight_reason}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
