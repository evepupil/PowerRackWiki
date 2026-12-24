import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllModels, getBrandBySlug, getModelBySlug, getSeriesById } from "@/lib/data";
import { RackDetailView } from "@/views/RackDetailView";
import { buildRackDetailMetadata } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllModels().map((model) => ({ slug: model.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildRackDetailMetadata("en", slug);
}

export default async function RackDetailPage({ params }: { readonly params: Promise<{ readonly slug: string }> }) {
  const { slug } = await params;
  const model = getModelBySlug(slug);
  if (model === undefined) notFound();
  const brand = getBrandBySlug(model.brand_slug);
  const series = getSeriesById(model.series_id);
  if (brand === undefined || series === undefined) notFound();

  return <RackDetailView locale="en" model={model} brand={brand} series={series} />;
}
