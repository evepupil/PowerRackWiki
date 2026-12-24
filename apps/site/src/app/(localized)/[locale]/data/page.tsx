import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OpenDataView } from "@/views/OpenDataView";
import { buildOpenDataMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildOpenDataMetadata(locale);
}

export default async function LocalizedOpenDataPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <OpenDataView locale={locale} />;
}
