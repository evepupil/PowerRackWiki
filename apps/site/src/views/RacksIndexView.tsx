import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy, RackCatalogFilter } from "@/components/catalog";
import { getAllBrands, getAllModels, getAllSeries } from "@/lib/data";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface RacksIndexViewProps {
  readonly locale: Locale;
}

const INTRO_BY_LOCALE: Record<Locale, string> = {
  en: "Filter every tracked power rack by true millimeter upright tube size, hole diameter, hole spacing, frame architecture, height, depth, and regional availability.",
  de: "Filtere alle erfassten Power Racks nach exaktem Millimeter-Pfostenprofil, Lochdurchmesser, Lochabstand, Bauform, Höhe, Tiefe und Region.",
  fr: "Filtrez tous les power racks par section réelle en millimètres, diamètre de trou, entraxe, architecture, hauteur, profondeur et région.",
  es: "Filtra todos los power racks por sección real en milímetros, diámetro de orificio, paso, estructura, altura, profundidad y disponibilidad regional.",
  ja: "収録済みの全パワーラックを、支柱の実測ミリサイズ・穴径・穴ピッチ・構造タイプ・高さ・奥行き・地域別に絞り込み比較できます。",
  zh: "按立柱真实毫米管材、孔径、孔距、结构形态、高度、深度与销售大区，0ms 筛选并对比全站收录的每一款深蹲架。",
};

export function RacksIndexView({ locale }: RacksIndexViewProps) {
  const copy = getCatalogCopy(locale);
  const modelsCount = getAllModels().length;
  const seriesCount = getAllSeries().length;
  const brandsCount = getAllBrands().length;

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.racks, routePath: "/racks/" },
  ];

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <header className="mb-6 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{copy.common.racks}</h1>
          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {String(modelsCount)} {copy.common.modelsCount} · {String(seriesCount)} {copy.common.seriesCount} ·{" "}
            {String(brandsCount)} {copy.common.brandsCount}
          </p>
        </div>
        <p className="max-w-3xl text-[15px] leading-[22px] text-muted-foreground">{INTRO_BY_LOCALE[locale]}</p>
      </header>

      <RackCatalogFilter locale={locale} />
    </div>
  );
}
