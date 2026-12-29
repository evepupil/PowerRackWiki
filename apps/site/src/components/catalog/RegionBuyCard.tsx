"use client";

import { AlertTriangleIcon, ExternalLinkIcon, ShieldCheckIcon } from "lucide-react";
import { useMemo } from "react";
import { formatBrandProductName, type Brand, type Locale, type Region } from "@powerrack/catalog";
import { REGIONS } from "@powerrack/catalog/locales";
import { buildAffiliateLink, getRegionalRetailers, ORGANIC_LINK_REL } from "@powerrack/rack-core/affiliate";

import { Badge, Button, Card, CardContent, CardHeader, CardTitle, SegmentedControl } from "@/components/ui";
import { formatRegionalPriceRange } from "@/lib/format";
import { useTranslator } from "@/lib/i18n-context";
import { getAllRetailers } from "@/lib/retailers-data";
import { useSitePreferences } from "@/lib/unit-context";

import { getCatalogCopy } from "./catalog-copy";

export interface PriceRangeData {
  readonly minCents: number;
  readonly maxCents: number;
  readonly currency: string;
}

export interface RegionBuyCardProps {
  readonly locale: Locale;
  readonly brand: Brand;
  readonly productName: string;
  readonly productUrl: string;
  readonly priceLabel: string | null;
  readonly priceRangeData?: PriceRangeData | null | undefined;
  readonly verifiedAt: string;
  readonly availableRegions?: readonly Region[] | undefined;
  readonly compact?: boolean | undefined;
}

interface RegionBuyUiCopy {
  readonly shortCta: string;
  readonly crossBorderTag: string;
  readonly crossBorderNotice: (region: Region) => string;
  readonly approxCurrencyNote: (fromCurrency: string) => string;
  readonly shortDisclosure: string;
  readonly shortNoAffiliate: string;
}

const REGION_BUY_UI: Record<Locale, RegionBuyUiCopy> = {
  en: {
    shortCta: "Check price",
    crossBorderTag: "Import / duties",
    crossBorderNotice: (r) => `Not stocked in ${r}; import freight & duties may apply.`,
    approxCurrencyNote: (c) => `Est. from ${c}`,
    shortDisclosure: "Affiliate link · neutral specs",
    shortNoAffiliate: "Direct official link (non-affiliate)",
  },
  de: {
    shortCta: "Preis prüfen",
    crossBorderTag: "Import / Zoll",
    crossBorderNotice: (r) => `Kein Direktvertrieb in ${r}; Zoll/Fracht möglich.`,
    approxCurrencyNote: (c) => `Richtwert aus ${c}`,
    shortDisclosure: "Partnerlink · neutral",
    shortNoAffiliate: "Direkter Herstellerlink (kein Affiliate)",
  },
  fr: {
    shortCta: "Voir le prix",
    crossBorderTag: "Import / douane",
    crossBorderNotice: (r) => `Non stocké en ${r} ; port et douane possibles.`,
    approxCurrencyNote: (c) => `Est. depuis ${c}`,
    shortDisclosure: "Lien affilié · neutre",
    shortNoAffiliate: "Lien officiel direct (non affilié)",
  },
  es: {
    shortCta: "Ver precio",
    crossBorderTag: "Importación",
    crossBorderNotice: (r) => `Sin stock en ${r}; posibles gastos de importación.`,
    approxCurrencyNote: (c) => `Est. desde ${c}`,
    shortDisclosure: "Enlace afiliado · neutral",
    shortNoAffiliate: "Enlace oficial directo (no afiliado)",
  },
  ja: {
    shortCta: "価格を確認",
    crossBorderTag: "海外発送・関税注意",
    crossBorderNotice: (r) => `${r} 在庫未確認。送料・関税に注意。`,
    approxCurrencyNote: (c) => `${c} 換算参考`,
    shortDisclosure: "紹介リンク・中立表記",
    shortNoAffiliate: "公式直リンク（非アフィリエイト）",
  },
  zh: {
    shortCta: "查价",
    crossBorderTag: "跨境含税运风险",
    crossBorderNotice: (r) => `${r} 暂无本地直售，直邮可能含关税运费。`,
    approxCurrencyNote: (c) => `按 ${c} 折算`,
    shortDisclosure: "联盟外链 · 参数中立",
    shortNoAffiliate: "官网直链（非联盟）",
  },
};

