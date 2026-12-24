import type { Metadata } from "next";

import { BrandsIndexView } from "@/views/BrandsIndexView";
import { buildBrandsIndexMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildBrandsIndexMetadata("en");
}

export default function BrandsPage() {
  return <BrandsIndexView locale="en" />;
}
