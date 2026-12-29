import type { Metadata } from "next";
import {
  buildLocalizedAttachmentFactSentence,
  buildLocalizedRackFactSentence,
  formatBrandProductName,
  getDefaultUnitSystem,
  hasDuplicateBrandPrefix,
  LOCALES,
  roundTo,
  type Attachment,
  type Brand,
  type CountryCode,
  type Locale,
  type RackModel,
  type RackSeries,
} from "@powerrack/catalog";

import { getCatalogCopy } from "../components/catalog/catalog-copy";
import {
  getAllAttachments,
  getAllBrands,
  getAllModels,
  getAttachmentBySlug,
  getBrandBySlug,
  getCountriesSummary,
  getCountrySummaryByCode,
  getCuratedVsByPairSlug,
  getGuideBySlug,
  getLocalizedBrandSummary,
  getModelBySlug,
  getSeriesById,
  getVariantsByModel,
} from "../lib/data";
import { isSupportedLocale } from "../lib/i18n";
import { buildPageMetadata } from "../lib/seo";

export type TrustPageSlug = "about" | "contact" | "disclosure" | "disclaimer" | "privacy";

const TRUST_PAGE_META: Record<
  Locale,
  Record<TrustPageSlug, { readonly title: string; readonly description: string }>
> = {
  en: {
    about: {
      title: "About PowerRackWiki",
      description:
        "An independent engineering specification database, cross-brand attachment compatibility matrix, and 2D garage clearance planner built for home gym owners worldwide.",
    },
    contact: {
      title: "Contact & Spec Corrections",
      description:
        "Found a caliper measurement discrepancy, a new rack generation change, or a verified cross-brand attachment fit? Submit exact measurements and source links so we can audit and update the dataset.",
    },
    disclosure: {
      title: "Affiliate & Commercial Disclosure",
      description:
        "How PowerRackWiki funds ongoing specification verification while keeping engineering tools and compatibility verdicts independent.",
    },
    disclaimer: {
      title: "Load-Bearing & Engineering Safety Disclaimer",
      description:
        "Strength equipment supports heavy overhead and dropped loads. Always verify manufacturer manuals and hardware integrity before lifting.",
    },
    privacy: {
      title: "Privacy Notice",
      description:
        "PowerRackWiki is a static specification site that runs compatibility checks and 2D blueprint calculations directly inside your browser.",
    },
  },
  de: {
    about: {
      title: "Über PowerRackWiki",
      description:
        "Eine unabhängige technische Spezifikationsdatenbank, markenübergreifende Zubehör-Kompatibilitätsmatrix und ein 2D-Garagen-Raumsimulator für Home-Gyms.",
    },
    contact: {
      title: "Kontakt & Datenkorrekturen",
      description:
        "Messabweichung entdeckt, neue Rack-Generation bemerkt oder eine markenübergreifende Passung mit dem Messschieber geprüft? Reiche exakte Millimeterwerte und Quellen ein.",
    },
    disclosure: {
      title: "Affiliate- & Transparenzhinweis",
      description:
        "So finanziert PowerRackWiki die laufende Datenprüfung, während alle technischen Bewertungen neutral bleiben.",
    },
    disclaimer: {
      title: "Sicherheits- & Haftungshinweis",
      description:
        "Kraftsportgeräte tragen hohe dynamische Lasten. Prüfe vor jedem Training stets die Herstellerfreigaben und die mechanische Sicherung.",
    },
    privacy: {
      title: "Datenschutz",
      description:
        "PowerRackWiki ist eine statische Datenbank – alle Kompatibilitäts- und 2D-Raumberechnungen laufen lokal in deinem Browser.",
    },
  },
  fr: {
    about: {
      title: "À propos de PowerRackWiki",
      description:
        "Une base technique neutre des spécifications de power racks, une matrice de compatibilité multimarque et un simulateur 2D d'espace de garage.",
    },
    contact: {
      title: "Contact et corrections de fiches",
      description:
        "Vous avez mesuré un écart au pied à coulisse ou repéré un changement de génération ? Partagez les cotes exactes en millimètres et la source.",
    },
    disclosure: {
      title: "Transparence et affiliation",
      description:
        "Comment PowerRackWiki finance la maintenance des fiches tout en préservant l'indépendance des outils techniques.",
    },
    disclaimer: {
      title: "Avertissement de sécurité",
      description:
        "Le matériel de musculation supporte des charges lourdes. Vérifiez toujours les manuels du fabricant avant toute utilisation.",
    },
    privacy: {
      title: "Confidentialité",
      description:
        "PowerRackWiki est un site statique : les calculs de compatibilité et plans 2D s'exécutent localement dans votre navigateur.",
    },
  },
  es: {
    about: {
      title: "Acerca de PowerRackWiki",
      description:
        "Base de datos técnica independiente de power racks, matriz de compatibilidad multimarca y simulador 2D de espacio para garaje.",
    },
    contact: {
      title: "Contacto y correcciones técnicas",
      description:
        "¿Has detectado una diferencia medida con calibre o un cambio de generación? Envía las medidas exactas en milímetros y el enlace oficial.",
    },
    disclosure: {
      title: "Divulgación de afiliación",
      description: "Cómo financiamos la verificación continua de especificaciones manteniendo herramientas neutrales.",
    },
    disclaimer: {
      title: "Aviso de seguridad y carga",
      description:
        "El equipamiento de fuerza soporta cargas elevadas. Consulta siempre las especificaciones y límites del fabricante.",
    },
    privacy: {
      title: "Privacidad",
      description: "PowerRackWiki funciona de forma estática ejecutando los cálculos directamente en tu navegador.",
    },
  },
  ja: {
    about: {
      title: "PowerRackWiki について",
      description:
        "世界中のホームジム構築者に向けて、パワーラックの実測ミリ規格データベース・他社アタッチメント互換マトリクス・2Dガレージ空間シミュレーターを提供する中立技術サイトです。",
    },
    contact: {
      title: "お問い合わせ・仕様訂正",
      description:
        "ノギス実測値の違い、世代変更、他社アタッチメントの装着確認結果などがあれば、正確なミリ数値と出典URLをご共有ください。",
    },
    disclosure: {
      title: "アフィリエイト開示",
      description: "PowerRackWiki の運営方針および商業リンクの取り扱いについて明示します。",
    },
    disclaimer: {
      title: "耐荷重・安全上の免責事項",
      description:
        "高重量を扱うトレーニング器具の改造や他社パーツ流用は重大な事故につながります。必ずメーカーの公式説明書と耐荷重基準を優先してください。",
    },
    privacy: {
      title: "プライバシーポリシー",
      description:
        "PowerRackWiki は静的サイトとして設計されており、互換判定や2D図面生成はすべてご利用のブラウザ内で完結します。",
    },
  },
  zh: {
    about: {
      title: "关于 PowerRackWiki",
      description: "面向全球家庭健身房与力量训练者的中立深蹲架工程规格库、跨品牌配件兼容矩阵与 2D 车库空间模拟器。",
    },
    contact: {
      title: "联系与规格纠错",
      description:
        "如果你手头有游标卡尺实测数据、发现品牌跨代改款，或希望补充新的实测兼容记录，欢迎提交精准毫米数据与原页面出处。",
    },
    disclosure: {
      title: "联盟推广透明披露",
      description: "说明 PowerRackWiki 如何维持数据维护与服务器成本，同时确保参数与兼容结论保持中立。",
    },
    disclaimer: {
      title: "器械承重与工程安全免责声明",
      description: "力量训练架承受高危静载与冲击载荷。跨品牌混搭配件或改装前，请务必以原厂安全手册与承重标称为准。",
    },
    privacy: {
      title: "隐私说明",
      description: "PowerRackWiki 为纯静态站点，全部兼容判定、筛选与 2D 工程蓝图绘制均在您的浏览器本地执行。",
    },
  },
};

