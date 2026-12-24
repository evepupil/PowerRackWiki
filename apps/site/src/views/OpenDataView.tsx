import { DatabaseIcon, DownloadIcon, FileJsonIcon, FileSpreadsheetIcon, FileTextIcon } from "lucide-react";
import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { getCatalogCore } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd, buildDatasetJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface OpenDataViewProps {
  readonly locale: Locale;
}

interface OpenDataCopy {
  readonly title: string;
  readonly intro: string;
  readonly licenseBadge: string;
  readonly noAffiliateBadge: string;
  readonly filesHeading: string;
  readonly download: string;
  readonly schemaHeading: string;
  readonly colField: string;
  readonly colUnit: string;
  readonly colDescription: string;
  readonly updatedLabel: string;
  readonly overridesLabel: string;
  readonly sourcesLabel: string;
}

const OPEN_DATA_COPY: Record<Locale, OpenDataCopy> = {
  en: {
    title: "Open Power Rack & Attachment Specification Dataset",
    intro:
      "Download the complete millimeter-normalized database in CSV and JSON formats. Free to audit, cite, and reuse under the MIT License with zero affiliate links on this page.",
    licenseBadge: "MIT Open License",
    noAffiliateBadge: "Zero Affiliate Links",
    filesHeading: "Direct Static Downloads",
    download: "Download",
    schemaHeading: "Core Millimeter Field Reference",
    colField: "Field",
    colUnit: "Type / Unit",
    colDescription: "Engineering definition",
    updatedLabel: "Snapshot generated",
    overridesLabel: "verified overrides",
    sourcesLabel: "evidence records",
  },
  de: {
    title: "Offener Power-Rack- & Zubehör-Datensatz",
    intro:
      "Lade die vollständige millimeternormierte Datenbank als CSV oder JSON herunter. Frei prüf- und zitierbar unter MIT-Lizenz, ohne Werbe- oder Partnerlinks.",
    licenseBadge: "MIT-Lizenz",
    noAffiliateBadge: "Ohne Partnerlinks",
    filesHeading: "Direkte Downloads",
    download: "Herunterladen",
    schemaHeading: "Kernfelder (Millimeter-Referenz)",
    colField: "Feld",
    colUnit: "Typ / Einheit",
    colDescription: "Technische Bedeutung",
    updatedLabel: "Stand",
    overridesLabel: "geprüfte Messwerte",
    sourcesLabel: "Quellennachweise",
  },
  fr: {
    title: "Jeu de données ouvert — Power Racks & Accessoires",
    intro:
      "Téléchargez la base complète normalisée au millimètre aux formats CSV et JSON. Réutilisation libre sous licence MIT, sans aucun lien affilié sur cette page.",
    licenseBadge: "Licence MIT",
    noAffiliateBadge: "Sans liens affiliés",
    filesHeading: "Téléchargements directs",
    download: "Télécharger",
    schemaHeading: "Référence des champs clés (mm)",
    colField: "Champ",
    colUnit: "Type / Unité",
    colDescription: "Définition technique",
    updatedLabel: "Export généré le",
    overridesLabel: "mesures vérifiées",
    sourcesLabel: "sources enregistrées",
  },
  es: {
    title: "Conjunto de datos abiertos de Power Racks y Accesorios",
    intro:
      "Descarga la base de datos normalizada en milímetros en formato CSV y JSON. Uso libre bajo licencia MIT y sin enlaces de afiliación en esta página.",
    licenseBadge: "Licencia MIT",
    noAffiliateBadge: "Sin enlaces de afiliados",
    filesHeading: "Descargas directas",
    download: "Descargar",
    schemaHeading: "Referencia de campos en milímetros",
    colField: "Campo",
    colUnit: "Tipo / Unidad",
    colDescription: "Definición técnica",
    updatedLabel: "Generado",
    overridesLabel: "comprobaciones",
    sourcesLabel: "fuentes",
  },
  ja: {
    title: "パワーラック・アタッチメント オープンデータセット",
    intro:
      "全モデルの実測ミリ規格・互換性検証データを CSV / JSON 形式で無料公開しています。MIT ライセンスで引用・再配布でき、このページにはアフィリエイトリンクを一切掲載していません。",
    licenseBadge: "MIT ライセンス",
    noAffiliateBadge: "アフィリエイト非掲載",
    filesHeading: "ファイル直接ダウンロード",
    download: "ダウンロード",
    schemaHeading: "主要フィールド仕様（ミリ基準）",
    colField: "フィールド名",
    colUnit: "型 / 単位",
    colDescription: "仕様定義",
    updatedLabel: "データ更新日",
    overridesLabel: "実測互換データ",
    sourcesLabel: "出典レコード",
  },
  zh: {
    title: "深蹲架与配件开放规格数据集",
    intro:
      "直接下载全站毫米归一化 CSV 与 JSON 原始数据包。遵循 MIT 开源协议供社区审计、二次分析与引用，本页严格保持零返佣、零商业外链。",
    licenseBadge: "MIT 开源协议",
    noAffiliateBadge: "零返佣纯净页",
    filesHeading: "静态数据包直链下载",
    download: "直接下载",
    schemaHeading: "核心毫米字段说明",
    colField: "字段名",
    colUnit: "类型 / 单位",
    colDescription: "工程口径定义",
    updatedLabel: "数据快照时间",
    overridesLabel: "条实测覆写",
    sourcesLabel: "条来源留证",
  },
};

