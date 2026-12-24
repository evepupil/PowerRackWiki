import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  LayersIcon,
  ShieldAlertIcon,
  WrenchIcon,
  XCircleIcon,
} from "lucide-react";
import type { Attachment, Brand, CompatibilityLevel, Locale } from "@powerrack/catalog";
import { compareCompatibilityLevels, evaluateCompatibility } from "@powerrack/rack-core";

import {
  AttachmentSpecTable,
  getCatalogCopy,
  getCompatBadgeVariant,
  getConfidenceBadgeVariant,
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
  getAllBrands,
  getAllSeries,
  getModelsBySeries,
  getOverridesForAttachment,
  getSourcesForEntity,
} from "@/lib/data";
import { formatMsrp } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildAttachmentProductJsonLd, buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface AttachmentDetailViewProps {
  readonly locale: Locale;
  readonly attachment: Attachment;
  readonly brand: Brand;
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

export function AttachmentDetailView({ locale, attachment, brand }: AttachmentDetailViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);

  const sources = getSourcesForEntity("attachment", attachment.slug);
  const overrides = getOverridesForAttachment(attachment.slug);
  const allSeries = getAllSeries();
  const brandMap = new Map(getAllBrands().map((b) => [b.slug, b]));

  const seriesFitList = allSeries
    .map((series) => {
      const models = getModelsBySeries(series.id);
      const firstModel = models[0];
      const evaluation = evaluateCompatibility(series, attachment, {
        ...(firstModel !== undefined ? { rackModel: firstModel } : {}),
        overrides,
      });
      return {
        series,
        seriesBrand: brandMap.get(series.brand_slug),
        firstModel,
        evaluation,
      };
    })
    .sort((a, b) => {
      const diff = compareCompatibilityLevels(a.evaluation.level, b.evaluation.level);
      if (diff !== 0) return diff;
      const aSame = a.series.brand_slug === attachment.brand_slug ? 0 : 1;
      const bSame = b.series.brand_slug === attachment.brand_slug ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      return a.series.name.localeCompare(b.series.name);
    });

  const compatibleSeries = seriesFitList.filter((item) => item.evaluation.level !== "L4_incompatible");
  const priceLabel = formatMsrp(attachment.msrp_cents, attachment.currency, locale);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.attachments, routePath: "/attachments/" },
    { name: brand.name, routePath: `/brands/${brand.slug}/` },
    { name: attachment.name, routePath: `/attachments/${attachment.slug}/` },
  ];

  const dimTag =
    attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
      ? `${String(attachment.target_tube_front_mm)}×${String(attachment.target_tube_side_mm)} mm`
      : attachment.pin_diameter_mm !== null
        ? `Ø ${String(attachment.pin_diameter_mm)} mm`
        : undefined;

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <JsonLd data={buildAttachmentProductJsonLd(locale, { attachment, brand })} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Main Content */}
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden py-0">
            <div className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:p-5">
              <RackVisualPlaceholder
                kind="attachment"
                attachmentCategory={attachment.category}
                imagePublicPath={attachment.image_public_path}
                imageAlt={attachment.image_alt ?? `${brand.name} ${attachment.name}`}
                dimensionTag={dimTag}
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
                    <Badge variant="secondary">{copy.attachmentCategories[attachment.category]}</Badge>
                    <Badge variant="outline">{copy.mountTypes[attachment.mount_type]}</Badge>
                    <Badge variant={getConfidenceBadgeVariant(attachment.confidence)}>
                      {translator.t(`confidence.${attachment.confidence}`)}
                    </Badge>
                  </div>

                  <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">
                    {attachment.name}
                  </h1>

                  {attachment.notes !== undefined ? (
                    <p className="text-base leading-[26px] text-foreground/90">{attachment.notes}</p>
                  ) : null}

                  {attachment.is_safety_critical ? (
                    <div className="flex items-start gap-2 rounded-lg border border-status-warn-stroke/60 bg-status-warn-bg/60 px-3 py-2 text-xs leading-5 text-status-warn-fg">
                      <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>{translator.t("compat.safetyWarning")}</span>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
                  <span>
                    {copy.common.verifiedOn}:{" "}
                    <strong className="text-foreground">{translator.formatDate(attachment.last_verified_at)}</strong>
                  </span>
                  {attachment.uhmw_lined ? (
                    <>
                      <span>·</span>
                      <Badge variant="l1" className="text-[11px]">
                        {copy.common.uhmwLined}
                      </Badge>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </Card>

          <AttachmentSpecTable locale={locale} attachment={attachment} sources={sources} />

          {/* Compatible Rack Series Quick Overview */}
          <Card className="overflow-hidden py-0">
            <CardHeader className="border-b border-border bg-secondary/35 px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg leading-6 font-semibold">{copy.detail.compatRacksTitle}</CardTitle>
                  <CardDescription className="mt-0.5 text-xs">{copy.detail.compatRacksSub}</CardDescription>
                </div>
                <Badge variant="l1" className="tabular-nums">
                  {String(compatibleSeries.length)} / {String(seriesFitList.length)}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4 text-xs sm:pl-5">{copy.common.racks}</TableHead>
                    <TableHead className="text-xs">{copy.spec.tubeCrossSection}</TableHead>
                    <TableHead className="text-xs">{copy.spec.holeDiameter}</TableHead>
                    <TableHead className="pr-4 text-xs sm:pr-5">{copy.detail.genImpact}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {seriesFitList.slice(0, 20).map((item) => {
                    const targetHref =
                      item.firstModel !== undefined
                        ? translator.path(`/racks/${item.firstModel.slug}/`)
                        : translator.path(`/brands/${item.series.brand_slug}/`);
                    return (
                      <TableRow key={item.series.id}>
                        <TableCell className="py-3 pl-4 sm:pl-5">
                          <Link href={targetHref} className="font-semibold text-foreground hover:underline">
                            {item.seriesBrand?.name ?? item.series.brand_slug} {item.series.name}
                          </Link>
                          {item.evaluation.recommendedShimMm !== null ? (
                            <p className="mt-0.5 font-mono text-[11px] text-status-warn-fg tabular-nums">
                              UHMW: {String(item.evaluation.recommendedShimMm)} mm / side
                            </p>
                          ) : item.evaluation.adapterNote !== null ? (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-status-adapter-fg">
                              {item.evaluation.adapterNote}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="font-mono text-xs tabular-nums">
                          {String(item.series.tube_front_mm)}×{String(item.series.tube_side_mm)} mm
                        </TableCell>
                        <TableCell className="font-mono text-xs tabular-nums">
                          Ø {String(item.series.hole_diameter_mm)} mm
                        </TableCell>
                        <TableCell className="pr-4 sm:pr-5">
                          <Badge variant={getCompatBadgeVariant(item.evaluation.level)}>
                            <CompatIcon level={item.evaluation.level} />
                            <span>{translator.t(`compat.level.${item.evaluation.level}`)}</span>
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Right Sticky 360px Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-[88px]">
          <Card className="py-5">
            <CardHeader className="px-4 pb-0 sm:px-5">
              <CardTitle className="text-base leading-6 font-semibold">{copy.detail.mountSummary}</CardTitle>
            </CardHeader>
            <CardContent className="mt-3 space-y-4 px-4 sm:px-5">
              <dl className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.targetUpright}</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-foreground tabular-nums">
                    {attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
                      ? `${String(attachment.target_tube_front_mm)}×${String(attachment.target_tube_side_mm)} mm`
                      : "—"}
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.pinDiameter}</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-foreground tabular-nums">
                    {attachment.pin_diameter_mm !== null ? `${String(attachment.pin_diameter_mm)} mm` : "—"}
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.pinCount}</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-foreground tabular-nums">
                    {String(attachment.pin_count)}
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-secondary/30 p-2.5">
                  <dt className="text-muted-foreground">{copy.spec.mountType}</dt>
                  <dd className="mt-1 text-xs font-semibold text-foreground">
                    {copy.mountTypes[attachment.mount_type]}
                  </dd>
                </div>
              </dl>

              <Button asChild variant="brand" className="w-full justify-between">
                <Link href={translator.path("/compatibility/")}>
                  <span className="inline-flex items-center gap-2">
                    <LayersIcon className="size-4" aria-hidden="true" />
                    <span>{copy.detail.checkCompatibility}</span>
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <RegionBuyCard
            locale={locale}
            brand={brand}
            productName={attachment.name}
            productUrl={attachment.product_url}
            priceLabel={priceLabel}
            verifiedAt={attachment.last_verified_at}
            availableRegions={attachment.regions}
          />
        </aside>
      </div>
    </div>
  );
}
