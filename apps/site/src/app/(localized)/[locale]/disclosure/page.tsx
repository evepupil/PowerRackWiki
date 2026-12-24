import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TrustPagesView } from "@/views/TrustPagesView";
import { buildTrustPageMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildTrustPageMetadata(locale, "disclosure");
}

export default async function LocalizedDisclosurePage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <TrustPagesView locale={locale} page="disclosure" />;
}
