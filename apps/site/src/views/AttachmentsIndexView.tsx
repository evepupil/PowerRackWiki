import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import { AttachmentCatalogFilter } from "@/components/catalog/AttachmentCatalogFilter";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface AttachmentsIndexViewProps {
  readonly locale: Locale;
}

export function AttachmentsIndexView({ locale }: AttachmentsIndexViewProps) {
  const copy = getCatalogCopy(locale);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.attachments, routePath: "/attachments/" },
  ];

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <header className="mb-3">
        <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
          {copy.common.attachments}
        </h1>
      </header>

      <AttachmentCatalogFilter locale={locale} />
    </div>
  );
}
