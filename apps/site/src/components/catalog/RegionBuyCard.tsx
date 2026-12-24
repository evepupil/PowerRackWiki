"use client";

import { ExternalLinkIcon, ShieldCheckIcon } from "lucide-react";
import { useMemo } from "react";
import { REGIONS, type Brand, type Locale, type Region } from "@powerrack/catalog";
import { buildAffiliateLink, getRegionalRetailers } from "@powerrack/rack-core";

import { Badge, Button, Card, CardContent, CardHeader, CardTitle, SegmentedControl } from "@/components/ui";
import { getRetailers } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { useSitePreferences } from "@/lib/unit-context";

import { getCatalogCopy } from "./catalog-copy";

export interface RegionBuyCardProps {
  readonly locale: Locale;
  readonly brand: Brand;
  readonly productName: string;
  readonly productUrl: string;
  readonly priceLabel: string | null;
  readonly verifiedAt: string;
  readonly availableRegions?: readonly Region[] | undefined;
  readonly compact?: boolean | undefined;
}

export function RegionBuyCard({
  locale,
  brand,
  productName,
  productUrl,
  priceLabel,
  verifiedAt,
  availableRegions,
  compact = false,
}: RegionBuyCardProps) {
  const { region, setRegion } = useSitePreferences();
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);

  const allRetailers = getRetailers();

  const channels = useMemo(() => {
    const raw = getRegionalRetailers({
      region,
      retailers: allRetailers,
      brandSlug: brand.slug,
      productUrl,
      searchQuery: `${brand.name} ${productName}`,
    });

    const seenUrls = new Set<string>();
    return raw.filter((channel) => {
      if (seenUrls.has(channel.link.url)) {
        return false;
      }
      seenUrls.add(channel.link.url);
      return true;
    });
  }, [allRetailers, brand.name, brand.slug, productName, productUrl, region]);

  const directOfficialLink = useMemo(
    () =>
      buildAffiliateLink({
        productUrl,
        region,
        retailers: allRetailers,
        brandSlug: brand.slug,
      }),
    [allRetailers, brand.slug, productUrl, region],
  );

  const primaryChannels = channels.slice(0, compact ? 2 : 3);
  const regionOptions: readonly { readonly value: Region; readonly label: string }[] = REGIONS.map((code) => ({
    value: code,
    label: code,
  }));

  return (
    <Card
      className={compact ? "rounded-2xl border-border py-4 shadow-none" : "rounded-2xl border-border py-5 shadow-none"}
    >
      <CardHeader className="gap-2 px-5 pb-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="font-heading text-base leading-6 font-semibold">{copy.commerce.buyTitle}</CardTitle>
          <SegmentedControl<Region>
            size="sm"
            value={region}
            onValueChange={setRegion}
            ariaLabel={copy.commerce.regionLabel}
            options={regionOptions}
          />
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
          <div>
            <span className="text-xs text-muted-foreground">{copy.commerce.officialMsrp}</span>
            <p className="text-xl leading-7 font-bold text-foreground tabular-nums">
              {priceLabel ?? copy.variants.msrpNotListed}
            </p>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {copy.commerce.verifiedDate}: {translator.formatDate(verifiedAt)}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5 px-5 pt-3">
        {!brand.has_affiliate ? (
          <>
            <p className="rounded-xl border border-border bg-secondary/45 px-3 py-2 text-xs leading-4 text-muted-foreground">
              {copy.commerce.noAffiliateNotice}
            </p>
            <Button asChild variant="default" className="h-10 w-full justify-between rounded-xl">
              <a href={directOfficialLink.originalUrl} target="_blank" rel={directOfficialLink.rel}>
                <span className="truncate">{copy.commerce.visitOfficial}</span>
                <ExternalLinkIcon className="size-4 shrink-0" aria-hidden="true" />
              </a>
            </Button>
          </>
        ) : primaryChannels.length > 0 ? (
          primaryChannels.map((channel, index) => (
            <Button
              key={channel.retailer.id}
              asChild
              variant={index === 0 ? "default" : "outline"}
              className="h-10 w-full justify-between rounded-xl"
            >
              <a href={channel.link.url} target="_blank" rel={channel.link.rel}>
                <span className="truncate">
                  {translator.t("commerce.checkLatestPrice")} · {channel.retailer.name}
                </span>
                <ExternalLinkIcon className="size-4 shrink-0" aria-hidden="true" />
              </a>
            </Button>
          ))
        ) : (
          <Button asChild variant="default" className="h-10 w-full justify-between rounded-xl">
            <a href={directOfficialLink.url} target="_blank" rel={directOfficialLink.rel}>
              <span className="truncate">
                {translator.t("commerce.checkLatestPrice")} · {brand.name}
              </span>
              <ExternalLinkIcon className="size-4 shrink-0" aria-hidden="true" />
            </a>
          </Button>
        )}

        {availableRegions !== undefined && !availableRegions.includes(region) ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
            <span>{copy.spec.availableRegions}:</span>
            {availableRegions.map((reg) => (
              <Badge key={reg} variant="outline" className="px-1.5 py-0 text-[10px]">
                {reg}
              </Badge>
            ))}
          </div>
        ) : null}

        <p className="flex items-start gap-1.5 pt-1 text-[11px] leading-4 text-muted-foreground">
          <ShieldCheckIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{copy.commerce.disclosureNote}</span>
        </p>
      </CardContent>
    </Card>
  );
}