export function getTrustPageTitle(locale: Locale, page: TrustPageSlug): string {
  return TRUST_PAGE_META[locale][page].title;
}

export function getTrustPageDescription(locale: Locale, page: TrustPageSlug): string {
  return TRUST_PAGE_META[locale][page].description;
}

export const LOCALIZED_LOCALES: readonly Locale[] = LOCALES.filter((l) => l !== "en");

export function resolveLocalizedLocale(rawLocale: string): Locale | null {
  if (rawLocale === "en") {
    return null;
  }
  return isSupportedLocale(rawLocale) ? rawLocale : null;
}

const RACK_DETAIL_SUFFIX: Record<Locale, string> = {
  en: "Specs & Compatibility",
  de: "Technische Daten & Kompatibilität",
  fr: "Fiche technique & compatibilité",
  es: "Especificaciones y compatibilidad",
  ja: "スペック・互換性",
  zh: "规格参数与配件兼容",
};

const ATTACHMENT_DETAIL_SUFFIX: Record<Locale, string> = {
  en: "Specs & Rack Fit",
  de: "Maße & Rack-Kompatibilität",
  fr: "Dimensions & compatibilité rack",
  es: "Medidas y compatibilidad",
  ja: "スペック・ラック互換性",
  zh: "规格参数与深蹲架兼容",
};

const BRAND_DETAIL_SUFFIX: Record<Locale, string> = {
  en: "Power Racks & Attachments",
  de: "Racks & Zubehör",
  fr: "Racks & Accessoires",
  es: "Racks y Accesorios",
  ja: "ラック・アタッチメント",
  zh: "深蹲架与配件",
};

const VS_DETAIL_SUFFIX: Record<Locale, string> = {
  en: "Tolerance & Spec Comparison",
  de: "Toleranz- & Datenvergleich",
  fr: "Comparatif technique & tolérances",
  es: "Comparativa técnica y tolerancias",
  ja: "スペック・公差比較",
  zh: "规格与公差对比",
};