export function RegionBuyCard({
  locale,
  brand,
  productName,
  productUrl,
  priceLabel,
  priceRangeData,
  verifiedAt,
  availableRegions,
  compact = false,
}: RegionBuyCardProps) {
  const { region, setRegion } = useSitePreferences();
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const ui = REGION_BUY_UI[locale];

  const allRetailers = getAllRetailers();

  const channels = useMemo(() => {
    const raw = getRegionalRetailers({
      region,
      locale,
      retailers: allRetailers,
      brandSlug: brand.slug,
      productUrl,
      searchQuery: formatBrandProductName(brand.name, productName),
      ...(availableRegions !== undefined ? { availableRegions } : {}),
      isCommercialAffiliate: brand.has_affiliate,
    });

    const seenUrls = new Set<string>();
    return raw.filter((channel) => {
      if (seenUrls.has(channel.link.url)) {
        return false;
      }
      seenUrls.add(channel.link.url);
      return true;
    });
  }, [
    allRetailers,
    availableRegions,
    brand.has_affiliate,
    brand.name,
    brand.slug,
    locale,
    productName,
    productUrl,
    region,
  ]);

  const directOfficialLink = useMemo(
    () =>
      buildAffiliateLink({
        productUrl,
        region,
        retailers: allRetailers,
        brandSlug: brand.slug,
        isCommercialAffiliate: brand.has_affiliate,
      }),
    [allRetailers, brand.has_affiliate, brand.slug, productUrl, region],
  );

  const regionalPrice = useMemo(() => {
    if (priceRangeData !== undefined && priceRangeData !== null) {
      return formatRegionalPriceRange(
        priceRangeData.minCents,
        priceRangeData.maxCents,
        priceRangeData.currency,
        region,
        locale,
      );
    }
    return null;
  }, [locale, priceRangeData, region]);

  const displayedPrice = regionalPrice?.formatted ?? priceLabel ?? copy.variants.msrpNotListed;
  const isCrossBorderRegion = availableRegions !== undefined && !availableRegions.includes(region);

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
          <div className="min-w-0">
            <span className="text-xs text-muted-foreground">{copy.commerce.officialMsrp}</span>
            <p className="text-xl leading-7 font-bold text-foreground tabular-nums">{displayedPrice}</p>
            {regionalPrice?.isConverted === true ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {ui.approxCurrencyNote(regionalPrice.sourceCurrency)} ({regionalPrice.originalFormatted})
              </p>
            ) : null}
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {copy.commerce.verifiedDate}: {translator.formatDate(verifiedAt)}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5 px-5 pt-3">
        {isCrossBorderRegion ? (
          <div
            role="note"
            className="flex items-start gap-2 rounded-xl border border-status-warn-stroke/60 bg-status-warn-bg/50 px-3 py-2 text-xs leading-4 text-status-warn-fg"
          >
            <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{ui.crossBorderNotice(region)}</span>
          </div>
        ) : null}

        {!brand.has_affiliate ? (
          <>
            <p className="rounded-xl border border-border bg-secondary/45 px-3 py-2 text-xs leading-4 text-muted-foreground">
              {ui.shortNoAffiliate}
            </p>
            <Button asChild variant="default" className="h-10 w-full justify-between gap-2 rounded-xl">
              <a href={directOfficialLink.originalUrl} target="_blank" rel={ORGANIC_LINK_REL}>
                <span className="min-w-0 truncate">{copy.commerce.visitOfficial}</span>
                <ExternalLinkIcon className="size-4 shrink-0" aria-hidden="true" />
              </a>
            </Button>
          </>
        ) : primaryChannels.length > 0 ? (
          primaryChannels.map((channel, index) => (
            <Button
              key={channel.retailer.id}
              asChild
              variant={index === 0 && !channel.isCrossBorder ? "default" : "outline"}
              className="h-10 w-full justify-between gap-2 rounded-xl px-3.5"
            >
              <a href={channel.link.url} target="_blank" rel={channel.link.rel}>
                <span className="min-w-0 truncate font-semibold">{channel.retailer.name}</span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs opacity-85">
                  <span>{channel.isCrossBorder ? ui.crossBorderTag : ui.shortCta}</span>
                  <ExternalLinkIcon className="size-3.5 shrink-0" aria-hidden="true" />
                </span>
              </a>
            </Button>
          ))
        ) : (
          <Button
            asChild
            variant={isCrossBorderRegion ? "outline" : "default"}
            className="h-10 w-full justify-between gap-2 rounded-xl px-3.5"
          >
            <a href={directOfficialLink.url} target="_blank" rel={directOfficialLink.rel}>
              <span className="min-w-0 truncate font-semibold">{brand.name}</span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs opacity-85">
                <span>{isCrossBorderRegion ? ui.crossBorderTag : ui.shortCta}</span>
                <ExternalLinkIcon className="size-3.5 shrink-0" aria-hidden="true" />
              </span>
            </a>
          </Button>
        )}

        {isCrossBorderRegion && availableRegions !== undefined ? (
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
          <span>{ui.shortDisclosure}</span>
        </p>
      </CardContent>
    </Card>
  );
}
