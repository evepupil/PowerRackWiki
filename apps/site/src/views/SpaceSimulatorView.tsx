import type { Metadata } from "next";
import type { Locale } from "@powerrack/catalog";

import { getSpaceSimulatorCopy, SpaceSimulatorWorkbench } from "@/features/space-simulator";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildToolJsonLd } from "@/lib/seo";

export interface SpaceSimulatorViewProps {
  readonly locale: Locale;
}

export function buildSpaceSimulatorMetadata(locale: Locale): Metadata {
  const translator = getTranslator(locale);
  const copy = getSpaceSimulatorCopy(locale);
  return buildPageMetadata({
    locale,
    routePath: "/space-simulator/",
    title: translator.t("space.title"),
    description: copy.subtitle,
  });
}

export function SpaceSimulatorView({ locale }: SpaceSimulatorViewProps) {
  const translator = getTranslator(locale);
  const copy = getSpaceSimulatorCopy(locale);

  const toolJsonLd = buildToolJsonLd(locale, {
    name: translator.t("space.title"),
    description: copy.subtitle,
    routePath: "/space-simulator/",
    featureList: [
      "Real-time 2D top-down and side-elevation SVG engineering blueprints",
      "Plate loading clearance and barbell sleeve pinch detection",
      "Pull-up bar flip/lower headroom modeling",
      "Standing overhead press (1.20x height + bumper radius) collision envelope",
      "Local 1600x1000 PNG blueprint export and Reddit Markdown generator",
    ],
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(locale, [
    { name: translator.t("site.name"), routePath: "/" },
    { name: translator.t("nav.spaceSimulator"), routePath: "/space-simulator/" },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(toolJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <SpaceSimulatorWorkbench locale={locale} />
    </>
  );
}
