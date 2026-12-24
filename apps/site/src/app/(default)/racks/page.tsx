import type { Metadata } from "next";

import { RacksIndexView } from "@/views/RacksIndexView";
import { buildRacksIndexMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildRacksIndexMetadata("en");
}

export default function RacksPage() {
  return <RacksIndexView locale="en" />;
}