const RACKS_INDEX_META: Record<Locale, { readonly title: string; readonly desc: (count: number) => string }> = {
  en: {
    title: "Power Racks Catalog & Upright Specs",
    desc: (n) =>
      `Browse all ${String(n)} verified power racks by true millimeter upright size (76.2 mm vs 75 mm vs 80 mm vs 70 mm), hole diameter, spacing, and height.`,
  },
  de: {
    title: "Power-Rack-Katalog & Pfostenmaße",
    desc: (n) =>
      `Alle ${String(n)} geprüften Power Racks nach exaktem Pfostenprofil (76,2 mm, 75 mm, 80 mm, 70 mm), Lochdurchmesser, Lochabstand und Bauhöhe filtern.`,
  },
  fr: {
    title: "Catalogue des Power Racks & cotes en mm",
    desc: (n) =>
      `Parcourez ${String(n)} power racks vérifiés selon la section réelle des montants (76,2 mm, 75 mm, 80 mm, 70 mm), le diamètre des trous et la hauteur.`,
  },
  es: {
    title: "Catálogo de Power Racks y medidas en mm",
    desc: (n) =>
      `Explora ${String(n)} jaulas de potencia verificadas por sección real de poste (76,2 mm, 75 mm, 80 mm, 70 mm), diámetro de orificio, paso y altura.`,
  },
  ja: {
    title: "パワーラック一覧・支柱ミリ規格カタログ",
    desc: (n) =>
      `収録パワーラック全 ${String(n)} 機種を実測支柱断面（76.2 mm・75 mm・80 mm・70 mm）、穴径、穴ピッチ、高さ帯から比較検索。`,
  },
  zh: {
    title: "深蹲架规格目录与立柱尺寸筛选",
    desc: (n) =>
      `按毫米真值立柱管材（76.2 mm / 75 mm / 80 mm / 70 mm）、孔径、孔距与高度区间检索全部 ${String(n)} 款已核验深蹲架。`,
  },
};

const ATTACHMENTS_INDEX_META: Record<Locale, { readonly title: string; readonly desc: (count: number) => string }> = {
  en: {
    title: "Rack Attachments & Pin Fit Directory",
    desc: (n) =>
      `Compare ${String(n)} power rack attachments including J-cups, spotter arms, safety straps, dip bars, and landmines by true pin and upright size.`,
  },
  de: {
    title: "Rack-Zubehör & Bolzenmaß-Verzeichnis",
    desc: (n) =>
      `Vergleiche ${String(n)} Zubehörteile wie J-Cups, Spotter-Arme, Sicherheitsgurte, Dip-Barren und Landmines nach exaktem Bolzen- und Pfostenmaß.`,
  },
  fr: {
    title: "Accessoires de rack & diamètres d'axe",
    desc: (n) =>
      `Comparez ${String(n)} accessoires (J-cups, bras de sécurité, sangles, dips, landmines) filtrés par section de montant et diamètre de goupille.`,
  },
  es: {
    title: "Accesorios de rack y medidas de pasador",
    desc: (n) =>
      `Compara ${String(n)} accesorios (J-cups, brazos de seguridad, correas, fondos y landmines) según tamaño real de poste y pasador.`,
  },
  ja: {
    title: "アタッチメント一覧・ピン径互換カタログ",
    desc: (n) =>
      `Jカップ、スポッターアーム、セーフティストラップ、ディップスバーなど全 ${String(n)} 点をピン径・適合支柱サイズで絞り込み。`,
  },
  zh: {
    title: "深蹲架配件目录与插销兼容性筛选",
    desc: (n) =>
      `按适配立柱管材与插销直径检索全部 ${String(n)} 款配件，涵盖 J-Cup 杠铃托、护杠、安全带、双杠臂屈伸与地雷管。`,
  },
};

const BRANDS_INDEX_META: Record<Locale, { readonly title: string; readonly desc: (count: number) => string }> = {
  en: {
    title: "Power Rack Brands & Upright Ecosystems",
    desc: (n) =>
      `Explore ${String(n)} strength equipment brands across metric and imperial upright ecosystems, hole standards, and verified rack series.`,
  },
  de: {
    title: "Power-Rack-Marken & Pfosten-Ökosysteme",
    desc: (n) =>
      `Übersicht aller ${String(n)} Kraftsport-Marken mit metrischen und imperialen Pfostenstandards, Lochrastern und geprüften Rack-Serien.`,
  },
  fr: {
    title: "Marques de Power Racks & écosystèmes",
    desc: (n) =>
      `Découvrez ${String(n)} marques d'équipement de force, leurs standards de montants métriques ou impériaux et leurs séries vérifiées.`,
  },
  es: {
    title: "Marcas de Power Racks y ecosistemas",
    desc: (n) =>
      `Explora ${String(n)} marcas de equipamiento de fuerza con sus estándares de postes métricos e imperiales y series verificadas.`,
  },
  ja: {
    title: "パワーラックメーカー・ブランド一覧",
    desc: (n) =>
      `メトリック／インチ各規格を展開する全 ${String(n)} ブランドの支柱シリーズ・穴径仕様と収録製品一覧を確認。`,
  },
  zh: {
    title: "深蹲架品牌大全与立柱生态总览",
    desc: (n) => `汇总全球 ${String(n)} 个力量器械品牌的公英制立柱生态、开孔标准与全系在售及历史深蹲架型号。`,
  },
};

