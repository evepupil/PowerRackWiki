import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllBrands, getBrandBySlug } from "@/lib/data";
import { BrandDetailView } from "@/views/BrandDetailView";
import { buildBrandDetailMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllBrands().map((brand) => ({ slug: brand.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildBrandDetailMetadata(locale, slug);
}

export default async function LocalizedBrandDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  const brand = getBrandBySlug(slug);
  if (brand === undefined) notFound();

  return <BrandDetailView locale={locale} brand={brand} />;
}
