import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CountryCode } from "@powerrack/catalog";

import { getCountriesSummary, getCountrySummaryByCode } from "@/lib/data";
import { CountryDetailView } from "@/views/CountryDetailView";
import { buildCountryDetailMetadata } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getCountriesSummary().map((summary) => ({ code: summary.code.toLowerCase() }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  return buildCountryDetailMetadata("en", code);
}

export default async function CountryDetailPage({ params }: { readonly params: Promise<{ readonly code: string }> }) {
  const { code } = await params;
  const summary = getCountrySummaryByCode(code.toUpperCase() as CountryCode);
  if (summary === undefined) notFound();

  return <CountryDetailView locale="en" summary={summary} />;
}