const COUNTRIES_INDEX_META: Record<Locale, { readonly title: string; readonly desc: (count: number) => string }> = {
  en: {
    title: "Power Rack Brands by Country of Origin",
    desc: (n) =>
      `Browse tracked power rack and attachment manufacturers grouped across ${String(n)} countries, from US 3×3" imperial frames to EU metric systems.`,
  },
  de: {
    title: "Power-Rack-Marken nach Herkunftsland",
    desc: (n) =>
      `Alle erfassten Rack- und Zubehörhersteller nach ${String(n)} Herkunftsländern gegliedert – von US-Zollprofilen bis zu europäischen Metrik-Systemen.`,
  },
  fr: {
    title: "Marques de Power Racks par pays",
    desc: (n) =>
      `Fabricants de power racks et d'accessoires regroupés par ${String(n)} pays, des cadres impériaux américains aux standards métriques européens.`,
  },
  es: {
    title: "Marcas de Power Racks por país de origen",
    desc: (n) =>
      `Fabricantes de power racks y accesorios agrupados en ${String(n)} países, desde estándares imperiales de EE. UU. hasta sistemas métricos europeos.`,
  },
  ja: {
    title: "生産国・拠点別のパワーラックブランド一覧",
    desc: (n) =>
      `米国インチ規格から欧州メトリック規格まで、${String(n)} か国の主要パワーラック・アタッチメントメーカーを国別に整理。`,
  },
  zh: {
    title: "按产地国家浏览深蹲架与配件品牌",
    desc: (n) => `按 ${String(n)} 个品牌归属国家查看美制 3×3 英寸与欧洲公制生态的代表深蹲架及配件制造商。`,
  },
};

const GUIDES_INDEX_META: Record<Locale, { readonly title: string; readonly desc: string }> = {
  en: {
    title: "Power Rack Engineering & Buying Guides",
    desc: "Technical guides covering 76.2 mm vs 75 mm tolerances, 8-foot garage ceilings, pin adapters, metric ecosystems, and rack depth selection.",
  },
  de: {
    title: "Power-Rack-Ratgeber & Technik-Leitfäden",
    desc: "Technische Ratgeber zu 76,2-mm- vs. 75-mm-Toleranzen, Garagen-Deckenhöhe, Bolzenadaptern, EU-Metrik-Standards und Rack-Tiefe.",
  },
  fr: {
    title: "Guides techniques & choix de Power Rack",
    desc: "Guides pratiques sur les tolérances 76,2 mm vs 75 mm, la hauteur sous plafond, les adaptateurs d'axe et le choix de profondeur.",
  },
  es: {
    title: "Guías técnicas y de compra de Power Racks",
    desc: "Guías sobre tolerancias de 76,2 mm frente a 75 mm, altura de garaje, adaptadores de pasador, estándares métricos y profundidad.",
  },
  ja: {
    title: "パワーラック技術解説・選び方ガイド",
    desc: "76.2 mm対75 mmの公差、ガレージ天井高、ピン径変換、欧州メトリック規格、ラック奥行きの選び方を網羅した技術ガイド。",
  },
  zh: {
    title: "深蹲架工程技术与选购避坑指南",
    desc: "涵盖 76.2 mm 与 75 mm 单向公差、8 英尺车库净高规划、插销变径安全、欧系公制生态与深蹲架深度选型。",
  },
};

const GLOSSARY_INDEX_META: Record<Locale, { readonly title: string; readonly desc: string }> = {
  en: {
    title: "Power Rack Specification Glossary",
    desc: "Standardized millimeter and imperial definitions for steel gauge, upright cross-sections, hole drift, UHMW liners, and overhead clearance.",
  },
  de: {
    title: "Power-Rack-Glossar & Fachbegriffe",
    desc: "Normierte Definitionen zu Stahlstärke (Gauge), Pfostenprofilen, Lochabstandsdrift, UHMW-Schutz und Deckenfreiheit in mm und Zoll.",
  },
  fr: {
    title: "Glossaire technique des Power Racks",
    desc: "Définitions normalisées en mm et pouces : épaisseur Gauge, section de montants, dérive d'entraxe, UHMW et hauteur libre.",
  },
  es: {
    title: "Glosario técnico de Power Racks",
    desc: "Definiciones técnicas en mm y pulgadas sobre calibre de acero, sección de postes, deriva de orificios, UHMW y altura libre.",
  },
  ja: {
    title: "パワーラック規格・互換性用語集",
    desc: "鋼材ゲージ、支柱断面サイズ、穴ピッチ累積ずれ、UHMWシム、頭上クリアランスなど重要用語を公英両単位で定義。",
  },
  zh: {
    title: "深蹲架工程规格与兼容术语表",
    desc: "详解钢材 Gauge、立柱毫米真值、多孔累计漂移、UHMW 垫片、变径衬套及站姿推举净空等核心工程术语。",
  },
};

const OPEN_DATA_INDEX_META: Record<Locale, { readonly title: string; readonly desc: string }> = {
  en: {
    title: "Open Power Rack Dataset (CSV & JSON)",
    desc: "Download MIT-licensed CSV and JSON datasets of millimeter-verified power racks, attachments, compatibility overrides, and evidence sources.",
  },
  de: {
    title: "Offener Power-Rack-Datensatz (CSV & JSON)",
    desc: "Millimeternormierte Datensätze zu Power Racks, Zubehör, geprüften Kompatibilitäten und Quellen frei als CSV und JSON herunterladen.",
  },
  fr: {
    title: "Données ouvertes Power Racks (CSV & JSON)",
    desc: "Téléchargez sous licence MIT les fichiers CSV et JSON des racks, accessoires, compatibilités vérifiées et sources documentées.",
  },
  es: {
    title: "Datos abiertos de Power Racks (CSV y JSON)",
    desc: "Descarga bajo licencia MIT los archivos CSV y JSON con especificaciones en mm, accesorios, compatibilidades verificadas y fuentes.",
  },
  ja: {
    title: "パワーラック開放データセット (CSV / JSON)",
    desc: "実測ミリ規格・アタッチメント・互換検証レコード・出典一覧を MIT ライセンスの CSV / JSON 形式で無料公開。",
  },
  zh: {
    title: "深蹲架与配件开放数据集（CSV / JSON）",
    desc: "免费下载 MIT 协议开源的毫米真值深蹲架、配件、实测兼容覆写与来源留证 CSV / JSON 原始数据包。",
  },
};

