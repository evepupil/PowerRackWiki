import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getGuideBySlug, getGuides } from "@/lib/data";
import { GuideDetailView } from "@/views/GuideDetailView";
import { buildGuideDetailMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getGuides().map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildGuideDetailMetadata(locale, slug);
}

export default async function LocalizedGuideDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  const guide = getGuideBySlug(slug, locale);
  if (guide === undefined) notFound();

  return <GuideDetailView locale={locale} guide={guide} />;
}
