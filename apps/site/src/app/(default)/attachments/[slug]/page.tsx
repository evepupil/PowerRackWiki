import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getAllAttachments, getAttachmentBySlug, getBrandBySlug } from "@/lib/data";
import { AttachmentDetailView } from "@/views/AttachmentDetailView";
import { buildAttachmentDetailMetadata } from "@/views/wiki-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllAttachments().map((attachment) => ({ slug: attachment.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildAttachmentDetailMetadata("en", slug);
}

export default async function AttachmentDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}) {
  const { slug } = await params;
  const attachment = getAttachmentBySlug(slug);
  if (attachment === undefined) notFound();
  const brand = getBrandBySlug(attachment.brand_slug);
  if (brand === undefined) notFound();

  return <AttachmentDetailView locale="en" attachment={attachment} brand={brand} />;
}
