import type { Metadata } from "next";

import { GuidesIndexView } from "@/views/GuidesIndexView";
import { buildGuidesIndexMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildGuidesIndexMetadata("en");
}

export default function GuidesPage() {
  return <GuidesIndexView locale="en" />;
}
