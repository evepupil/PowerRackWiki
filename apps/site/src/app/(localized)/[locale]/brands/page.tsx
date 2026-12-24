import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BrandsIndexView } from "@/views/BrandsIndexView";
import { buildBrandsIndexMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildBrandsIndexMetadata(locale);
}

export default async function LocalizedBrandsPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <BrandsIndexView locale={locale} />;
}