const DOWNLOAD_FILES = [
  {
    href: "/data/racks.csv",
    name: "racks.csv",
    format: "CSV",
    icon: FileSpreadsheetIcon,
    desc: "Normalized rack series, models, upright mm cross-sections, hole diameters, spacing, and variant height/depth bounds.",
  },
  {
    href: "/data/attachments.csv",
    name: "attachments.csv",
    format: "CSV",
    icon: FileSpreadsheetIcon,
    desc: "All tracked rack attachments with mount types, pin diameters, multi-pin center spans, target tube sizes, and safety flags.",
  },
  {
    href: "/data/compatibility-overrides.csv",
    name: "compatibility-overrides.csv",
    format: "CSV",
    icon: FileSpreadsheetIcon,
    desc: "Caliper-measured and community-verified cross-brand compatibility overrides with UHMW shim recommendations.",
  },
  {
    href: "/data/sources.csv",
    name: "sources.csv",
    format: "CSV",
    icon: FileSpreadsheetIcon,
    desc: "Source URLs, confidence tiers, verification dates, and recorded manufacturer or caliper excerpts.",
  },
  {
    href: "/data/power-rack-specs.json",
    name: "power-rack-specs.json",
    format: "JSON",
    icon: FileJsonIcon,
    desc: "Complete structured catalog bundle including brands, series, models, variants, attachments, overrides, and derived percentiles.",
  },
  {
    href: "/data/schema.json",
    name: "schema.json",
    format: "JSON Schema",
    icon: DatabaseIcon,
    desc: "Machine-readable JSON Schema defining exact field constraints, millimeter ranges, and tri-state missing metadata.",
  },
  {
    href: "/llms.txt",
    name: "llms.txt",
    format: "TXT",
    icon: FileTextIcon,
    desc: "Concise index of canonical tools, specification routes, and open dataset endpoints for automated documentation readers.",
  },
] as const;

const SCHEMA_FIELDS = [
  {
    field: "tube_front_mm / tube_side_mm",
    unit: "number (mm)",
    desc: "True outer upright cross-section (e.g., 76.2 vs 75.0 vs 80.0 vs 70.0 mm).",
  },
  {
    field: "hole_diameter_mm",
    unit: "number (mm)",
    desc: "Nominal hole diameter in millimeters (e.g., 25.4, 21.0, 17.5, 17.0, 15.875 mm).",
  },
  { field: "hole_clearance_mm", unit: "number (mm)", desc: "Verified machining clearance above nominal diameter." },
  {
    field: "hole_spacing_main_mm",
    unit: "number (mm)",
    desc: "Vertical center-to-center hole pitch (50.8 mm imperial vs 50.0 mm metric).",
  },
  {
    field: "hole_spacing_bench_mm",
    unit: "number | null (mm)",
    desc: "Tighter Westside bench-zone hole pitch (25.4 / 25.0 mm) or null if uniform.",
  },
  {
    field: "pin_center_span_mm",
    unit: "number | null (mm)",
    desc: "Center distance between pins on dual-pin attachments used to compute cumulative drift.",
  },
  {
    field: "recommended_shim_mm",
    unit: "number | null (mm)",
    desc: "Single-side UHMW tape thickness calculated as (Δw - 0.30) / 2.",
  },
  {
    field: "missing_fields",
    unit: "tri-state record",
    desc: "Distinguishes undisclosed, conflicting (with ≥2 sources), and not_applicable fields.",
  },
] as const;

