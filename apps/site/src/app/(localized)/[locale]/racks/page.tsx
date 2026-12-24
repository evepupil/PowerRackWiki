import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RacksIndexView } from "@/views/RacksIndexView";
import { buildRacksIndexMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildRacksIndexMetadata(locale);
}

export default async function LocalizedRacksPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <RacksIndexView locale={locale} />;
}
