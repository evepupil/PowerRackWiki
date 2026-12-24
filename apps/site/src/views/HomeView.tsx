import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, DatabaseIcon, Globe2Icon, Grid2x2CheckIcon, RulerIcon, ScaleIcon } from "lucide-react";
import type { CountryCode, Locale } from "@powerrack/catalog";
import { ROOM_PRESET_IDS } from "@powerrack/rack-core";

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { HomeRackQuickSelect } from "@/features/compatibility";
import { getSpaceSimulatorCopy } from "@/features/space-simulator";
import {
  getAllAttachments,
  getAllBrands,
  getAllCompatibilityOverrides,
  getAllModels,
  getAllSeries,
  getCountriesSummary,
  getCuratedVsEntries,
} from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildPageMetadata, buildWebsiteJsonLd } from "@/lib/seo";

export interface HomeViewProps {
  readonly locale: Locale;
}

interface HomeCopy {
  readonly heroKicker: string;
  readonly heroTitle: string;
  readonly heroSubtitle: string;
  readonly compatCardTitle: string;
  readonly compatCardDesc: string;
  readonly compatDiffLink: string;
  readonly spaceCardTitle: string;
  readonly spaceCardDesc: string;
  readonly spaceOpenButton: string;
  readonly ecosystemsHeading: string;
  readonly ecosystemsDesc: string;
  readonly browseAllRacks: string;
  readonly vsHeading: string;
  readonly vsDesc: string;
  readonly compareBuilderLink: string;
  readonly brandsCountriesHeading: string;
  readonly brandsCountriesDesc: string;
  readonly allBrandsLink: string;
  readonly allCountriesLink: string;
  readonly openDataHeading: string;
  readonly openDataDesc: string;
  readonly openDataCta: string;
  readonly seriesUnit: string;
  readonly modelsUnit: string;
  readonly attachmentsUnit: string;
  readonly overridesUnit: string;
  readonly countryNames: Partial<Record<CountryCode, string>>;
  readonly ecosystems: readonly {
    readonly id: string;
    readonly title: string;
    readonly specBadge: string;
    readonly note: string;
    readonly sampleSeriesId: string;
  }[];
}

