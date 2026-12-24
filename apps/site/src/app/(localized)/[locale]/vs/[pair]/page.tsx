import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getCuratedVsByPairSlug, getCuratedVsEntries } from "@/lib/data";
import { CuratedVsView } from "@/views/CuratedVsView";
import { buildCuratedVsMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getCuratedVsEntries().map((entry) => ({ pair: entry.pair_slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly pair: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, pair } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildCuratedVsMetadata(locale, pair);
}

export default async function LocalizedCuratedVsPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly pair: string }>;
}) {
  const { locale: rawLocale, pair } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  const entry = getCuratedVsByPairSlug(pair);
  if (entry === undefined) notFound();

  return <CuratedVsView locale={locale} entry={entry} />;
}
