"use client";

import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, CheckCircle2Icon, ExternalLinkIcon, WrenchIcon } from "lucide-react";
import { useMemo } from "react";
import type {
  Attachment,
  Brand,
  CompatibilityLevel,
  Locale,
  RackModel,
  RackSeries,
  Region,
  RetailerEntry,
} from "@powerrack/catalog";
import { buildAffiliateLink, getRegionalRetailers } from "@powerrack/rack-core/affiliate";
import { recommendAlternatives, recommendAttachmentAlternatives } from "@powerrack/rack-core/alternatives";

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import {
  getAllAttachments,
  getAllBrands,
  getAllCompatibilityOverrides,
  getAllModels,
  getAllSeries,
  getAllVariants,
} from "@/lib/catalog-data";
import { formatRegionalPriceRange } from "@/lib/format";
import { useTranslator } from "@/lib/i18n-context";
import { getAllRetailers } from "@/lib/retailers-data";
import { useSitePreferences } from "@/lib/unit-context";

import { getCatalogCopy, getCompatBadgeVariant } from "./catalog-copy";
import { ProductTile, resolveProductImage } from "./ProductTile";

export interface AlternativesCardProps {
  readonly locale: Locale;
  readonly targetBrand: Brand;
  readonly targetSeries?: RackSeries | undefined;
  readonly targetModel?: RackModel | undefined;
  readonly forcePromote?: boolean | undefined;
}

export interface AttachmentAlternativesCardProps {
  readonly locale: Locale;
  readonly targetBrand: Brand;
  readonly targetAttachment: Attachment;
  readonly forcePromote?: boolean | undefined;
}

const UNIVERSAL_BADGE_LABEL: Record<Locale, string> = {
  en: "Universal",
  de: "Universal",
  fr: "Universel",
  es: "Universal",
  ja: "汎用",
  zh: "通用",
};

