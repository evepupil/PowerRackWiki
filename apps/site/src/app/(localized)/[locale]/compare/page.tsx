import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CompareView } from "@/views/CompareView";
import { buildCompareMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildCompareMetadata(locale);
}

export default async function LocalizedComparePage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <CompareView locale={locale} />;
}
