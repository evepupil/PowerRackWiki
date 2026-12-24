import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { getSiteConfig } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { RootDocument } from "@/views/RootDocument";
import { LOCALIZED_LOCALES, resolveLocalizedLocale } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALIZED_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  const site = getSiteConfig();
  const translator = getTranslator(locale);
  return {
    metadataBase: new URL(site.siteUrl),
    title: {
      default: site.siteName,
      template: `%s | ${site.siteName}`,
    },
    description: translator.t("site.tagline"),
  };
}

export default async function LocalizedLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) {
    notFound();
  }
  return <RootDocument locale={locale}>{children}</RootDocument>;
}
