import type { Metadata } from "next";

import { buildSpaceSimulatorMetadata, SpaceSimulatorView } from "@/views/SpaceSimulatorView";

export function generateMetadata(): Metadata {
  return buildSpaceSimulatorMetadata("en");
}

export default function DefaultSpaceSimulatorPage() {
  return <SpaceSimulatorView locale="en" />;
}
