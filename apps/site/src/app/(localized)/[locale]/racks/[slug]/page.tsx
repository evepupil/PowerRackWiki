import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllModels, getBrandBySlug, getModelBySlug, getSeriesById } from "@/lib/data";
import { RackDetailView } from "@/views/RackDetailView";
import { buildRackDetailMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllModels().map((model) => ({ slug: model.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildRackDetailMetadata(locale, slug);
}

export default async function LocalizedRackDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  const model = getModelBySlug(slug);
  if (model === undefined) notFound();
  const brand = getBrandBySlug(model.brand_slug);
  const series = getSeriesById(model.series_id);
  if (brand === undefined || series === undefined) notFound();

  return <RackDetailView locale={locale} model={model} brand={brand} series={series} />;
}
