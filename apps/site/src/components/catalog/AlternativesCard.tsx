"use client";

import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, CheckCircle2Icon, ExternalLinkIcon, WrenchIcon } from "lucide-react";
import { useMemo } from "react";
import type { Brand, CompatibilityLevel, Locale, RackModel, RackSeries } from "@powerrack/catalog";
import { buildAffiliateLink, recommendAlternatives } from "@powerrack/rack-core";

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import {
  getAllAttachments,
  getAllBrands,
  getAllCompatibilityOverrides,
  getAllModels,
  getAllSeries,
  getAllVariants,
  getRetailers,
} from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { useSitePreferences, useUnits } from "@/lib/unit-context";

import { getCatalogCopy, getCompatBadgeVariant } from "./catalog-copy";
import { ProductTile, resolveProductImage } from "./ProductTile";

export interface AlternativesCardProps {
  readonly locale: Locale;
  readonly targetBrand: Brand;
  readonly targetSeries: RackSeries;
  readonly targetModel?: RackModel | undefined;
}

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

export function AlternativesCard({ locale, targetBrand, targetSeries, targetModel }: AlternativesCardProps) {
  const { region } = useSitePreferences();
  const units = useUnits();
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const retailers = getRetailers();

  const recommendation = useMemo(
    () =>
      recommendAlternatives({
        targetBrand,
        targetSeries,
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
        },
      }),
    [region, targetBrand, targetModel, targetSeries],
  );

  // Only emphasize alternatives when brand has no public affiliate program
  if (!recommendation.shouldPromoteAlternatives) {
    return null;
  }

  if (recommendation.alternativeRacks.length === 0 && recommendation.compatibleAttachments.length === 0) {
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
                item.lowestPriceVariant !== null
                  ? units.formatPrice(item.lowestPriceVariant.msrp_cents, item.lowestPriceVariant.currency)
                  : null;
              const buyUrl = item.lowestPriceVariant?.product_url ?? item.model.source_url;
              const affLink = buildAffiliateLink({
                productUrl: buyUrl,
                region,
                retailers,
                brandSlug: item.brand.slug,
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
                            {copy.commerce.closeTube} ({units.formatDeltaMm(item.tubeDeltaFrontMm)})
                          </Badge>
                        ) : null}
                        {item.matchReasons.includes("exact_hole_diameter") ? (
                          <Badge variant="outline" className="px-2 py-0 text-[10px]">
                            {copy.commerce.exactHole} ({units.formatHole(item.series.hole_diameter_mm)})
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <Button asChild size="xs" variant="default" className="flex-1 rounded-lg">
                      <a href={affLink.url} target="_blank" rel={affLink.rel}>
                        <span className="truncate">{translator.t("commerce.checkLatestPrice")}</span>
                        <ExternalLinkIcon className="size-3" aria-hidden="true" />
                      </a>
                    </Button>
                    <Button asChild size="xs" variant="outline" className="rounded-lg">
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

        {recommendation.compatibleAttachments.length > 0 ? (
          <div className="border-t border-border pt-3.5">
            <h4 className="text-sm leading-5 font-semibold text-foreground">
              {copy.commerce.universalAttachmentsHeading}
            </h4>
            <p className="mt-0.5 text-xs text-muted-foreground">{copy.commerce.universalAttachmentsSub}</p>
            <div className="mt-2.5 space-y-2">
              {recommendation.compatibleAttachments.map((item) => {
                const affLink = buildAffiliateLink({
                  productUrl: item.attachment.product_url,
                  region,
                  retailers,
                  brandSlug: item.brand.slug,
                });
                const priceText = units.formatPrice(item.attachment.msrp_cents, item.attachment.currency);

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
                        href={affLink.url}
                        target="_blank"
                        rel={affLink.rel}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground underline underline-offset-2 hover:opacity-75"
                      >
                        <span>{translator.t("commerce.checkLatestPrice")}</span>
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
