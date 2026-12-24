import type { Metadata } from "next";

import { OpenDataView } from "@/views/OpenDataView";
import { buildOpenDataMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildOpenDataMetadata("en");
}

export default function OpenDataPage() {
  return <OpenDataView locale="en" />;
}
