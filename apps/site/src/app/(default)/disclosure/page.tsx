import type { Metadata } from "next";

import { TrustPagesView } from "@/views/TrustPagesView";
import { buildTrustPageMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildTrustPageMetadata("en", "disclosure");
}

export default function DisclosurePage() {
  return <TrustPagesView locale="en" page="disclosure" />;
}
