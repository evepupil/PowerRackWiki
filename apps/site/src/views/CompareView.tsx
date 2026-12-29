import Link from "next/link";
import type { CuratedVsEntry, Locale } from "@powerrack/catalog";

import { getCatalogCopy, ProductTile, resolveProductImage } from "@/components/catalog";
import { DynamicCompareClient } from "@/components/catalog/DynamicCompareClient";
import { getAllAttachments, getAllModels, getCuratedVsEntries } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface CompareViewProps {
  readonly locale: Locale;
}

export function CompareView({ locale }: CompareViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const curated = getCuratedVsEntries();
  const rackCurated = curated.filter((entry) => entry.entity_type === "rack_model");
  const attachmentCurated = curated.filter((entry) => entry.entity_type === "attachment");
  const modelMap = new Map(getAllModels().map((m) => [m.slug, m]));
  const attachmentMap = new Map(getAllAttachments().map((a) => [a.slug, a]));

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.compare, routePath: "/compare/" },
  ];

  const renderMatchupCard = (entry: CuratedVsEntry) => {
    const isRack = entry.entity_type === "rack_model";
    const leftEntity = isRack ? modelMap.get(entry.left_slug) : attachmentMap.get(entry.left_slug);
    const rightEntity = isRack ? modelMap.get(entry.right_slug) : attachmentMap.get(entry.right_slug);
    const leftModel = isRack ? modelMap.get(entry.left_slug) : undefined;
    const rightModel = isRack ? modelMap.get(entry.right_slug) : undefined;
    const leftAtt = !isRack ? attachmentMap.get(entry.left_slug) : undefined;
    const rightAtt = !isRack ? attachmentMap.get(entry.right_slug) : undefined;

    return (
      <Link
        key={entry.pair_slug}
        href={translator.path(`/vs/${entry.pair_slug}/`)}
        className="group flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/60"
      >
        <div className="relative flex shrink-0 items-center gap-1">
          <ProductTile
            image={resolveProductImage(leftEntity)}
            useThumb
            fit="contain"
            alt=""
            fallbackKind={isRack ? "rack" : "attachment"}
            fallbackStructureType={leftModel?.structure_type}
            fallbackAttachmentCategory={leftAtt?.category}
            className="size-14 rounded-lg ring-1 ring-border/70"
            imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.05]"
          />
          <span className="z-10 -mx-2.5 grid size-5 place-items-center rounded-full border border-border bg-card text-[10px] font-bold text-muted-foreground uppercase shadow-xs">
            vs
          </span>
          <ProductTile
            image={resolveProductImage(rightEntity)}
            useThumb
            fit="contain"
            alt=""
            fallbackKind={isRack ? "rack" : "attachment"}
            fallbackStructureType={rightModel?.structure_type}
            fallbackAttachmentCategory={rightAtt?.category}
            className="size-14 rounded-lg ring-1 ring-border/70"
            imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.05]"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="line-clamp-1 text-[15px] leading-5 font-semibold text-foreground group-hover:underline group-hover:underline-offset-2">
            {entry.title}
          </h4>
          <p className="mt-1 line-clamp-2 text-xs leading-4 text-muted-foreground">{entry.highlight_reason}</p>
        </div>
      </Link>
    );
  };

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header>
          <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
            {copy.compare.title}
          </h1>
        </header>
      </div>

      <DynamicCompareClient locale={locale} />

      {curated.length > 0 ? (
        <section className="space-y-6">
          <h2 className="font-heading text-xl font-semibold text-foreground md:text-[22px] tabular-nums">
            {copy.compare.curatedMatchups} ({String(curated.length)})
          </h2>

          {rackCurated.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase tabular-nums">
                {copy.common.racks} ({String(rackCurated.length)})
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {rackCurated.map(renderMatchupCard)}
              </div>
            </div>
          ) : null}

          {attachmentCurated.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase tabular-nums">
                {copy.common.attachments} ({String(attachmentCurated.length)})
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {attachmentCurated.map(renderMatchupCard)}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
