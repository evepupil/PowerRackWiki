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
import {
  buildLocalizedAttachmentFactSentence,
  getDefaultUnitSystem,
  type Attachment,
  type Brand,
  type CompatibilityLevel,
  type Locale,
} from "@powerrack/catalog";
import { compareCompatibilityLevels, evaluateCompatibility, selectRepresentativeRackModel } from "@powerrack/rack-core";

import {
  AttachmentSpecTable,
  BrandAvatar,
  getCatalogCopy,
  getCompatBadgeVariant,
  PhotoLightbox,
  ProductTile,
  resolveBrandMarks,
  resolveProductImage,
} from "@/components/catalog";
import { AttachmentAlternativesCard } from "@/components/catalog/AlternativesCard";
import { RegionBuyCard } from "@/components/catalog/RegionBuyCard";
import { DetailActionBar } from "@/components/catalog/SpecTable";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
  getAttachmentsByBrand,
  getModelsBySeries,
  getOverridesForAttachment,
  getSourcesForEntity,
} from "@/lib/data";
import { formatHoleSize, formatMsrp } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildAttachmentProductJsonLd, buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface AttachmentDetailViewProps {
  readonly locale: Locale;
  readonly attachment: Attachment;
  readonly brand: Brand;
}

const ATT_UI_COPY: Record<
  Locale,
  {
    readonly viewPhoto: string;
    readonly closePhoto: string;
    readonly madeBy: string;
    readonly attachmentsHere: string;
    readonly pinWord: string;
    readonly excludesProprietary: (count: number) => string;
  }
