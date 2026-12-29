import Link from "next/link";
import { ArrowRightIcon, CompassIcon, LayersIcon } from "lucide-react";
import { formatBrandProductName, type GuideEntry, type Locale } from "@powerrack/catalog";

import { getCatalogCopy, RackVisualPlaceholder } from "@/components/catalog";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { getAttachmentBySlug, getBrandBySlug, getModelBySlug, getSeriesById, getVariantsByModel } from "@/lib/data";
import { formatMsrp, formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface GuideDetailViewProps {
  readonly locale: Locale;
  readonly guide: GuideEntry;
}

const TOOLS_CTA_TITLE: Record<Locale, string> = {
  en: "Verify Your Exact Setup",
  de: "Eigenes Setup direkt prüfen",
  fr: "Vérifiez votre configuration",
  es: "Verifica tu configuración exacta",
  ja: "自分の環境を実寸で検証",
  zh: "用工程工具核验你的具体方案",
};

const RELATED_HEADING: Record<Locale, string> = {
  en: "Referenced Equipment in This Guide",
  de: "Im Ratgeber behandelte Modelle",
  fr: "Équipements cités dans ce guide",
  es: "Equipos analizados en esta guía",
  ja: "本ガイドで参照している製品",
  zh: "本文关联深蹲架与配件",
};

export function GuideDetailView({ locale, guide }: GuideDetailViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);

  const relatedRacks = guide.related_rack_slugs.flatMap((slug) => {
    const model = getModelBySlug(slug);
    if (model === undefined) return [];
    const brand = getBrandBySlug(model.brand_slug);
    const series = getSeriesById(model.series_id);
    if (brand === undefined || series === undefined) return [];
    return [{ model, brand, series, variants: getVariantsByModel(model.slug) }];
  });

  const relatedAttachments = guide.related_attachment_slugs.flatMap((slug) => {
    const attachment = getAttachmentBySlug(slug);
    if (attachment === undefined) return [];
    const brand = getBrandBySlug(attachment.brand_slug);
    return [{ attachment, brand }];
  });

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.guides, routePath: "/guides/" },
    { name: guide.title, routePath: `/guides/${guide.slug}/` },
  ];

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header className="space-y-2.5">
          <Badge variant="outline" className="font-mono text-[11px]">
            {guide.target_intent}
          </Badge>
          <h1 className="max-w-4xl text-[28px] leading-[34px] font-bold tracking-tight text-foreground">
            {guide.title}
          </h1>
          <p className="max-w-3xl text-base leading-[26px] text-muted-foreground">{guide.summary}</p>
        </header>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main Engineering Sections */}
        <article className="space-y-4">
          {guide.sections.map((section, idx) => (
            <Card key={section.heading} className="py-5">
              <CardHeader className="px-5 pb-0">
                <CardTitle className="text-lg leading-6 font-bold text-foreground">
                  <span className="mr-2 font-mono text-sm text-brand tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  {section.heading}
                </CardTitle>
              </CardHeader>
              <CardContent className="mt-2.5 px-5 text-base leading-[26px] text-foreground/90">
                {section.body}
              </CardContent>
            </Card>
          ))}
        </article>

        {/* Right Sticky Engineering Tool Launcher */}
        <aside className="space-y-4 lg:sticky lg:top-[88px]">
          <Card className="py-5">
            <CardHeader className="px-5 pb-0">
              <CardTitle className="text-base font-semibold">{TOOLS_CTA_TITLE[locale]}</CardTitle>
            </CardHeader>
            <CardContent className="mt-3 space-y-2.5 px-5">
              <Button asChild variant="brand" className="w-full justify-between">
                <Link href={translator.path("/compatibility/")}>
                  <span className="inline-flex items-center gap-2">
                    <LayersIcon className="size-4" aria-hidden="true" />
                    <span>{copy.detail.checkCompatibility}</span>
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="default" className="w-full justify-between">
                <Link href={translator.path("/space-simulator/")}>
                  <span className="inline-flex items-center gap-2">
                    <CompassIcon className="size-4" aria-hidden="true" />
                    <span>{copy.detail.simulateInGarage}</span>
                  </span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Referenced Real Equipment */}
      {relatedRacks.length > 0 || relatedAttachments.length > 0 ? (
        <section className="space-y-4 border-t border-border pt-6">
          <h2 className="text-[22px] leading-7 font-bold text-foreground">{RELATED_HEADING[locale]}</h2>

          {relatedRacks.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedRacks.map(({ model, brand, series, variants }) => (
                <Link key={model.slug} href={translator.path(`/racks/${model.slug}/`)} className="group block">
                  <Card className="h-full overflow-hidden py-0 transition-colors group-hover:border-foreground">
                    <div className="p-4">
                      <RackVisualPlaceholder
                        kind="rack"
                        structureType={model.structure_type}
                        imagePublicPath={model.image_public_path}
                        imageAlt={formatBrandProductName(brand.name, model.name)}
                        dimensionTag={`${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm`}
                      />
                      <p className="mt-3 text-xs text-muted-foreground">{brand.name}</p>
                      <h3 className="mt-0.5 line-clamp-2 text-[15px] leading-[22px] font-semibold text-foreground group-hover:underline">
                        {model.name}
                      </h3>
                      <p className="mt-1.5 text-sm font-bold text-foreground tabular-nums">
                        {formatMsrpRange(variants, locale) ?? copy.variants.msrpNotListed}
                      </p>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : null}

          {relatedAttachments.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {relatedAttachments.map(({ attachment, brand }) => (
                <Link
                  key={attachment.slug}
                  href={translator.path(`/attachments/${attachment.slug}/`)}
                  className="group block"
                >
                  <Card className="h-full py-3.5 transition-colors group-hover:border-foreground">
                    <CardContent className="flex items-start justify-between gap-2 px-4">
                      <div className="min-w-0">
                        <p className="text-[11px] text-muted-foreground">
                          {brand?.name ?? attachment.brand_slug} · {copy.attachmentCategories[attachment.category]}
                        </p>
                        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold text-foreground group-hover:underline">
                          {attachment.name}
                        </h3>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-foreground tabular-nums">
                        {formatMsrp(attachment.msrp_cents, attachment.currency, locale) ?? "—"}
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