const HOME_COPY: Record<Locale, HomeCopy> = {
  en: {
    heroKicker: "MILLIMETER-ACCURATE ENGINEERING REFERENCE",
    heroTitle: "Power Rack Compatibility & 2D Garage Space Tools",
    heroSubtitle:
      'Check cross-brand upright tolerances (76.2 mm vs 75.0 mm, 1" vs 5/8") and simulate 2D garage clearance before you buy.',
    compatCardTitle: "Cross-Brand Attachment Compatibility Matrix",
    compatCardDesc:
      "Pick your upright series to filter 150 attachments across L1–L4 tolerances with UHMW shim thicknesses.",
    compatDiffLink: "Compare Rack A vs B",
    spaceCardTitle: "2D Garage & Basement Space Simulator",
    spaceCardDesc:
      "Jump straight into a preset room to check plate loading, sleeve pinch, pull-up headroom, and standing OHP.",
    spaceOpenButton: "Open Custom 2D Blueprint",
    ecosystemsHeading: "Browse by True Millimeter Upright Ecosystem",
    ecosystemsDesc:
      'Nominal "3×3" labels hide real 76.2 mm imperial vs 75.0 mm metric differences. Explore by actual steel tube spec.',
    browseAllRacks: "Browse All 90 Racks",
    vsHeading: "Popular Head-to-Head Tolerance Showdowns",
    vsDesc: "Side-by-side directional interchange checks on the most debated home gym matchups.",
    compareBuilderLink: "Custom Compare Table",
    brandsCountriesHeading: "12 Brands by Origin Country & Measurement Ecosystem",
    brandsCountriesDesc: "Explore US, German, Swedish, Canadian, and Australian rack ecosystems.",
    allBrandsLink: "All Brands",
    allCountriesLink: "Countries Index",
    openDataHeading: "Open Power Rack Specification Dataset",
    openDataDesc:
      "Free, ad-free CSV & JSON exports of normalized upright tolerances, rack dimensions, and caliper-verified overrides.",
    openDataCta: "Download Open Data (/data)",
    seriesUnit: "series",
    modelsUnit: "racks",
    attachmentsUnit: "attachments",
    overridesUnit: "verified overrides",
    countryNames: {
      US: "United States",
      DE: "Germany",
      SE: "Sweden",
      CA: "Canada",
      AU: "Australia",
      GB: "United Kingdom",
      JP: "Japan",
      CN: "China",
      IT: "Italy",
      NL: "Netherlands",
      FR: "France",
    },
    ecosystems: [
      {
        id: "true-3x3",
        title: 'True 3"×3" Imperial',
        specBadge: "76.2 × 76.2 mm",
        note: "Rogue Monster / Monster Lite, BoS Hydra & Manticore, PRx Profile PRO.",
        sampleSeriesId: "rogue-monster",
      },
      {
        id: "metric-75",
        title: "Metric 75×75 mm",
        specBadge: "75.0 × 75.0 mm",
        note: "REP PR-5000 / PR-4000, Titan X-3 / TITAN, Strength Shop Riot 75.",
        sampleSeriesId: "rep-pr-5000",
      },
      {
        id: "german-80",
        title: "German 80×80 mm",
        specBadge: "80.0 × 80.0 mm · 21 mm",
        note: "ATX 800 Series & Eleiko XF 80 heavy European commercial frames.",
        sampleSeriesId: "atx-800-series",
      },
      {
        id: "swedish-70",
        title: "Swedish / EU 70×70 mm",
        specBadge: "70.0 × 70.0 mm · 16 mm",
        note: "Eleiko Prestera & ATX 700 Series compact metric steel ecosystems.",
        sampleSeriesId: "eleiko-prestera-powder",
      },
      {
        id: "2x3-2x2",
        title: '2"×3" & 2"×2" Frames',
        specBadge: "50.8 × 76.2 / 50.8 mm",
        note: "Rogue Infinity, Titan T-3 / T-2, REP PR-1100, Major Fitness & Mikolo.",
        sampleSeriesId: "rogue-infinity",
      },
    ],
  },
  de: {
    heroKicker: "MILLIMETERGENAUE TECHNISCHE DATENBANK",
    heroTitle: "Power-Rack Kompatibilitäts-Matrix & 2D Raum-Simulator",
    heroSubtitle:
      'Prüfe echte Pfostenmaße (76,2 mm vs 75,0 mm, 1" vs 5/8") und simuliere Garagen- und Kellerfreiräume in 2D.',
    compatCardTitle: "Markenübergreifende Zubehör-Matrix",
    compatCardDesc:
      "Wähle deine Pfostenserie und filtere 150 Zubehörteile nach L1–L4 Toleranz inklusive UHMW-Empfehlung.",
    compatDiffLink: "Rack A vs B vergleichen",
    spaceCardTitle: "2D Garagen- & Keller-Raumsimulator",
    spaceCardDesc:
      "Starte direkt mit einer Raum-Vorlage für Scheiben-Abstand, Klimmzug-Kopffreiheit und stehendes OHP.",
    spaceOpenButton: "Eigenen 2D Bauplan öffnen",
    ecosystemsHeading: "Nach echtem Millimeter-Pfostenmaß entdecken",
    ecosystemsDesc: 'Hinter "3×3" verbergen sich echte 76,2 mm US-Zoll vs 75,0 mm metrische Systeme.',
    browseAllRacks: "Alle 90 Racks ansehen",
    vsHeading: "Beliebte Kopf-an-Kopf Toleranzvergleiche",
    vsDesc: "Richtungsabhängige Tausch-Analysen der gefragtesten Power-Rack-Duelle.",
    compareBuilderLink: "Vergleichstabelle öffnen",
    brandsCountriesHeading: "12 Marken nach Herkunftsland & Maßsystem",
    brandsCountriesDesc: "US-, deutsche, schwedische, kanadische und australische Ökosysteme im Überblick.",
    allBrandsLink: "Alle Marken",
    allCountriesLink: "Länderübersicht",
    openDataHeading: "Offener Power-Rack-Spezifikationsdatensatz",
    openDataDesc: "Kostenlose CSV- und JSON-Exporte normalisierter Pfostentoleranzen und Messschieber-Prüfungen.",
    openDataCta: "Offene Daten laden (/data)",
    seriesUnit: "Serien",
    modelsUnit: "Racks",
    attachmentsUnit: "Zubehör",
    overridesUnit: "verifizierte Prüfungen",
    countryNames: {
      US: "USA",
      DE: "Deutschland",
      SE: "Schweden",
      CA: "Kanada",
      AU: "Australien",
      GB: "Vereinigtes Königreich",
      JP: "Japan",
      CN: "China",
      IT: "Italien",
      NL: "Niederlande",
      FR: "Frankreich",
    },
    ecosystems: [
      {
        id: "true-3x3",
        title: 'Echte 3"×3" Imperial',
        specBadge: "76,2 × 76,2 mm",
        note: "Rogue Monster / Monster Lite, BoS Hydra & Manticore, PRx Profile PRO.",
        sampleSeriesId: "rogue-monster",
      },
      {
        id: "metric-75",
        title: "Metrisch 75×75 mm",
        specBadge: "75,0 × 75,0 mm",
        note: "REP PR-5000 / PR-4000, Titan X-3 / TITAN, Strength Shop Riot 75.",
        sampleSeriesId: "rep-pr-5000",
      },
      {
        id: "german-80",
        title: "Deutsch 80×80 mm",
        specBadge: "80,0 × 80,0 mm · 21 mm",
        note: "ATX 800 Serie & Eleiko XF 80 europäische Studio-Systeme.",
        sampleSeriesId: "atx-800-series",
      },
      {
        id: "swedish-70",
        title: "Schwedisch 70×70 mm",
        specBadge: "70,0 × 70,0 mm · 16 mm",
        note: "Eleiko Prestera & ATX 700 Serie kompakte metrische Rahmen.",
        sampleSeriesId: "eleiko-prestera-powder",
      },
      {
        id: "2x3-2x2",
        title: '2"×3" & 2"×2" Rahmen',
        specBadge: "50,8 × 76,2 / 50,8 mm",
        note: "Rogue Infinity, Titan T-3 / T-2, REP PR-1100, Major Fitness & Mikolo.",
        sampleSeriesId: "rogue-infinity",
      },
    ],
  },
  fr: {
    heroKicker: "BASE TECHNIQUE AU MILLIMÈTRE",
    heroTitle: "Matrice de Compatibilité & Simulateur 2D Garage",
    heroSubtitle:
      'Vérifiez les tolérances réelles (76,2 mm vs 75,0 mm, 1" vs 5/8") et simulez votre espace 2D avant achat.',
    compatCardTitle: "Matrice d'Accessoires Multi-Marques",
    compatCardDesc: "Choisissez votre série de montants pour filtrer 150 accessoires (niveaux L1–L4 et cales UHMW).",
    compatDiffLink: "Comparer Rack A vs B",
    spaceCardTitle: "Simulateur d'Espace 2D Garage & Sous-sol",
    spaceCardDesc: "Lancez un préréglage de pièce pour vérifier disques, tractions et développé militaire debout.",
    spaceOpenButton: "Ouvrir un plan 2D sur mesure",
    ecosystemsHeading: "Explorer par section réelle en millimètres",
    ecosystemsDesc: 'Les étiquettes "3×3" masquent les écarts 76,2 mm impérial vs 75,0 mm métrique.',
    browseAllRacks: "Voir les 90 Racks",
    vsHeading: "Duels de tolérance les plus consultés",
    vsDesc: "Comparaisons directionnelles des Power Racks les plus débattus.",
    compareBuilderLink: "Tableau comparatif",
    brandsCountriesHeading: "12 Marques par pays d'origine",
    brandsCountriesDesc: "Explorez les écosystèmes US, allemand, suédois, canadien et australien.",
    allBrandsLink: "Toutes les marques",
    allCountriesLink: "Index par pays",
    openDataHeading: "Jeu de données ouvert Power Rack",
    openDataDesc: "Exports CSV et JSON gratuits et sans publicité des spécifications et mesures vérifiées.",
    openDataCta: "Télécharger (/data)",
    seriesUnit: "séries",
    modelsUnit: "racks",
    attachmentsUnit: "accessoires",
    overridesUnit: "mesures vérifiées",
    countryNames: {
      US: "États-Unis",
      DE: "Allemagne",
      SE: "Suède",
      CA: "Canada",
      AU: "Australie",
      GB: "Royaume-Uni",
      JP: "Japon",
      CN: "Chine",
      IT: "Italie",
      NL: "Pays-Bas",
      FR: "France",
    },
    ecosystems: [
      {
        id: "true-3x3",
        title: 'Vrai 3"×3" Impérial',
        specBadge: "76,2 × 76,2 mm",
        note: "Rogue Monster / Monster Lite, BoS Hydra & Manticore, PRx Profile PRO.",
        sampleSeriesId: "rogue-monster",
      },
      {
        id: "metric-75",
        title: "Métrique 75×75 mm",
        specBadge: "75,0 × 75,0 mm",
        note: "REP PR-5000 / PR-4000, Titan X-3 / TITAN, Strength Shop Riot 75.",
        sampleSeriesId: "rep-pr-5000",
      },
      {
        id: "german-80",
        title: "Allemand 80×80 mm",
        specBadge: "80,0 × 80,0 mm · 21 mm",
        note: "ATX 800 & Eleiko XF 80 structures lourdes européennes.",
        sampleSeriesId: "atx-800-series",
      },
      {
        id: "swedish-70",
        title: "Suédois 70×70 mm",
        specBadge: "70,0 × 70,0 mm · 16 mm",
        note: "Eleiko Prestera & ATX 700 écosystèmes métriques compacts.",
        sampleSeriesId: "eleiko-prestera-powder",
      },
      {
        id: "2x3-2x2",
        title: 'Structures 2"×3" & 2"×2"',
        specBadge: "50,8 × 76,2 / 50,8 mm",
        note: "Rogue Infinity, Titan T-3 / T-2, REP PR-1100, Major Fitness & Mikolo.",
        sampleSeriesId: "rogue-infinity",
      },
    ],
  },
  es: {
    heroKicker: "REFERENCIA DE INGENIERÍA AL MILÍMETRO",
    heroTitle: "Matriz de Compatibilidad y Simulador 2D de Garaje",
    heroSubtitle: 'Comprueba tolerancias reales (76,2 mm vs 75,0 mm, 1" vs 5/8") y simula tu gimnasio en casa en 2D.',
    compatCardTitle: "Matriz de Accesorios Multimarcas",
    compatCardDesc: "Elige tu serie de postes para filtrar 150 accesorios (niveles L1–L4 y cinta UHMW).",
    compatDiffLink: "Comparar Rack A vs B",
    spaceCardTitle: "Simulador 2D de Garaje y Sótano",
    spaceCardDesc: "Elige un espacio predefinido para verificar discos, dominadas y press militar de pie.",
    spaceOpenButton: "Abrir plano 2D personalizado",
    ecosystemsHeading: "Explorar por sección real en milímetros",
    ecosystemsDesc: 'La etiqueta "3×3" oculta diferencias reales entre 76,2 mm imperial y 75,0 mm métrico.',
    browseAllRacks: "Ver los 90 Racks",
    vsHeading: "Comparativas de tolerancia destacadas",
    vsDesc: "Análisis direccionales cara a cara de los duelos más consultados.",
    compareBuilderLink: "Tabla comparativa",
    brandsCountriesHeading: "12 Marcas por país de origen",
    brandsCountriesDesc: "Explora ecosistemas de EE. UU., Alemania, Suecia, Canadá y Australia.",
    allBrandsLink: "Todas las marcas",
    allCountriesLink: "Índice de países",
    openDataHeading: "Conjunto de datos abiertos Power Rack",
    openDataDesc: "Exportaciones CSV y JSON gratuitas de especificaciones normalizadas y mediciones reales.",
    openDataCta: "Descargar datos (/data)",
    seriesUnit: "series",
    modelsUnit: "racks",
    attachmentsUnit: "accesorios",
    overridesUnit: "verificaciones",
    countryNames: {
      US: "Estados Unidos",
      DE: "Alemania",
      SE: "Suecia",
      CA: "Canadá",
      AU: "Australia",
      GB: "Reino Unido",
      JP: "Japón",
      CN: "China",
      IT: "Italia",
      NL: "Países Bajos",
      FR: "Francia",
    },
    ecosystems: [
      {
        id: "true-3x3",
        title: 'Real 3"×3" Imperial',
        specBadge: "76,2 × 76,2 mm",
        note: "Rogue Monster / Monster Lite, BoS Hydra & Manticore, PRx Profile PRO.",
        sampleSeriesId: "rogue-monster",
      },
      {
        id: "metric-75",
        title: "Métrico 75×75 mm",
        specBadge: "75,0 × 75,0 mm",
        note: "REP PR-5000 / PR-4000, Titan X-3 / TITAN, Strength Shop Riot 75.",
        sampleSeriesId: "rep-pr-5000",
      },
      {
        id: "german-80",
        title: "Alemán 80×80 mm",
        specBadge: "80,0 × 80,0 mm · 21 mm",
        note: "ATX 800 & Eleiko XF 80 estructuras europeas de alta carga.",
        sampleSeriesId: "atx-800-series",
      },
      {
        id: "swedish-70",
        title: "Sueco 70×70 mm",
        specBadge: "70,0 × 70,0 mm · 16 mm",
        note: "Eleiko Prestera & ATX 700 ecosistemas métricos compactos.",
        sampleSeriesId: "eleiko-prestera-powder",
      },
      {
        id: "2x3-2x2",
        title: 'Marcos 2"×3" y 2"×2"',
        specBadge: "50,8 × 76,2 / 50,8 mm",
        note: "Rogue Infinity, Titan T-3 / T-2, REP PR-1100, Major Fitness & Mikolo.",
        sampleSeriesId: "rogue-infinity",
      },
    ],
  },
  ja: {
    heroKicker: "ミリ単位エンジニアリング仕様データベース",
    heroTitle: "パワーラック互換マトリクス & 2D 空間シミュレーター",
    heroSubtitle:
      "76.2mm インチ規格と 75.0mm メトリック規格の公差判定から、ガレージ・洋室の 2D 干渉検証まで無料・広告なしで即時計算。",
    compatCardTitle: "ブランド横断アタッチメント互換マトリクス",
    compatCardDesc: "支柱シリーズを選ぶだけで 150 件のアタッチメントを L1–L4 公差・UHMW テープ厚付きで判定。",
    compatDiffLink: "ラック A vs B を比較",
    spaceCardTitle: "2D ガレージ・ホームジム空間シミュレーター",
    spaceCardDesc: "部屋プリセットから即座にプレート装填余白・懸垂頭上クリアランス・OHP 干渉を可視化。",
    spaceOpenButton: "カスタム 2D 図面を開く",
    ecosystemsHeading: "実測ミリ支柱規格別エコシステム",
    ecosystemsDesc: "同じ「3×3」表記でも 76.2mm と 75.0mm では装着可否が異なります。",
    browseAllRacks: "全 90 ラック一覧",
    vsHeading: "注目の人気ラック公差対決",
    vsDesc: "よく比較される主要モデルの片方向アタッチメント互換性を一目で確認。",
    compareBuilderLink: "カスタム比較表",
    brandsCountriesHeading: "生産国・単位系別 12 ブランド一覧",
    brandsCountriesDesc: "米国・ドイツ・スウェーデン・カナダ・豪州の主要メーカーを網羅。",
    allBrandsLink: "全ブランド",
    allCountriesLink: "生産国別一覧",
    openDataHeading: "オープン仕様データセット (/data)",
    openDataDesc: "正規化済みの支柱ミリ公差・ラック寸法・実測オーバーライドを CSV / JSON で無償公開。",
    openDataCta: "オープンデータを見る",
    seriesUnit: "シリーズ",
    modelsUnit: "ラック",
    attachmentsUnit: "アタッチメント",
    overridesUnit: "実測検証",
    countryNames: {
      US: "アメリカ",
      DE: "ドイツ",
      SE: "スウェーデン",
      CA: "カナダ",
      AU: "オーストラリア",
      GB: "イギリス",
      JP: "日本",
      CN: "中国",
      IT: "イタリア",
      NL: "オランダ",
      FR: "フランス",
    },
    ecosystems: [
      {
        id: "true-3x3",
        title: '真インチ 3"×3"',
        specBadge: "76.2 × 76.2 mm",
        note: "Rogue Monster / Monster Lite、BoS Hydra & Manticore、PRx Profile PRO。",
        sampleSeriesId: "rogue-monster",
      },
      {
        id: "metric-75",
        title: "メトリック 75×75 mm",
        specBadge: "75.0 × 75.0 mm",
        note: "REP PR-5000 / PR-4000、Titan X-3 / TITAN、Strength Shop Riot 75。",
        sampleSeriesId: "rep-pr-5000",
      },
      {
        id: "german-80",
        title: "ドイツ 80×80 mm",
        specBadge: "80.0 × 80.0 mm · 21 mm",
        note: "ATX 800 シリーズ・Eleiko XF 80 欧州ヘビーデューティ規格。",
        sampleSeriesId: "atx-800-series",
      },
      {
        id: "swedish-70",
        title: "スウェーデン 70×70 mm",
        specBadge: "70.0 × 70.0 mm · 16 mm",
        note: "Eleiko Prestera・ATX 700 シリーズのコンパクト支柱規格。",
        sampleSeriesId: "eleiko-prestera-powder",
      },
      {
        id: "2x3-2x2",
        title: '2"×3" & 2"×2" 規格',
        specBadge: "50.8 × 76.2 / 50.8 mm",
        note: "Rogue Infinity、Titan T-3 / T-2、REP PR-1100、Major Fitness、Mikolo。",
        sampleSeriesId: "rogue-infinity",
      },
    ],
  },
  zh: {
    heroKicker: "全毫米物理真值工程参考站",
    heroTitle: "深蹲架跨品牌兼容矩阵 & 2D 车库空间模拟器",
    heroSubtitle: "拒绝把真美制 76.2mm 与公制 75.0mm 混为一谈：先查单向立柱公差与 2D 吊顶/装片蓝图，再决定怎么买。",
    compatCardTitle: "跨品牌立柱 × 配件兼容矩阵",
    compatCardDesc: "选择自家深蹲架系列，0ms 筛选全库 150 款配件的 L1–L4 适配等级与建议 UHMW 垫片厚度。",
    compatDiffLink: "对比架子 A vs B 公差",
    spaceCardTitle: "2D 车库 / 地下室空间模拟器",
    spaceCardDesc: "一键套用 4 组真实房间预设，实时体检两侧装片净空、套筒夹手距、引体头顶与站姿 OHP 撞顶。",
    spaceOpenButton: "进入自定义 2D 工程蓝图",
    ecosystemsHeading: "按真实立柱毫米生态浏览",
    ecosystemsDesc: "市面标称“3×3”背后隐藏着 76.2mm 美制与 75.0mm 公制差异，按真实方管毫米快速定位。",
    browseAllRacks: "浏览全部 90 款深蹲架",
    vsHeading: "精选热门架型公差对决",
    vsDesc: "覆盖社区讨论最多的跨品牌单向互换与孔距漂移对决。",
    compareBuilderLink: "自选多款对比表",
    brandsCountriesHeading: "按国家产地与公英制生态索引 12 大品牌",
    brandsCountriesDesc: "涵盖美国、德国、瑞典、加拿大与澳大利亚主流深蹲架品牌。",
    allBrandsLink: "全部 12 品牌",
    allCountriesLink: "国家产地索引",
    openDataHeading: "开放工程规格数据集 (/data)",
    openDataDesc: "零广告无门槛下载全部归一化毫米规格、立柱公差与实测覆写 CSV / JSON 数据包。",
    openDataCta: "进入开放数据页",
    seriesUnit: "个立柱系列",
    modelsUnit: "款深蹲架",
    attachmentsUnit: "款配件",
    overridesUnit: "条实测覆写",
    countryNames: {
      US: "美国",
      DE: "德国",
      SE: "瑞典",
      CA: "加拿大",
      AU: "澳大利亚",
      GB: "英国",
      JP: "日本",
      CN: "中国",
      IT: "意大利",
      NL: "荷兰",
      FR: "法国",
    },
    ecosystems: [
      {
        id: "true-3x3",
        title: '真美制 3"×3" 生态',
        specBadge: "76.2 × 76.2 mm",
        note: "Rogue Monster / Monster Lite、BoS Hydra & Manticore、PRx Profile PRO。",
        sampleSeriesId: "rogue-monster",
      },
      {
        id: "metric-75",
        title: "公制 75×75 mm 生态",
        specBadge: "75.0 × 75.0 mm",
        note: "REP PR-5000 / PR-4000、Titan X-3 / TITAN、Strength Shop Riot 75。",
        sampleSeriesId: "rep-pr-5000",
      },
      {
        id: "german-80",
        title: "德系 80×80 mm / 21mm 孔",
        specBadge: "80.0 × 80.0 mm · 21 mm",
        note: "ATX 800 系列与 Eleiko XF 80 欧洲重型商用立柱体系。",
        sampleSeriesId: "atx-800-series",
      },
      {
        id: "swedish-70",
        title: "瑞典 / 欧系 70×70 mm",
        specBadge: "70.0 × 70.0 mm · 16 mm",
        note: "Eleiko Prestera 与 ATX 700 系列紧凑公制方管体系。",
        sampleSeriesId: "eleiko-prestera-powder",
      },
      {
        id: "2x3-2x2",
        title: '2"×3" 与 2"×2" 体系',
        specBadge: "50.8 × 76.2 / 50.8 mm",
        note: "Rogue Infinity、Titan T-3 / T-2、REP PR-1100、Major Fitness 与 Mikolo。",
        sampleSeriesId: "rogue-infinity",
      },
    ],
  },
};

