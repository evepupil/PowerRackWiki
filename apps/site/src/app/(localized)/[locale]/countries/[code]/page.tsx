import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CountryCode } from "@powerrack/catalog";

import { getCountriesSummary, getCountrySummaryByCode } from "@/lib/data";
import { CountryDetailView } from "@/views/CountryDetailView";
import { buildCountryDetailMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getCountriesSummary().map((summary) => ({ code: summary.code.toLowerCase() }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly code: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, code } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildCountryDetailMetadata(locale, code);
}

export default async function LocalizedCountryDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly code: string }>;
}) {
  const { locale: rawLocale, code } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  const summary = getCountrySummaryByCode(code.toUpperCase() as CountryCode);
  if (summary === undefined) notFound();

  return <CountryDetailView locale={locale} summary={summary} />;
}