function formatCompactMm(value: number): string {
  return String(roundTo(value, 2));
}

function formatRackSpecTag(series: RackSeries | undefined): string {
  if (series === undefined) return "";
  return `${formatCompactMm(series.tube_front_mm)}×${formatCompactMm(series.tube_side_mm)} mm`;
}

function formatAttachmentSpecTag(attachment: Attachment): string {
  const parts: string[] = [];
  if (attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null) {
    parts.push(
      `${formatCompactMm(attachment.target_tube_front_mm)}×${formatCompactMm(attachment.target_tube_side_mm)} mm`,
    );
  }
  if (attachment.pin_diameter_mm !== null) {
    parts.push(`${formatCompactMm(attachment.pin_diameter_mm)} mm`);
  }
  return parts.join(", ");
}

function resolveCleanOgAlt(rawAlt: string | null | undefined, brand: Brand | undefined, fallback: string): string {
  if (rawAlt === null || rawAlt === undefined || rawAlt.trim().length === 0) {
    return fallback;
  }
  if (brand !== undefined && hasDuplicateBrandPrefix(rawAlt, brand.name)) {
    return fallback;
  }
  return rawAlt;
}

function buildBrandFallbackDescription(
  locale: Locale,
  brandName: string,
  modelCount: number,
  attachmentCount: number,
): string {
  const m = String(modelCount);
  const a = String(attachmentCount);
  switch (locale) {
    case "en":
      return `${brandName} upright specifications covering ${m} power racks and ${a} attachments verified in exact millimeters.`;
    case "de":
      return `${brandName}: ${m} Power Racks und ${a} Zubehörteile mit millimetergenau erfassten Pfosten- und Lochmaßen.`;
    case "fr":
      return `${brandName} : ${m} power racks et ${a} accessoires avec cotes de montants et perçages vérifiées au millimètre.`;
    case "es":
      return `${brandName}: ${m} power racks y ${a} accesorios con medidas de postes y orificios verificadas en milímetros.`;
    case "ja":
      return `${brandName}のパワーラック ${m} 機種およびアタッチメント ${a} 点の実測ミリ規格・互換性一覧。`;
    case "zh":
      return `${brandName} 品牌规格库，涵盖 ${m} 款深蹲架与 ${a} 款配件的毫米真值立柱与孔距数据。`;
  }
}

function buildCountryTitle(locale: Locale, countryName: string, code: CountryCode): string {
  switch (locale) {
    case "en":
      return `${countryName} (${code}) — Power Rack Brands`;
    case "de":
      return `${countryName} (${code}) — Power-Rack-Marken`;
    case "fr":
      return `${countryName} (${code}) — Marques de racks`;
    case "es":
      return `${countryName} (${code}) — Marcas de racks`;
    case "ja":
      return `${countryName}（${code}）のパワーラックブランド`;
    case "zh":
      return `${countryName}（${code}）深蹲架品牌与规格`;
  }
}

function buildCountryDescription(
  locale: Locale,
  countryName: string,
  brandCount: number,
  modelCount: number,
  attachmentCount: number,
): string {
  const b = String(brandCount);
  const m = String(modelCount);
  const a = String(attachmentCount);
  switch (locale) {
    case "en":
      return `${countryName} hosts ${b} brands with ${m} power racks and ${a} tracked attachments verified in exact millimeters.`;
    case "de":
      return `${countryName}: ${b} Marken, ${m} Power Racks und ${a} Zubehörteile mit millimetergenauen Spezifikationen.`;
    case "fr":
      return `${countryName} regroupe ${b} marques, ${m} power racks et ${a} accessoires vérifiés au millimètre.`;
    case "es":
      return `${countryName} reúne ${b} marcas, ${m} power racks y ${a} accesorios verificados en milímetros.`;
    case "ja":
      return `${countryName}拠点の ${b} ブランド、計 ${m} 機種のパワーラックと ${a} 点のアタッチメントを実測ミリ規格で収録。`;
    case "zh":
      return `${countryName}共有 ${b} 个品牌入库，涵盖 ${m} 款深蹲架与 ${a} 款配件的毫米真值规格数据。`;
  }
}

