import type { Metadata } from "next";

import { buildHomeMetadata, HomeView } from "@/views/HomeView";

export function generateMetadata(): Metadata {
  return buildHomeMetadata("en");
}

export default function DefaultHomePage() {
  return <HomeView locale="en" />;
}
