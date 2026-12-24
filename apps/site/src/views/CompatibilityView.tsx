import type { Metadata } from "next";
import type { Locale } from "@powerrack/catalog";

import { CompatibilityWorkbench, getCompatibilityCopy } from "@/features/compatibility";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildToolJsonLd } from "@/lib/seo";

export interface CompatibilityViewProps {
  readonly locale: Locale;
}

export function buildCompatibilityMetadata(locale: Locale): Metadata {
  const translator = getTranslator(locale);
  const copy = getCompatibilityCopy(locale);
  return buildPageMetadata({
    locale,
    routePath: "/compatibility/",
    title: translator.t("compat.title"),
    description: copy.subtitle,
  });
}

export function CompatibilityView({ locale }: CompatibilityViewProps) {
  const translator = getTranslator(locale);
  const copy = getCompatibilityCopy(locale);

  const toolJsonLd = buildToolJsonLd(locale, {
    name: translator.t("compat.title"),
    description: copy.subtitle,
    routePath: "/compatibility/",
    featureList: [
      "Directional millimeter tolerance engine (76.2 mm vs 75.0 mm)",
      "L1 to L4 dual-encoded compatibility grading",
      "UHMW shim thickness calculation",
      "Multi-pin hole spacing drift check (50.8 mm vs 50.0 mm)",
      "Custom rack millimeter and inch comparison mode",
    ],
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(locale, [
    { name: translator.t("site.name"), routePath: "/" },
    { name: translator.t("nav.compatibility"), routePath: "/compatibility/" },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(toolJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <CompatibilityWorkbench locale={locale} />
    </>
  );
}
