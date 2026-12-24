import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getCuratedVsByPairSlug, getCuratedVsEntries } from "@/lib/data";
import { CuratedVsView } from "@/views/CuratedVsView";
import { buildCuratedVsMetadata } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getCuratedVsEntries().map((entry) => ({ pair: entry.pair_slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly pair: string }>;
}): Promise<Metadata> {
  const { pair } = await params;
  return buildCuratedVsMetadata("en", pair);
}

export default async function CuratedVsPage({ params }: { readonly params: Promise<{ readonly pair: string }> }) {
  const { pair } = await params;
  const entry = getCuratedVsByPairSlug(pair);
  if (entry === undefined) notFound();

  return <CuratedVsView locale="en" entry={entry} />;
}
