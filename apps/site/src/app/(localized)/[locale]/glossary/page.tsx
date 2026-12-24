import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GlossaryView } from "@/views/GlossaryView";
import { buildGlossaryMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildGlossaryMetadata(locale);
}

export default async function LocalizedGlossaryPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <GlossaryView locale={locale} />;
}
