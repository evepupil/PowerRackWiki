import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import { RackCatalogFilter } from "@/components/catalog/RackCatalogFilter";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface RacksIndexViewProps {
  readonly locale: Locale;
}

export function RacksIndexView({ locale }: RacksIndexViewProps) {
  const copy = getCatalogCopy(locale);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.racks, routePath: "/racks/" },
  ];

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <header className="mb-3">
        <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
          {copy.common.racks}
        </h1>
      </header>

      <RackCatalogFilter locale={locale} />
    </div>
  );
}
