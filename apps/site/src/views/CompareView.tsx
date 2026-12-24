import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";

import { DynamicCompareClient, getCatalogCopy } from "@/components/catalog";
import { Badge, Card, CardContent } from "@/components/ui";
import { getCuratedVsEntries } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface CompareViewProps {
  readonly locale: Locale;
}

export function CompareView({ locale }: CompareViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const curated = getCuratedVsEntries().slice(0, 12);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.compare, routePath: "/compare/" },
  ];

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header className="space-y-2">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{copy.compare.title}</h1>
          <p className="max-w-3xl text-[15px] leading-[22px] text-muted-foreground">{copy.compare.subtitle}</p>
        </header>
      </div>

      <DynamicCompareClient locale={locale} />

      {curated.length > 0 ? (
        <section className="space-y-3.5">
          <h2 className="text-[22px] leading-7 font-bold text-foreground">{copy.compare.curatedMatchups}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {curated.map((entry) => (
              <Link key={entry.pair_slug} href={translator.path(`/vs/${entry.pair_slug}/`)} className="group block">
                <Card className="h-full py-4 transition-colors group-hover:border-foreground">
                  <CardContent className="flex h-full flex-col justify-between gap-2.5 px-4">
                    <div className="space-y-1.5">
                      <Badge variant="outline" className="text-[10px]">
                        {entry.entity_type === "rack_model" ? copy.common.racks : copy.common.attachments}
                      </Badge>
                      <h3 className="line-clamp-2 text-[15px] leading-[22px] font-semibold text-foreground group-hover:underline">
                        {entry.title}
                      </h3>
                      <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{entry.highlight_reason}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                      <span>{copy.common.viewSpecs}</span>
                      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                    </span>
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
