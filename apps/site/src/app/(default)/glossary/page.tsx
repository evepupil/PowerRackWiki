import type { Metadata } from "next";

import { GlossaryView } from "@/views/GlossaryView";
import { buildGlossaryMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildGlossaryMetadata("en");
}

export default function GlossaryPage() {
  return <GlossaryView locale="en" />;
}