> = {
  en: {
    viewPhoto: "View photo",
    closePhoto: "Close",
    madeBy: "Made by",
    attachmentsHere: "attachments here",
    pinWord: "pin",
    excludesProprietary: (n) => `Excludes ${String(n)} proprietary-frame sub-model${n > 1 ? "s" : ""}`,
  },
  de: {
    viewPhoto: "Foto ansehen",
    closePhoto: "Schließen",
    madeBy: "Hergestellt von",
    attachmentsHere: "Zubehörteile hier",
    pinWord: "Bolzen",
    excludesProprietary: (n) => `Ohne ${String(n)} Spezialrahmen-Sondermodell${n > 1 ? "e" : ""}`,
  },
  fr: {
    viewPhoto: "Voir la photo",
    closePhoto: "Fermer",
    madeBy: "Fabriqué par",
    attachmentsHere: "accessoires ici",
    pinWord: "axe",
    excludesProprietary: (n) => `Hors ${String(n)} sous-modèle${n > 1 ? "s" : ""} à cadre propriétaire`,
  },
  es: {
    viewPhoto: "Ver foto",
    closePhoto: "Cerrar",
    madeBy: "Fabricado por",
    attachmentsHere: "accesorios aquí",
    pinWord: "pin",
    excludesProprietary: (n) => `Excluye ${String(n)} submodelo${n > 1 ? "s" : ""} de estructura propietaria`,
  },
  ja: {
    viewPhoto: "写真を見る",
    closePhoto: "閉じる",
    madeBy: "メーカー",
    attachmentsHere: "パーツ収録",
    pinWord: "ピン",
    excludesProprietary: (n) => `独自フレーム系サブモデル ${String(n)} 機種を除く`,
  },
  zh: {
    viewPhoto: "查看大图",
    closePhoto: "关闭",
    madeBy: "品牌制造商",
    attachmentsHere: "款配件已收录",
    pinWord: "插销",
    excludesProprietary: (n) => `不含 ${String(n)} 款专有框架子型号`,
  },
};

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
  const ui = ATT_UI_COPY[locale];
  const unitSystem = getDefaultUnitSystem(locale);

  const sources = getSourcesForEntity("attachment", attachment.slug);
  const overrides = getOverridesForAttachment(attachment.slug);
  const allSeries = getAllSeries();
  const brandMap = new Map(getAllBrands().map((b) => [b.slug, b]));
  const brandAttachmentCount = getAttachmentsByBrand(brand.slug).length;

  const seriesFitList = allSeries
    .map((series) => {
      const models = getModelsBySeries(series.id);
      const selection = selectRepresentativeRackModel(series, models);
      const representativeModel = selection.model;
      const evaluation = evaluateCompatibility(series, attachment, {
        ...(representativeModel !== undefined ? { rackModel: representativeModel } : {}),
        overrides,
      });
      return {
        series,
        seriesBrand: brandMap.get(series.brand_slug),
        representativeModel,
        proprietaryCount: selection.proprietaryCount,
        allProprietary: selection.allProprietary,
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
  const productImage = resolveProductImage(attachment);
  const { iconMark } = resolveBrandMarks(brand);
  const countryName = copy.countriesMap[brand.country_code] ?? brand.country_code;
  const brandDomain = extractDomain(brand.website_url);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.attachments, routePath: "/attachments/" },
    { name: brand.name, routePath: `/brands/${brand.slug}/` },
    { name: attachment.name, routePath: `/attachments/${attachment.slug}/` },
  ];

  const targetTubeLabel =
    attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null
      ? `${String(attachment.target_tube_front_mm)}×${String(attachment.target_tube_side_mm)} mm`
      : null;
  const pinLabel = attachment.pin_diameter_mm !== null ? formatHoleSize(attachment.pin_diameter_mm, unitSystem) : null;

  const factSentence = buildLocalizedAttachmentFactSentence(
    locale,
    brand,
    attachment,
    unitSystem,
    copy.attachmentCategories[attachment.category],
    copy.mountTypes[attachment.mount_type],
  );

  const keySpecParts = [
    targetTubeLabel,
    pinLabel ? `${pinLabel} ${ui.pinWord}` : null,
    copy.mountTypes[attachment.mount_type],
    attachment.uhmw_lined ? copy.common.uhmwLined : null,
  ].filter((part): part is string => part !== null);

  return (
    <div className="space-y-6">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <JsonLd data={buildAttachmentProductJsonLd(locale, { attachment, brand })} />

      {/* Top Breadcrumbs + Title Row */}
      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
              {attachment.name}
            </h1>
            <Badge variant="outline" className="text-xs font-medium">
              {copy.attachmentCategories[attachment.category]}
            </Badge>
          </div>
          <DetailActionBar locale={locale} />
        </div>
      </div>

      {/* Full-Width Wide Centered Real-Photo Showcase Stage */}
      <div className="relative aspect-[16/9] max-h-[420px] w-full overflow-hidden rounded-2xl border border-border/70 md:aspect-[21/9]">
        <ProductTile
          image={productImage}
          fit="contain"
          priority
          alt={attachment.image_alt ?? `${brand.name} ${attachment.name}`}
          fallbackKind="attachment"
          fallbackAttachmentCategory={attachment.category}
          className="size-full"
        />

        {productImage !== null ? (
          <PhotoLightbox
            image={productImage}
            alt={attachment.image_alt ?? `${brand.name} ${attachment.name}`}
            title={`${brand.name} ${attachment.name}`}
            caption={keySpecParts.join(" · ")}
            triggerLabel={ui.viewPhoto}
            closeLabel={ui.closePhoto}
            className="absolute right-4 bottom-4 z-10"
          />
        ) : null}
      </div>

      {/* Below Photo Stage: 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Main Content */}
        <div className="min-w-0 space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-heading text-xl leading-7 font-semibold text-foreground sm:text-[22px]">
              {copy.attachmentCategories[attachment.category]} · {copy.mountTypes[attachment.mount_type]}
            </h2>
            <p className="text-sm leading-5 text-muted-foreground tabular-nums">{keySpecParts.join(" · ")}</p>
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
                  {String(brandAttachmentCount)} {ui.attachmentsHere}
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

          {/* Localized Fact Sentence + Safety Warning + Verified Date */}
          <div className="space-y-3 border-b border-border pb-6">
            <p className="text-base leading-7 text-foreground/90">{factSentence}</p>
            {locale === "en" && attachment.notes !== undefined ? (
              <p className="text-sm leading-6 text-muted-foreground">{attachment.notes}</p>
            ) : null}

            {attachment.is_safety_critical ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-status-warn-stroke/60 bg-status-warn-bg/60 px-3.5 py-2.5 text-xs leading-5 text-status-warn-fg"
              >
                <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{translator.t("compat.safetyWarning")}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground tabular-nums">
              <span>
                {copy.common.verifiedOn}: {translator.formatDate(attachment.last_verified_at)}
              </span>
              <span>·</span>
              <span>{translator.t(`confidence.${attachment.confidence}`)}</span>
            </div>
          </div>

          {/* Clean 2-Column Grouped Spec Table */}
          <AttachmentSpecTable locale={locale} attachment={attachment} sources={sources} />

          {/* Compatible Rack Series Quick Overview with Real Thumbnails */}
          <Card className="overflow-hidden rounded-2xl border-border py-0 shadow-none">
            <CardHeader className="border-b border-border px-4 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
                  {copy.detail.compatRacksTitle}
                </CardTitle>
                <Badge variant="l1" className="tabular-nums">
                  {String(compatibleSeries.length)} / {String(seriesFitList.length)}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/35">
                    <TableHead className="pl-4 text-xs sm:pl-6">{copy.common.racks}</TableHead>
                    <TableHead className="text-xs">{copy.spec.tubeCrossSection}</TableHead>
                    <TableHead className="text-xs">{copy.spec.holeDiameter}</TableHead>
                    <TableHead className="pr-4 text-xs sm:pr-6">{copy.detail.genImpact}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {seriesFitList.slice(0, 20).map((item) => {
                    const targetHref =
                      item.representativeModel !== undefined
                        ? translator.path(`/racks/${item.representativeModel.slug}/`)
                        : translator.path(`/brands/${item.series.brand_slug}/`);
                    const gen = item.series.generation.trim();
                    const showGen =
                      gen.length > 0 &&
                      gen.toLowerCase() !== "current" &&
                      !item.series.name.toLowerCase().includes(gen.toLowerCase());
                    const seriesDisplayTitle = `${item.seriesBrand?.name ?? item.series.brand_slug} ${item.series.name}${showGen ? ` (${gen})` : ""}`;
                    return (
                      <TableRow key={item.series.id}>
                        <TableCell className="py-3 pl-4 sm:pl-6">
                          <div className="flex items-center gap-3">
                            <ProductTile
                              image={resolveProductImage(item.representativeModel)}
                              useThumb
                              fit="contain"
                              alt=""
                              fallbackKind="rack"
                              fallbackStructureType={item.representativeModel?.structure_type}
                              className="size-10 shrink-0 rounded-lg ring-1 ring-border/70"
                            />
                            <div className="min-w-0">
                              <Link href={targetHref} className="font-semibold text-foreground hover:underline">
                                {seriesDisplayTitle}
                              </Link>
                              {item.proprietaryCount > 0 && !item.allProprietary ? (
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {ui.excludesProprietary(item.proprietaryCount)}
                                </p>
                              ) : null}
                              {item.evaluation.recommendedShimMm !== null ? (
                                <p className="mt-0.5 font-mono text-[11px] text-status-warn-fg tabular-nums">
                                  UHMW: {String(item.evaluation.recommendedShimMm)} mm / side
                                </p>
                              ) : item.evaluation.adapterNote !== null ? (
                                <p className="mt-0.5 line-clamp-2 text-[11px] text-status-adapter-fg">
                                  {item.evaluation.adapterNote}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs tabular-nums">
                          {String(item.series.tube_front_mm)}×{String(item.series.tube_side_mm)} mm
                        </TableCell>
                        <TableCell className="font-mono text-xs tabular-nums">
                          Ø {String(item.series.hole_diameter_mm)} mm
                        </TableCell>
                        <TableCell className="pr-4 sm:pr-6">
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

        {/* Right Sticky 360px Column */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-pill">
            <div className="flex items-baseline gap-2">
              <span className="font-heading text-2xl leading-8 font-bold tracking-tight text-foreground tabular-nums">
                {targetTubeLabel ?? (pinLabel ? `${pinLabel} ${ui.pinWord}` : copy.mountTypes[attachment.mount_type])}
              </span>
              {targetTubeLabel && pinLabel ? (
                <span className="text-sm text-muted-foreground tabular-nums">
                  {pinLabel} {ui.pinWord}
                </span>
              ) : null}
            </div>

            <dl className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-border text-xs">
              <div className="border-r border-b border-border p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.targetUpright}
                </dt>
                <dd className="mt-1 truncate font-mono text-sm font-medium text-foreground tabular-nums">
                  {targetTubeLabel ?? "—"}
                </dd>
              </div>
              <div className="border-b border-border p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.pinDiameter}
                </dt>
                <dd className="mt-1 truncate font-mono text-sm font-medium text-foreground tabular-nums">
                  {pinLabel ?? "—"}
                </dd>
              </div>
              <div className="border-r border-border p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.pinCount}
                </dt>
                <dd className="mt-1 truncate font-mono text-sm font-medium text-foreground tabular-nums">
                  {String(attachment.pin_count)}
                </dd>
              </div>
              <div className="p-3">
                <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {copy.spec.mountType}
                </dt>
                <dd className="mt-1 truncate text-sm font-medium text-foreground">
                  {copy.mountTypes[attachment.mount_type]}
                </dd>
              </div>
            </dl>

            <div className="mt-4">
              <Button asChild variant="brand" className="h-11 w-full justify-between rounded-xl font-semibold">
                <Link href={`${translator.path("/compatibility/")}?a=${encodeURIComponent(attachment.slug)}`}>
                  <span className="inline-flex items-center gap-2">
                    <LayersIcon className="size-4" aria-hidden="true" />
                    <span>{copy.detail.checkCompatibility}</span>
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <RegionBuyCard
            locale={locale}
            brand={brand}
            productName={attachment.name}
            productUrl={attachment.product_url}
            priceLabel={priceLabel}
            priceRangeData={
              attachment.msrp_cents !== null
                ? { minCents: attachment.msrp_cents, maxCents: attachment.msrp_cents, currency: attachment.currency }
                : null
            }
            verifiedAt={attachment.last_verified_at}
            availableRegions={attachment.regions}
          />

          <AttachmentAlternativesCard locale={locale} targetBrand={brand} targetAttachment={attachment} />
        </aside>
      </div>
    </div>
  );
}