function buildRackVsDescription(
  locale: Locale,
  leftName: string,
  leftSeries: RackSeries,
  leftModel: RackModel,
  rightName: string,
  rightSeries: RackSeries,
  rightModel: RackModel,
): string {
  const lt = formatRackSpecTag(leftSeries);
  const rt = formatRackSpecTag(rightSeries);
  const lh = `${formatCompactMm(leftSeries.hole_diameter_mm)} mm`;
  const rh = `${formatCompactMm(rightSeries.hole_diameter_mm)} mm`;
  const ls = `${formatCompactMm(leftSeries.hole_spacing_main_mm)} mm`;
  const rs = `${formatCompactMm(rightSeries.hole_spacing_main_mm)} mm`;
  const sameTube =
    Math.abs(leftSeries.tube_front_mm - rightSeries.tube_front_mm) < 0.05 &&
    Math.abs(leftSeries.tube_side_mm - rightSeries.tube_side_mm) < 0.05;
  const widthNote =
    leftModel.inside_width_mm !== null && rightModel.inside_width_mm !== null
      ? {
          lw: `${formatCompactMm(leftModel.inside_width_mm)} mm`,
          rw: `${formatCompactMm(rightModel.inside_width_mm)} mm`,
        }
      : null;

  switch (locale) {
    case "en": {
      const widthPart = widthNote !== null ? ` Inside width: ${widthNote.lw} vs ${widthNote.rw}.` : "";
      return sameTube
        ? `${leftName} vs ${rightName}: both use ${lt} uprights (${lh} vs ${rh} holes, ${ls} vs ${rs} spacing).${widthPart}`
        : `${leftName} (${lt}, ${lh} holes, ${ls} pitch) vs ${rightName} (${rt}, ${rh} holes, ${rs} pitch).${widthPart}`;
    }
    case "de": {
      const widthPart = widthNote !== null ? ` Innenbreite: ${widthNote.lw} vs. ${widthNote.rw}.` : "";
      return sameTube
        ? `${leftName} vs. ${rightName}: beide mit ${lt}-Pfosten (${lh} vs. ${rh} Bohrung, ${ls} vs. ${rs} Raster).${widthPart}`
        : `${leftName} (${lt}, ${lh}-Loch, ${ls} Abstand) vs. ${rightName} (${rt}, ${rh}-Loch, ${rs} Abstand).${widthPart}`;
    }
    case "fr": {
      const widthPart = widthNote !== null ? ` Largeur intérieure : ${widthNote.lw} vs ${widthNote.rw}.` : "";
      return sameTube
        ? `${leftName} vs ${rightName} : montants ${lt} communs (trous ${lh} vs ${rh}, entraxe ${ls} vs ${rs}).${widthPart}`
        : `${leftName} (${lt}, trous ${lh}, entraxe ${ls}) vs ${rightName} (${rt}, trous ${rh}, entraxe ${rs}).${widthPart}`;
    }
    case "es": {
      const widthPart = widthNote !== null ? ` Ancho interior: ${widthNote.lw} frente a ${widthNote.rw}.` : "";
      return sameTube
        ? `${leftName} frente a ${rightName}: ambos usan postes ${lt} (orificios ${lh} vs ${rh}, paso ${ls} vs ${rs}).${widthPart}`
        : `${leftName} (${lt}, orificios ${lh}, paso ${ls}) frente a ${rightName} (${rt}, orificios ${rh}, paso ${rs}).${widthPart}`;
    }
    case "ja": {
      const widthPart = widthNote !== null ? ` 内幅比較: ${widthNote.lw} / ${widthNote.rw}。` : "";
      return sameTube
        ? `${leftName} と ${rightName} の比較：ともに ${lt} 支柱（穴径 ${lh} 対 ${rh}、ピッチ ${ls} 対 ${rs}）。${widthPart}`
        : `${leftName}（${lt}・${lh} 穴・ピッチ ${ls}）と ${rightName}（${rt}・${rh} 穴・ピッチ ${rs}）の実測公差比較。${widthPart}`;
    }
    case "zh": {
      const widthPart = widthNote !== null ? `内宽对比：${widthNote.lw} vs ${widthNote.rw}。` : "";
      return sameTube
        ? `${leftName} 对比 ${rightName}：均为 ${lt} 立柱（孔径 ${lh} vs ${rh}，主孔距 ${ls} vs ${rs}）。${widthPart}`
        : `${leftName}（${lt}、${lh} 孔径、${ls} 孔距）对比 ${rightName}（${rt}、${rh} 孔径、${rs} 孔距）的毫米公差与兼容性差异。${widthPart}`;
    }
  }
}

function buildAttachmentVsDescription(
  locale: Locale,
  leftName: string,
  leftAtt: Attachment,
  rightName: string,
  rightAtt: Attachment,
): string {
  const ls = formatAttachmentSpecTag(leftAtt) || leftAtt.mount_type;
  const rs = formatAttachmentSpecTag(rightAtt) || rightAtt.mount_type;
  switch (locale) {
    case "en":
      return `${leftName} (${ls}) vs ${rightName} (${rs}): compare pin size, upright wrap tolerance, mount style, and cross-brand rack fit.`;
    case "de":
      return `${leftName} (${ls}) vs. ${rightName} (${rs}): Vergleich von Bolzenmaß, Pfostentoleranz, Montageart und Rack-Kompatibilität.`;
    case "fr":
      return `${leftName} (${ls}) vs ${rightName} (${rs}) : comparatif du diamètre d'axe, des tolérances de montant et de la compatibilité.`;
    case "es":
      return `${leftName} (${ls}) frente a ${rightName} (${rs}): compara pasador, tolerancia de poste, montaje y compatibilidad entre racks.`;
    case "ja":
      return `${leftName}（${ls}）と ${rightName}（${rs}）のピン径・適合支柱公差・固定方式・他社ラック互換性を比較。`;
    case "zh":
      return `${leftName}（${ls}）对比 ${rightName}（${rs}）：核验插销直径、立柱包覆公差、装卡方式与跨品牌深蹲架兼容性。`;
  }
}