export function OpenDataView({ locale }: OpenDataViewProps) {
  const translator = getTranslator(locale);
  const catalogCopy = getCatalogCopy(locale);
  const copy = OPEN_DATA_COPY[locale];
  const catalog = getCatalogCore();

  const breadcrumbs = [
    { name: catalogCopy.common.home, routePath: "/" },
    { name: catalogCopy.common.openData, routePath: "/data/" },
  ];

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />
      <JsonLd data={buildDatasetJsonLd(locale, catalog)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="l1">{copy.licenseBadge}</Badge>
            <Badge variant="dimension">{copy.noAffiliateBadge}</Badge>
          </div>
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{copy.title}</h1>
          <p className="max-w-3xl text-base leading-[26px] text-muted-foreground">{copy.intro}</p>
        </header>
      </div>

      {/* Dataset Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: catalogCopy.common.brands, val: catalog.brands.length },
          { label: catalogCopy.common.seriesCount, val: catalog.rack_series.length },
          { label: catalogCopy.common.racks, val: catalog.rack_models.length },
          { label: catalogCopy.common.attachments, val: catalog.attachments.length },
          { label: copy.overridesLabel, val: catalog.compatibility_overrides.length },
          { label: copy.sourcesLabel, val: catalog.sources.length },
        ].map((stat) => (
          <Card key={stat.label} className="py-3.5">
            <CardContent className="px-4">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">{String(stat.val)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Direct Static Download Cards */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[22px] leading-7 font-bold text-foreground">{copy.filesHeading}</h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            {copy.updatedLabel}: {translator.formatDate(catalog.generated_at.slice(0, 10))}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DOWNLOAD_FILES.map((file) => {
            const Icon = file.icon;
            return (
              <Card key={file.href} className="flex flex-col justify-between py-4">
                <CardHeader className="px-4 pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <Icon className="size-4 text-brand" aria-hidden="true" />
                      <CardTitle className="font-mono text-sm font-bold">{file.name}</CardTitle>
                    </div>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {file.format}
                    </Badge>
                  </div>
                  <CardDescription className="mt-1.5 text-xs leading-5">{file.desc}</CardDescription>
                </CardHeader>
                <CardContent className="mt-4 px-4">
                  <Button asChild variant="outline" size="sm" className="w-full justify-between">
                    <a href={file.href} download={file.name.endsWith(".txt") ? undefined : file.name}>
                      <span>{copy.download}</span>
                      <DownloadIcon className="size-3.5" aria-hidden="true" />
                    </a>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Schema Fields Reference Table */}
      <Card className="overflow-hidden py-0">
        <CardHeader className="border-b border-border bg-secondary/35 px-4 py-3 sm:px-5">
          <CardTitle className="text-lg leading-6 font-semibold">{copy.schemaHeading}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4 sm:pl-5">{copy.colField}</TableHead>
                <TableHead>{copy.colUnit}</TableHead>
                <TableHead className="pr-4 sm:pr-5">{copy.colDescription}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SCHEMA_FIELDS.map((row) => (
                <TableRow key={row.field}>
                  <TableCell className="pl-4 font-mono text-xs font-semibold text-foreground sm:pl-5">
                    {row.field}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{row.unit}</TableCell>
                  <TableCell className="pr-4 text-xs leading-5 text-foreground sm:pr-5 sm:text-sm">
                    {row.desc}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
