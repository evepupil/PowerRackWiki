import type { Locale } from "@powerrack/catalog";

import { AttachmentCatalogFilter, getCatalogCopy } from "@/components/catalog";
import { getAllAttachments, getAllBrands } from "@/lib/data";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface AttachmentsIndexViewProps {
  readonly locale: Locale;
}

const INTRO_BY_LOCALE: Record<Locale, string> = {
  en: "Browse cross-brand J-cups, spotter arms, safety straps, dip attachments, landmines, weight horns, lever arms, and leg rollers with verified pin diameters and wrap tube clearances.",
  de: "Durchsuche markenübergreifende J-Cups, Spotter-Arme, Sicherheitsgurte, Dip-Barren, Landmines, Gewichtsaufnahmen, Lever Arms und Beinpolster mit geprüften Bolzen- und Profilmaßen.",
  fr: "Parcourez J-cups, bras de sécurité, sangles, stations dips, landmines, épis de rangement, bras de levier et rouleaux avec cotes de goupille vérifiées.",
  es: "Explora J-cups, brazos de seguridad, correas, estaciones de fondos, landmines, soportes de discos, brazos de palanca y rodillos con cotas verificadas.",
  ja: "Jカップ、スポッターアーム、セーフティストラップ、ディップスバー、ランドマイン、プレートストレージ、レバーアーム、レッグローラーを実測ピン径・適合支柱別に検索できます。",
  zh: "按 8 大配件品类、装卡方式、插销毫米真值与适配立柱规格，实时筛选全站收录的跨品牌深蹲架配件。",
};

export function AttachmentsIndexView({ locale }: AttachmentsIndexViewProps) {
  const copy = getCatalogCopy(locale);
  const count = getAllAttachments().length;
  const brandCount = getAllBrands().length;

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.attachments, routePath: "/attachments/" },
  ];

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <header className="mb-6 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">
            {copy.common.attachments}
          </h1>
          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {String(count)} {copy.common.attachmentsCount} · {String(brandCount)} {copy.common.brandsCount}
          </p>
        </div>
        <p className="max-w-3xl text-[15px] leading-[22px] text-muted-foreground">{INTRO_BY_LOCALE[locale]}</p>
      </header>

      <AttachmentCatalogFilter locale={locale} />
    </div>
  );
}
