import type { Metadata } from "next";

import { CompareView } from "@/views/CompareView";
import { buildCompareMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildCompareMetadata("en");
}

export default function ComparePage() {
  return <CompareView locale="en" />;
}
