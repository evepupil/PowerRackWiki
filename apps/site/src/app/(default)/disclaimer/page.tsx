import type { Metadata } from "next";

import { TrustPagesView } from "@/views/TrustPagesView";
import { buildTrustPageMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildTrustPageMetadata("en", "disclaimer");
}

export default function DisclaimerPage() {
  return <TrustPagesView locale="en" page="disclaimer" />;
}
