import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_LOCALE, isSupportedLocale, LOCALES, type Locale } from "@powerrack/catalog";

import { buildHomeMetadata, HomeView } from "@/views/HomeView";

type LocalizedPageProps = {
  readonly params: Promise<{ readonly locale: string }>;
};

export function generateStaticParams(): { locale: Locale }[] {
  return LOCALES.filter((code) => code !== DEFAULT_LOCALE).map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LocalizedPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === DEFAULT_LOCALE) {
    return buildHomeMetadata(DEFAULT_LOCALE);
  }
  return buildHomeMetadata(locale);
}

export default async function LocalizedHomePage({ params }: LocalizedPageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === DEFAULT_LOCALE) {
    notFound();
  }
  return <HomeView locale={locale} />;
}
