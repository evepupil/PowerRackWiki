import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { getGlossaryEntries } from "@/lib/data";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface GlossaryViewProps {
  readonly locale: Locale;
}

const INTRO_BY_LOCALE: Record<Locale, string> = {
  en: "Standardized millimeter and imperial definitions for upright steel tubing, pin clearances, hole spacing drift, UHMW liners, and garage overhead clearances.",
  de: "Einheitliche metrische und imperiale Definitionen für Pfostenprofile, Bolzenspiel, Lochabstandsdrift, UHMW-Liner und Deckenfreiheit.",
  fr: "Définitions métriques et impériales des profils de montants, jeux de goupilles, dérives d'entraxe, protections UHMW et dégagements sous plafond.",
  es: "Definiciones métricas e imperiales de postes de acero, holguras de pasador, deriva de paso de orificios, forros UHMW y altura libre.",
  ja: "パワーラック支柱サイズ・ピン径クリアランス・穴ピッチ累積ずれ・UHMWシム・頭上クリアランスなどの技術用語を公英両単位で解説します。",
  zh: "力量器械核心工程术语对照表，涵盖立柱毫米真值、钢材 Gauge、多孔漂移、UHMW 垫片、变径衬套与站姿推举净空，并附公英制例值。",
};

const METRIC_LABEL: Record<Locale, string> = {
  en: "Metric example",
  de: "Metrisches Beispiel",
  fr: "Exemple métrique",
  es: "Ejemplo métrico",
  ja: "メートル法例",
  zh: "公制例值",
};

const IMPERIAL_LABEL: Record<Locale, string> = {
  en: "Imperial example",
  de: "Imperiales Beispiel",
  fr: "Exemple impérial",
  es: "Ejemplo imperial",
  ja: "インチ法例",
  zh: "英制例值",
};

export function GlossaryView({ locale }: GlossaryViewProps) {
  const copy = getCatalogCopy(locale);
  const entries = getGlossaryEntries(locale);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.glossary, routePath: "/glossary/" },
  ];

  return (
    <div className="space-y-6">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header className="space-y-2">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">
            {copy.common.glossary}
          </h1>
          <p className="max-w-3xl text-[15px] leading-[22px] text-muted-foreground">{INTRO_BY_LOCALE[locale]}</p>
        </header>
      </div>

      {/* Quick jump anchor pills */}
      <nav aria-label={copy.common.glossary} className="flex flex-wrap gap-1.5">
        {entries.map((entry) => (
          <a
            key={entry.term_id}
            href={`#${entry.term_id}`}
            className="rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-muted"
          >
            {entry.term}
          </a>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {entries.map((entry) => (
          <Card key={entry.term_id} id={entry.term_id} className="scroll-mt-24 py-5">
            <CardHeader className="px-5 pb-0">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-lg leading-6 font-bold text-foreground">{entry.term}</CardTitle>
                <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
                  #{entry.term_id}
                </Badge>
              </div>
              <p className="mt-1 text-sm font-medium text-foreground/90">{entry.short_definition}</p>
            </CardHeader>
            <CardContent className="mt-2.5 space-y-3 px-5">
              <p className="text-sm leading-6 text-muted-foreground">{entry.engineering_detail}</p>

              {entry.example_metric !== undefined || entry.example_imperial !== undefined ? (
                <dl className="grid grid-cols-1 gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
                  {entry.example_metric !== undefined ? (
                    <div className="rounded-md border border-border bg-secondary/30 p-2.5">
                      <dt className="text-muted-foreground">{METRIC_LABEL[locale]}</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                        {entry.example_metric}
                      </dd>
                    </div>
                  ) : null}
                  {entry.example_imperial !== undefined ? (
                    <div className="rounded-md border border-border bg-secondary/30 p-2.5">
                      <dt className="text-muted-foreground">{IMPERIAL_LABEL[locale]}</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                        {entry.example_imperial}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
