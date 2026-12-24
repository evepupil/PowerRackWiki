import type { Metadata } from "next";

import { TrustPagesView } from "@/views/TrustPagesView";
import { buildTrustPageMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildTrustPageMetadata("en", "contact");
}

export default function ContactPage() {
  return <TrustPagesView locale="en" page="contact" />;
}
