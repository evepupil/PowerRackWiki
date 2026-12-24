import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllBrands, getBrandBySlug } from "@/lib/data";
import { BrandDetailView } from "@/views/BrandDetailView";
import { buildBrandDetailMetadata } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllBrands().map((brand) => ({ slug: brand.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildBrandDetailMetadata("en", slug);
}

export default async function BrandDetailPage({ params }: { readonly params: Promise<{ readonly slug: string }> }) {
  const { slug } = await params;
  const brand = getBrandBySlug(slug);
  if (brand === undefined) notFound();

  return <BrandDetailView locale="en" brand={brand} />;
}
