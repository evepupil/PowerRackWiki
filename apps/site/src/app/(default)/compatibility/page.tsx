import type { Metadata } from "next";

import { buildCompatibilityMetadata, CompatibilityView } from "@/views/CompatibilityView";

export function generateMetadata(): Metadata {
  return buildCompatibilityMetadata("en");
}

export default function DefaultCompatibilityPage() {
  return <CompatibilityView locale="en" />;
}