export function buildRacksIndexMetadata(locale: Locale): Metadata {
  const meta = RACKS_INDEX_META[locale];
  return buildPageMetadata({
    locale,
    routePath: "/racks/",
    title: meta.title,
    description: meta.desc(getAllModels().length),
  });
}

export function buildRackDetailMetadata(locale: Locale, slug: string): Metadata {
  const model = getModelBySlug(slug);
  if (model === undefined) {
    return buildRacksIndexMetadata(locale);
  }
  const brand = getBrandBySlug(model.brand_slug);
  const series = getSeriesById(model.series_id);
  const copy = getCatalogCopy(locale);
  const productName = brand !== undefined ? formatBrandProductName(brand.name, model.name) : model.name;
  const specTag = formatRackSpecTag(series);
  const title =
    specTag.length > 0
      ? `${productName} (${specTag}) — ${RACK_DETAIL_SUFFIX[locale]}`
      : `${productName} — ${RACK_DETAIL_SUFFIX[locale]}`;
  const description =
    brand !== undefined && series !== undefined
      ? buildLocalizedRackFactSentence(
          locale,
          brand,
          series,
          model,
          getVariantsByModel(model.slug),
          getDefaultUnitSystem(locale),
          copy.structureTypes[model.structure_type],
        )
      : (model.summary_fact ?? title);

  return buildPageMetadata({
    locale,
    routePath: `/racks/${model.slug}/`,
    title,
    description,
    ogImagePath: model.image_public_path ?? undefined,
    ogImageAlt: resolveCleanOgAlt(model.image_alt, brand, productName),
  });
}

export function buildAttachmentsIndexMetadata(locale: Locale): Metadata {
  const meta = ATTACHMENTS_INDEX_META[locale];
  return buildPageMetadata({
    locale,
    routePath: "/attachments/",
    title: meta.title,
    description: meta.desc(getAllAttachments().length),
  });
}

export function buildAttachmentDetailMetadata(locale: Locale, slug: string): Metadata {
  const attachment = getAttachmentBySlug(slug);
  if (attachment === undefined) {
    return buildAttachmentsIndexMetadata(locale);
  }
  const brand = getBrandBySlug(attachment.brand_slug);
  const productName = brand !== undefined ? formatBrandProductName(brand.name, attachment.name) : attachment.name;
  const specTag = formatAttachmentSpecTag(attachment);
  const title =
    specTag.length > 0
      ? `${productName} (${specTag}) — ${ATTACHMENT_DETAIL_SUFFIX[locale]}`
      : `${productName} — ${ATTACHMENT_DETAIL_SUFFIX[locale]}`;
  const copy = getCatalogCopy(locale);
  const description =
    brand !== undefined
      ? buildLocalizedAttachmentFactSentence(
          locale,
          brand,
          attachment,
          getDefaultUnitSystem(locale),
          copy.attachmentCategories[attachment.category],
          copy.mountTypes[attachment.mount_type],
        )
      : (attachment.notes ?? title);

  return buildPageMetadata({
    locale,
    routePath: `/attachments/${attachment.slug}/`,
    title,
    description,
    ogImagePath: attachment.image_public_path ?? undefined,
    ogImageAlt: resolveCleanOgAlt(attachment.image_alt, brand, productName),
  });
}

export function buildCompareMetadata(locale: Locale): Metadata {
  const copy = getCatalogCopy(locale);
  return buildPageMetadata({
    locale,
    routePath: "/compare/",
    title: copy.compare.title,
    description: copy.compare.subtitle,
  });
}