function CompatLevelIcon({ level }: { readonly level: CompatibilityLevel }) {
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

/**
 * 统一通过分区域零售商路由获取该品牌在当前大区的直购链接（杜绝欧区平替错导美站）。
 */
function resolveRegionalBuyLink(input: {
  readonly region: Region;
  readonly locale: Locale;
  readonly retailers: readonly RetailerEntry[];
  readonly brand: Brand;
  readonly productName: string;
  readonly productUrl: string;
  readonly availableRegions?: readonly Region[];
}) {
  const channels = getRegionalRetailers({
    region: input.region,
    locale: input.locale,
    retailers: input.retailers,
    brandSlug: input.brand.slug,
    productUrl: input.productUrl,
    searchQuery: `${input.brand.name} ${input.productName}`,
    availableRegions: input.availableRegions ?? input.brand.regions,
    isCommercialAffiliate: input.brand.has_affiliate,
  });

  if (channels.length > 0 && channels[0] !== undefined) {
    return {
      url: channels[0].link.url,
      rel: channels[0].link.rel,
      retailerName: channels[0].retailer.name,
    };
  }

  const fallback = buildAffiliateLink({
    productUrl: input.productUrl,
    region: input.region,
    retailers: input.retailers,
    brandSlug: input.brand.slug,
    isCommercialAffiliate: input.brand.has_affiliate,
  });

  return {
    url: fallback.url,
    rel: fallback.rel,
    retailerName: fallback.retailerName,
  };
}

export function AlternativesCard({
  locale,
  targetBrand,
  targetSeries,
  targetModel,
  forcePromote,
}: AlternativesCardProps) {
  const { region } = useSitePreferences();
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const retailers = getAllRetailers();

  const resolvedSeries = useMemo(() => {
    if (targetSeries !== undefined) return targetSeries;
    return getAllSeries().find((s) => s.brand_slug === targetBrand.slug);
  }, [targetBrand.slug, targetSeries]);

  const recommendation = useMemo(() => {
    if (resolvedSeries === undefined) return null;
    return recommendAlternatives({
      targetBrand,
      targetSeries: resolvedSeries,
      ...(targetModel !== undefined ? { targetModel } : {}),
      catalog: {
        brands: getAllBrands(),
        rackSeries: getAllSeries(),
        rackModels: getAllModels(),
        rackVariants: getAllVariants(),
        attachments: getAllAttachments(),
        overrides: getAllCompatibilityOverrides(),
      },
      options: {
        region,
        maxRacks: 3,
        maxAttachments: 4,
        ...(forcePromote !== undefined ? { forcePromote } : {}),
      },
    });
  }, [forcePromote, region, resolvedSeries, targetBrand, targetModel]);

  if (recommendation === null || !recommendation.shouldPromoteAlternatives) {
    return null;
  }

  if (
    recommendation.alternativeRacks.length === 0 &&
    recommendation.compatibleAttachments.length === 0 &&
    recommendation.universalAccessories.length === 0
  ) {
    return null;
  }

  return (
    <Card className="rounded-2xl border-border py-5 shadow-none">
      <CardHeader className="px-5 pb-0">
        <CardTitle className="font-heading text-base leading-6 font-semibold">
          {copy.commerce.alternativesHeading}
        </CardTitle>
        <CardDescription className="text-xs">{copy.commerce.alternativesSub}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 px-5 pt-3">
        {recommendation.alternativeRacks.length > 0 ? (
          <div className="space-y-2.5">
            {recommendation.alternativeRacks.map((item) => {
              const priceText =
                item.lowestPriceVariant !== null && item.lowestPriceVariant.msrp_cents !== null
                  ? (formatRegionalPriceRange(
                      item.lowestPriceVariant.msrp_cents,
                      item.lowestPriceVariant.msrp_cents,
                      item.lowestPriceVariant.currency,
                      region,
                      locale,
                    )?.formatted ?? null)
                  : null;
              const buyUrl = item.lowestPriceVariant?.product_url ?? item.model.source_url;
              const buyLink = resolveRegionalBuyLink({
                region,
                locale,
                retailers,
                brand: item.brand,
                productName: item.model.name,
                productUrl: buyUrl,
                availableRegions: item.brand.regions,
              });

              return (
                <div key={item.model.slug} className="rounded-xl border border-border bg-secondary/20 p-3">
                  <div className="flex items-start gap-3">
                    <ProductTile
                      image={resolveProductImage(item.model)}
                      useThumb
                      fit="contain"
                      alt=""
                      fallbackKind="rack"
                      fallbackStructureType={item.model.structure_type}
                      className="size-12 shrink-0 rounded-lg ring-1 ring-border/70"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground">{item.brand.name}</p>
                          <Link
                            href={translator.path(`/racks/${item.model.slug}/`)}
                            className="line-clamp-2 text-sm leading-5 font-semibold text-foreground hover:underline"
                          >
                            {item.model.name}
                          </Link>
                        </div>
                        {priceText !== null ? (
                          <span className="shrink-0 text-sm font-bold text-foreground tabular-nums">{priceText}</span>
                        ) : null}
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.matchReasons.includes("exact_tube_match") ? (
                          <Badge variant="l1" className="px-2 py-0 text-[10px]">
                            {copy.commerce.sameTube} ({item.series.tube_front_mm} mm)
                          </Badge>
                        ) : item.matchReasons.includes("close_tube_spec") ? (
                          <Badge variant="secondary" className="px-2 py-0 text-[10px]">
                            {copy.commerce.closeTube} ({item.tubeDeltaFrontMm >= 0 ? "+" : ""}
                            {item.tubeDeltaFrontMm.toFixed(1)} mm)
                          </Badge>
                        ) : null}
                        {item.matchReasons.includes("exact_hole_diameter") ? (
                          <Badge variant="outline" className="px-2 py-0 text-[10px]">
                            {copy.commerce.exactHole} ({item.series.hole_diameter_mm} mm)
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <Button asChild size="xs" variant="default" className="min-w-0 flex-1 rounded-lg">
                      <a href={buyLink.url} target="_blank" rel={buyLink.rel}>
                        <span className="truncate">{buyLink.retailerName}</span>
                        <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                      </a>
                    </Button>
                    <Button asChild size="xs" variant="outline" className="shrink-0 rounded-lg">
                      <Link href={translator.path(`/racks/${item.model.slug}/`)}>
                        <span>{copy.common.viewSpecs}</span>
                        <ArrowRightIcon className="size-3" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {recommendation.compatibleAttachments.length > 0 || recommendation.universalAccessories.length > 0 ? (
          <div className="border-t border-border pt-3.5">
            <h4 className="text-sm leading-5 font-semibold text-foreground">
              {copy.commerce.universalAttachmentsHeading}
            </h4>
            <p className="mt-0.5 text-xs text-muted-foreground">{copy.commerce.universalAttachmentsSub}</p>
            <div className="mt-2.5 space-y-2">
              {recommendation.compatibleAttachments.map((item) => {
                const buyLink = resolveRegionalBuyLink({
                  region,
                  locale,
                  retailers,
                  brand: item.brand,
                  productName: item.attachment.name,
                  productUrl: item.attachment.product_url,
                  availableRegions: item.attachment.regions,
                });
                const priceText =
                  item.attachment.msrp_cents !== null
                    ? (formatRegionalPriceRange(
                        item.attachment.msrp_cents,
                        item.attachment.msrp_cents,
                        item.attachment.currency,
                        region,
                        locale,
                      )?.formatted ?? null)
                    : null;

                return (
                  <div
                    key={item.attachment.slug}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
                  >
                    <ProductTile
                      image={resolveProductImage(item.attachment)}
                      useThumb
                      fit="contain"
                      alt=""
                      fallbackKind="attachment"
                      fallbackAttachmentCategory={item.attachment.category}
                      className="size-10 shrink-0 rounded-lg ring-1 ring-border/70"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={getCompatBadgeVariant(item.evaluation.level)}
                          className="px-1.5 py-0 text-[10px]"
                        >
                          <CompatLevelIcon level={item.evaluation.level} />
                          <span>{item.evaluation.level.slice(0, 2)}</span>
                        </Badge>
                        <span className="text-[11px] text-muted-foreground">{item.brand.name}</span>
                      </div>
                      <Link
                        href={translator.path(`/attachments/${item.attachment.slug}/`)}
                        className="mt-0.5 line-clamp-1 text-xs leading-4 font-medium text-foreground hover:underline"
                      >
                        {item.attachment.name}
                      </Link>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      {priceText !== null ? (
                        <span className="text-xs font-semibold text-foreground tabular-nums">{priceText}</span>
                      ) : null}
                      <a
                        href={buyLink.url}
                        target="_blank"
                        rel={buyLink.rel}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground underline underline-offset-2 hover:opacity-75"
                      >
                        <span>{buyLink.retailerName}</span>
                        <ExternalLinkIcon className="size-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}

              {recommendation.universalAccessories.map((item) => {
                const buyLink = resolveRegionalBuyLink({
                  region,
                  locale,
                  retailers,
                  brand: item.brand,
                  productName: item.attachment.name,
                  productUrl: item.attachment.product_url,
                  availableRegions: item.attachment.regions,
                });
                const priceText =
                  item.attachment.msrp_cents !== null
                    ? (formatRegionalPriceRange(
                        item.attachment.msrp_cents,
                        item.attachment.msrp_cents,
                        item.attachment.currency,
                        region,
                        locale,
                      )?.formatted ?? null)
                    : null;

                return (
                  <div
                    key={item.attachment.slug}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
                  >
                    <ProductTile
                      image={resolveProductImage(item.attachment)}
                      useThumb
                      fit="contain"
                      alt=""
                      fallbackKind="attachment"
                      fallbackAttachmentCategory={item.attachment.category}
                      className="size-10 shrink-0 rounded-lg ring-1 ring-border/70"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                          {UNIVERSAL_BADGE_LABEL[locale]}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground">{item.brand.name}</span>
                      </div>
                      <Link
                        href={translator.path(`/attachments/${item.attachment.slug}/`)}
                        className="mt-0.5 line-clamp-1 text-xs leading-4 font-medium text-foreground hover:underline"
                      >
                        {item.attachment.name}
                      </Link>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      {priceText !== null ? (
                        <span className="text-xs font-semibold text-foreground tabular-nums">{priceText}</span>
                      ) : null}
                      <a
                        href={buyLink.url}
                        target="_blank"
                        rel={buyLink.rel}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground underline underline-offset-2 hover:opacity-75"
                      >
                        <span>{buyLink.retailerName}</span>
                        <ExternalLinkIcon className="size-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

/**
 * 配件详情页无联盟品牌 / 跨区防漏平替推荐卡：推荐同品类同规格有联盟配件及通用高佣配件品牌。
 */
export function AttachmentAlternativesCard({
  locale,
  targetBrand,
  targetAttachment,
  forcePromote,
}: AttachmentAlternativesCardProps) {
  const { region } = useSitePreferences();
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const retailers = getAllRetailers();

  const recommendation = useMemo(
    () =>
      recommendAttachmentAlternatives({
        targetBrand,
        targetAttachment,
        catalog: {
          brands: getAllBrands(),
          attachments: getAllAttachments(),
        },
        options: {
          region,
          maxAlternatives: 3,
          maxUniversal: 3,
          ...(forcePromote !== undefined ? { forcePromote } : {}),
        },
      }),
    [forcePromote, region, targetAttachment, targetBrand],
  );

  if (!recommendation.shouldPromoteAlternatives) {
    return null;
  }

  const combined = [...recommendation.sameCategoryAlternatives, ...recommendation.universalAccessories];
  if (combined.length === 0) {
    return null;
  }

  return (
    <Card className="rounded-2xl border-border py-5 shadow-none">
      <CardHeader className="px-5 pb-0">
        <CardTitle className="font-heading text-base leading-6 font-semibold">
          {copy.commerce.alternativesHeading}
        </CardTitle>
        <CardDescription className="text-xs">{copy.commerce.universalAttachmentsSub}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-2.5 px-5 pt-3">
        {combined.slice(0, 5).map((item) => {
          const buyLink = resolveRegionalBuyLink({
            region,
            locale,
            retailers,
            brand: item.brand,
            productName: item.attachment.name,
            productUrl: item.attachment.product_url,
            availableRegions: item.attachment.regions,
          });
          const priceText =
            item.attachment.msrp_cents !== null
              ? (formatRegionalPriceRange(
                  item.attachment.msrp_cents,
                  item.attachment.msrp_cents,
                  item.attachment.currency,
                  region,
                  locale,
                )?.formatted ?? null)
              : null;

          return (
            <div
              key={item.attachment.slug}
              className="flex items-center gap-2.5 rounded-xl border border-border bg-secondary/20 p-2.5"
            >
              <ProductTile
                image={resolveProductImage(item.attachment)}
                useThumb
                fit="contain"
                alt=""
                fallbackKind="attachment"
                fallbackAttachmentCategory={item.attachment.category}
                className="size-10 shrink-0 rounded-lg ring-1 ring-border/70"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.brand.name} · {copy.attachmentCategories[item.attachment.category]}
                </p>
                <Link
                  href={translator.path(`/attachments/${item.attachment.slug}/`)}
                  className="mt-0.5 line-clamp-1 text-xs leading-4 font-semibold text-foreground hover:underline"
                >
                  {item.attachment.name}
                </Link>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5">
                {priceText !== null ? (
                  <span className="text-xs font-semibold text-foreground tabular-nums">{priceText}</span>
                ) : null}
                <a
                  href={buyLink.url}
                  target="_blank"
                  rel={buyLink.rel}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground underline underline-offset-2 hover:opacity-75"
                >
                  <span>{buyLink.retailerName}</span>
                  <ExternalLinkIcon className="size-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
