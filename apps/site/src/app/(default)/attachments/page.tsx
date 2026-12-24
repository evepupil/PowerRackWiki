import type { Metadata } from "next";

import { AttachmentsIndexView } from "@/views/AttachmentsIndexView";
import { buildAttachmentsIndexMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildAttachmentsIndexMetadata("en");
}

export default function AttachmentsPage() {
  return <AttachmentsIndexView locale="en" />;
}