export function buildCuratedVsMetadata(locale: Locale, pairSlug: string): Metadata {
  const entry = getCuratedVsByPairSlug(pairSlug);
  if (entry === undefined) {
    return buildCompareMetadata(locale);
  }

  const vsSep = locale === "de" ? "vs." : "vs";
  if (entry.entity_type === "rack_model") {
    const leftModel = getModelBySlug(entry.left_slug);
    const rightModel = getModelBySlug(entry.right_slug);
    const leftBrand = leftModel !== undefined ? getBrandBySlug(leftModel.brand_slug) : undefined;
    const rightBrand = rightModel !== undefined ? getBrandBySlug(rightModel.brand_slug) : undefined;
    const leftSeries = leftModel !== undefined ? getSeriesById(leftModel.series_id) : undefined;
    const rightSeries = rightModel !== undefined ? getSeriesById(rightModel.series_id) : undefined;

    if (leftModel !== undefined && rightModel !== undefined && leftSeries !== undefined && rightSeries !== undefined) {
      const leftName =
        leftBrand !== undefined ? formatBrandProductName(leftBrand.name, leftModel.name) : leftModel.name;
      const rightName =
        rightBrand !== undefined ? formatBrandProductName(rightBrand.name, rightModel.name) : rightModel.name;
      return buildPageMetadata({
        locale,
        routePath: `/vs/${entry.pair_slug}/`,
        title: `${leftName} ${vsSep} ${rightName} — ${VS_DETAIL_SUFFIX[locale]}`,
        description: buildRackVsDescription(
          locale,
          leftName,
          leftSeries,
          leftModel,
          rightName,
          rightSeries,
          rightModel,
        ),
      });
    }
  } else {
    const leftAtt = getAttachmentBySlug(entry.left_slug);
    const rightAtt = getAttachmentBySlug(entry.right_slug);
    const leftBrand = leftAtt !== undefined ? getBrandBySlug(leftAtt.brand_slug) : undefined;
    const rightBrand = rightAtt !== undefined ? getBrandBySlug(rightAtt.brand_slug) : undefined;

    if (leftAtt !== undefined && rightAtt !== undefined) {
      const leftName = leftBrand !== undefined ? formatBrandProductName(leftBrand.name, leftAtt.name) : leftAtt.name;
      const rightName =
        rightBrand !== undefined ? formatBrandProductName(rightBrand.name, rightAtt.name) : rightAtt.name;
      return buildPageMetadata({
        locale,
        routePath: `/vs/${entry.pair_slug}/`,
        title: `${leftName} ${vsSep} ${rightName} — ${VS_DETAIL_SUFFIX[locale]}`,
        description: buildAttachmentVsDescription(locale, leftName, leftAtt, rightName, rightAtt),
      });
    }
  }

  return buildPageMetadata({
    locale,
    routePath: `/vs/${entry.pair_slug}/`,
    title: `${entry.title} — ${VS_DETAIL_SUFFIX[locale]}`,
    description: `${entry.title} — ${entry.highlight_reason}`,
  });
}

export function buildBrandsIndexMetadata(locale: Locale): Metadata {
  const meta = BRANDS_INDEX_META[locale];
  return buildPageMetadata({
    locale,
    routePath: "/brands/",
    title: meta.title,
    description: meta.desc(getAllBrands().length),
  });
}

export function buildBrandDetailMetadata(locale: Locale, slug: string): Metadata {
  const brand = getBrandBySlug(slug);
  if (brand === undefined) {
    return buildBrandsIndexMetadata(locale);
  }
  const localizedSummary = getLocalizedBrandSummary(brand, locale);
  const modelCount = getAllModels().filter((m) => m.brand_slug === brand.slug).length;
  const attachmentCount = getAllAttachments().filter((a) => a.brand_slug === brand.slug).length;
  return buildPageMetadata({
    locale,
    routePath: `/brands/${brand.slug}/`,
    title: `${brand.name} — ${BRAND_DETAIL_SUFFIX[locale]}`,
    description:
      localizedSummary !== undefined && localizedSummary.trim().length > 0
        ? localizedSummary
        : buildBrandFallbackDescription(locale, brand.name, modelCount, attachmentCount),
  });
}

export function buildCountriesIndexMetadata(locale: Locale): Metadata {
  const meta = COUNTRIES_INDEX_META[locale];
  return buildPageMetadata({
    locale,
    routePath: "/countries/",
    title: meta.title,
    description: meta.desc(getCountriesSummary().length),
  });
}

export function buildCountryDetailMetadata(locale: Locale, rawCode: string): Metadata {
  const upper = rawCode.toUpperCase() as CountryCode;
  const summary = getCountrySummaryByCode(upper);
  if (summary === undefined) {
    return buildCountriesIndexMetadata(locale);
  }
  const copy = getCatalogCopy(locale);
  const countryName = copy.countriesMap[summary.code] ?? summary.code;
  return buildPageMetadata({
    locale,
    routePath: `/countries/${summary.code.toLowerCase()}/`,
    title: buildCountryTitle(locale, countryName, summary.code),
    description: buildCountryDescription(
      locale,
      countryName,
      summary.brandCount,
      summary.modelCount,
      summary.attachmentCount,
    ),
  });
}

export function buildGuidesIndexMetadata(locale: Locale): Metadata {
  const meta = GUIDES_INDEX_META[locale];
  return buildPageMetadata({
    locale,
    routePath: "/guides/",
    title: meta.title,
    description: meta.desc,
  });
}

export function buildGuideDetailMetadata(locale: Locale, slug: string): Metadata {
  const guide = getGuideBySlug(slug, locale);
  if (guide === undefined) {
    return buildGuidesIndexMetadata(locale);
  }
  return buildPageMetadata({
    locale,
    routePath: `/guides/${guide.slug}/`,
    title: guide.title,
    description: guide.summary,
    ogType: "article",
  });
}

export function buildGlossaryMetadata(locale: Locale): Metadata {
  const meta = GLOSSARY_INDEX_META[locale];
  return buildPageMetadata({
    locale,
    routePath: "/glossary/",
    title: meta.title,
    description: meta.desc,
  });
}

export function buildOpenDataMetadata(locale: Locale): Metadata {
  const meta = OPEN_DATA_INDEX_META[locale];
  return buildPageMetadata({
    locale,
    routePath: "/data/",
    title: meta.title,
    description: meta.desc,
  });
}

export function buildTrustPageMetadata(locale: Locale, page: TrustPageSlug): Metadata {
  return buildPageMetadata({
    locale,
    routePath: `/${page}/`,
    title: getTrustPageTitle(locale, page),
    description: getTrustPageDescription(locale, page),
  });
}