export function buildHomeMetadata(locale: Locale): Metadata {
  const copy = HOME_COPY[locale];
  const translator = getTranslator(locale);
  return buildPageMetadata({
    locale,
    routePath: "/",
    title: `${translator.t("site.name")} — ${copy.heroTitle}`,
    description: copy.heroSubtitle,
    absoluteTitle: true,
  });
}

export function HomeView({ locale }: HomeViewProps) {
  const translator = getTranslator(locale);
  const copy = HOME_COPY[locale];
  const spaceCopy = getSpaceSimulatorCopy(locale);

  const brands = getAllBrands();
  const series = getAllSeries();
  const models = getAllModels();
  const attachments = getAllAttachments();
  const overrides = getAllCompatibilityOverrides();
  const curatedVs = getCuratedVsEntries();
  const countries = getCountriesSummary();

  const websiteJsonLd = buildWebsiteJsonLd(locale);

  return (
    <div className="flex flex-col gap-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />

      {/* First-Screen Hero + Dual Zero-Fluff Core Tool Cards (Strictly Ad-Free & Affiliate-Free) */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{copy.heroKicker}</Badge>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {`${String(brands.length)} brands · ${String(series.length)} ${copy.seriesUnit} · ${String(models.length)} ${copy.modelsUnit} · ${String(attachments.length)} ${copy.attachmentsUnit} · ${String(overrides.length)} ${copy.overridesUnit}`}
            </span>
          </div>
          <h1 className="font-heading text-2xl leading-8 font-bold tracking-tight text-foreground sm:text-[32px] sm:leading-[38px]">
            {copy.heroTitle}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">{copy.heroSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Left Tool Card: Compatibility Matrix Quick Launch */}
          <Card className="rounded-2xl border-border p-5 sm:p-6">
            <CardHeader>
              <div className="flex items-center gap-2 text-brand">
                <Grid2x2CheckIcon className="size-5 shrink-0" aria-hidden="true" />
                <CardTitle className="text-xl">{copy.compatCardTitle}</CardTitle>
              </div>
              <CardDescription>{copy.compatCardDesc}</CardDescription>
            </CardHeader>
            <CardContent className="gap-4">
              <HomeRackQuickSelect locale={locale} />
              <div className="border-t border-border pt-3">
                <Link
                  href={`${translator.path("/compatibility/")}?m=diff`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground underline-offset-4 hover:text-brand hover:underline"
                >
                  <span>{copy.compatDiffLink}</span>
                  <ArrowRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Right Tool Card: 2D Garage Space Simulator Quick Launch with 4 Room Presets */}
          <Card className="rounded-2xl border-border p-5 sm:p-6">
            <CardHeader>
              <div className="flex items-center gap-2 text-brand">
                <RulerIcon className="size-5 shrink-0" aria-hidden="true" />
                <CardTitle className="text-xl">{copy.spaceCardTitle}</CardTitle>
              </div>
              <CardDescription>{copy.spaceCardDesc}</CardDescription>
            </CardHeader>
            <CardContent className="gap-4">
              <div className="grid grid-cols-2 gap-2.5">
                {ROOM_PRESET_IDS.map((presetId) => {
                  const presetText = spaceCopy.roomPresets[presetId];
                  return (
                    <Link
                      key={presetId}
                      href={`${translator.path("/space-simulator/")}?p=${presetId}`}
                      className="group flex flex-col rounded-xl border border-input bg-background/60 px-3.5 py-2.5 transition-colors hover:border-brand hover:bg-card"
                    >
                      <span className="text-sm font-semibold text-foreground group-hover:text-brand">
                        {presetText.short}
                      </span>
                      <span className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {locale === "en" ? presetText.dimsImperial : presetText.dimsMetric}
                      </span>
                    </Link>
                  );
                })}
              </div>
              <div className="border-t border-border pt-3">
                <Button asChild variant="outline" size="sm">
                  <Link href={translator.path("/space-simulator/")}>
                    <span>{copy.spaceOpenButton}</span>
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Section 2: Real Millimeter Upright Ecosystems */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl leading-7 font-bold tracking-tight text-foreground sm:text-[22px]">
              {copy.ecosystemsHeading}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{copy.ecosystemsDesc}</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href={translator.path("/racks/")}>
              <span>{copy.browseAllRacks}</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {copy.ecosystems.map((eco) => (
            <Link
              key={eco.id}
              href={`${translator.path("/compatibility/")}?r=${eco.sampleSeriesId}`}
              className="group flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/50"
            >
              <Badge variant="dimension" className="font-mono text-[11px] tabular-nums">
                {eco.specBadge}
              </Badge>
              <div className="text-[15px] leading-5 font-semibold text-foreground group-hover:text-brand">
                {eco.title}
              </div>
              <p className="text-xs leading-5 text-muted-foreground">{eco.note}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 3: Curated Popular Tolerance Showdowns (from curated-vs.json) */}
      {curatedVs.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl leading-7 font-bold tracking-tight text-foreground sm:text-[22px]">
                {copy.vsHeading}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{copy.vsDesc}</p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={translator.path("/compare/")}>
                <ScaleIcon className="size-3.5" aria-hidden="true" />
                <span>{copy.compareBuilderLink}</span>
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {curatedVs.slice(0, 6).map((vs) => (
              <Link
                key={vs.pair_slug}
                href={translator.path(`/vs/${vs.pair_slug}/`)}
                className="group flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="line-clamp-2 text-[15px] leading-5 font-semibold text-foreground group-hover:text-brand">
                    {vs.title}
                  </span>
                  <ArrowRightIcon
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                    aria-hidden="true"
                  />
                </div>
                <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{vs.highlight_reason}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Section 4: Origin Countries (US/DE/SE/CA/AU) + All 12 Brands Quick Index */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl leading-7 font-bold tracking-tight text-foreground sm:text-[22px]">
              {copy.brandsCountriesHeading}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{copy.brandsCountriesDesc}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={translator.path("/countries/")}>
                <Globe2Icon className="size-3.5" aria-hidden="true" />
                <span>{copy.allCountriesLink}</span>
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={translator.path("/brands/")}>
                <span>{copy.allBrandsLink}</span>
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Origin Country Pills */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
          {countries.map((country) => (
            <Link
              key={country.code}
              href={translator.path(`/countries/${country.code.toLowerCase()}/`)}
              className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3.5 py-3 transition-colors hover:border-foreground/50"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-sm font-semibold text-foreground">
                  {copy.countryNames[country.code] ?? country.code}
                </span>
                <Badge variant="muted" className="text-[10px]">
                  {country.code}
                </Badge>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {`${String(country.brandCount)} brands · ${String(country.modelCount)} ${copy.modelsUnit}`}
              </span>
            </Link>
          ))}
        </div>

        {/* 12 Brands Compact Grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {brands.map((brand) => (
            <Link
              key={brand.slug}
              href={translator.path(`/brands/${brand.slug}/`)}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-foreground/50 hover:text-brand"
            >
              <span className="truncate">{brand.name}</span>
              <span className="shrink-0 text-[11px] text-muted-foreground">{brand.country_code}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 5: Open Engineering Dataset CTA */}
      <Card className="flex-col justify-between gap-4 rounded-2xl border-border p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
            <DatabaseIcon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground">{copy.openDataHeading}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{copy.openDataDesc}</p>
          </div>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link href={translator.path("/data/")}>
            <span>{copy.openDataCta}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </Card>
    </div>
  );
}
