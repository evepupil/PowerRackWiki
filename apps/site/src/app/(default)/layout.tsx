import type { Metadata } from "next";
import type { ReactNode } from "react";

import { getSiteConfig } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { RootDocument } from "@/views/RootDocument";

export function generateMetadata(): Metadata {
  const site = getSiteConfig();
  const translator = getTranslator("en");
  return {
    metadataBase: new URL(site.siteUrl),
    title: {
      default: site.siteName,
      template: `%s | ${site.siteName}`,
    },
    description: translator.t("site.tagline"),
  };
}

export default function DefaultLocaleLayout({ children }: { readonly children: ReactNode }) {
  return <RootDocument locale="en">{children}</RootDocument>;
}
