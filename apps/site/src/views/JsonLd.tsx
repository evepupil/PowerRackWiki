import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";

import { getTranslator } from "@/lib/i18n";
import type { BreadcrumbItem } from "@/lib/seo";

export function JsonLd({ data }: { readonly data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export function WikiBreadcrumbs({
  locale,
  items,
}: {
  readonly locale: Locale;
  readonly items: readonly BreadcrumbItem[];
}) {
  const translator = getTranslator(locale);

  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-4 flex flex-wrap items-center gap-1 text-xs leading-4 text-muted-foreground"
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.routePath}-${String(idx)}`} className="inline-flex items-center gap-1">
            {idx > 0 ? <ChevronRightIcon className="size-3.5 shrink-0 opacity-60" aria-hidden="true" /> : null}
            {isLast ? (
              <span className="font-medium text-foreground" aria-current="page">
                {item.name}
              </span>
            ) : (
              <Link href={translator.path(item.routePath)} className="transition-colors hover:text-foreground">
                {item.name}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
