import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AttachmentsIndexView } from "@/views/AttachmentsIndexView";
import { buildAttachmentsIndexMetadata, resolveLocalizedLocale } from "@/views/wiki-metadata";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale) ?? "de";
  return buildAttachmentsIndexMetadata(locale);
}

export default async function LocalizedAttachmentsPage({
  params,
}: {
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocalizedLocale(rawLocale);
  if (locale === null) notFound();
  return <AttachmentsIndexView locale={locale} />;
}
