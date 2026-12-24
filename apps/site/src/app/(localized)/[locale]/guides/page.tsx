import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GuidesIndexView } from "@/views/GuidesIndexView";
import { buildGuidesIndexMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildGuidesIndexMetadata(locale);
}

export default async function LocalizedGuidesPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <GuidesIndexView locale={locale} />;
}
