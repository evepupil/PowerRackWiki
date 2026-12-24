import type { ReactNode } from "react";
import { LOCALE_REGISTRY, type Locale } from "@powerrack/catalog";

import "@/app/globals.css";
import { SiteShell } from "@/components/shell";

export interface RootDocumentProps {
  readonly locale: Locale;
  readonly children: ReactNode;
}

export function RootDocument({ locale, children }: RootDocumentProps) {
  const config = LOCALE_REGISTRY[locale];

  return (
    <html lang={config.htmlLang} suppressHydrationWarning>
      <body>
        <SiteShell locale={locale}>{children}</SiteShell>
      </body>
    </html>
  );
}
