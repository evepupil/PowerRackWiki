import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getGuideBySlug, getGuides } from "@/lib/data";
import { GuideDetailView } from "@/views/GuideDetailView";
import { buildGuideDetailMetadata } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getGuides().map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildGuideDetailMetadata("en", slug);
}

export default async function GuideDetailPage({ params }: { readonly params: Promise<{ readonly slug: string }> }) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (guide === undefined) notFound();

  return <GuideDetailView locale="en" guide={guide} />;
}
