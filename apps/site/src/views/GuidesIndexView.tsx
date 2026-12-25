import Link from "next/link";
import { ArrowRightIcon, BookOpenIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import { Badge, Card, CardContent } from "@/components/ui";
import { getGuides } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface GuidesIndexViewProps {
  readonly locale: Locale;
}

const INTRO_BY_LOCALE: Record<Locale, string> = {
  en: "Engineering guides covering 75mm vs 76.2mm cross-brand tolerance, 8-foot garage ceiling planning, European metric ecosystems, pin adapter safety, and rack depth geometry.",
  de: "Technische Ratgeber zu 75-mm- vs. 76,2-mm-Toleranzen, Garagen-Deckenhöhe, europäischen Metrik-Standards, Bolzenadaptern und Rack-Tiefe.",
  fr: "Guides techniques sur les tolérances 75 mm vs 76,2 mm, la hauteur sous plafond, les standards métriques européens, les bagues d'adaptation et la profondeur.",
  es: "Guías técnicas sobre tolerancias de 75 mm frente a 76,2 mm, altura de garaje, estándares métricos europeos, adaptadores de pasador y profundidad.",
  ja: "75mm対76.2mmの互換公差、ガレージ天井高の計算、欧州メトリック規格、ピン径変換スリーブ、ラック奥行きの選び方を解説する技術ガイドです。",
  zh: "面向真实选购与装机痛点的工程指南：真 76.2mm 与公制 75mm 公差、8 英尺车库净高、欧系公制生态、孔径变径安全与深蹲架深度取舍。",
};

const READ_LABEL: Record<Locale, string> = {
  en: "Read guide",
  de: "Ratgeber lesen",
  fr: "Lire le guide",
  es: "Leer guía",
  ja: "ガイドを読む",
  zh: "阅读指南",
};

export function GuidesIndexView({ locale }: GuidesIndexViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const guides = getGuides(locale);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.guides, routePath: "/guides/" },
  ];

  return (
    <div>
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <WikiBreadcrumbs locale={locale} items={breadcrumbs} />

      <header className="mb-6 space-y-2">
        <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{copy.common.guides}</h1>
        <p className="max-w-3xl text-[15px] leading-[22px] text-muted-foreground">{INTRO_BY_LOCALE[locale]}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {guides.map((guide) => (
          <Link key={guide.slug} href={translator.path(`/guides/${guide.slug}/`)} className="group block">
            <Card className="flex h-full flex-col justify-between py-5 transition-colors group-hover:border-foreground">
              <CardContent className="space-y-3 px-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {guide.target_intent}
                  </Badge>
                  <BookOpenIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                </div>

                <h2 className="text-lg leading-6 font-bold text-foreground group-hover:underline">{guide.title}</h2>
                <p className="text-sm leading-6 text-muted-foreground">{guide.summary}</p>
              </CardContent>

              <div className="mt-4 flex items-center justify-between border-t border-border px-5 pt-3 text-xs">
                <span className="text-muted-foreground tabular-nums">
                  {String(guide.related_rack_slugs.length)} {copy.common.racks} ·{" "}
                  {String(guide.related_attachment_slugs.length)} {copy.common.attachments}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-brand">
                  <span>{READ_LABEL[locale]}</span>
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
