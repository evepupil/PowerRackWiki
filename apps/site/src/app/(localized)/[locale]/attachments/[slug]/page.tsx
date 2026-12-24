import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllAttachments, getAttachmentBySlug, getBrandBySlug } from "@/lib/data";
import { AttachmentDetailView } from "@/views/AttachmentDetailView";
import { buildAttachmentDetailMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllAttachments().map((attachment) => ({ slug: attachment.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildAttachmentDetailMetadata(locale, slug);
}

export default async function LocalizedAttachmentDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  const attachment = getAttachmentBySlug(slug);
  if (attachment === undefined) notFound();
  const brand = getBrandBySlug(attachment.brand_slug);
  if (brand === undefined) notFound();

  return <AttachmentDetailView locale={locale} attachment={attachment} brand={brand} />;
}
