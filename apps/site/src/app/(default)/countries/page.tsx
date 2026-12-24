import type { Metadata } from "next";

import { CountriesIndexView } from "@/views/CountriesIndexView";
import { buildCountriesIndexMetadata } from "@/views/wiki-metadata";

export function generateMetadata(): Metadata {
  return buildCountriesIndexMetadata("en");
}

export default function CountriesPage() {
  return <CountriesIndexView locale="en" />;
}
