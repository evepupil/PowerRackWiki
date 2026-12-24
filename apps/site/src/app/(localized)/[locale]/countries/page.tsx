import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CountriesIndexView } from "@/views/CountriesIndexView";
import { buildCountriesIndexMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildCountriesIndexMetadata(locale);
}

export default async function LocalizedCountriesPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <CountriesIndexView locale={locale} />;
}
