import { createMessageFormatter, type MessageDictionary, type MessageValues } from "@powerrack/catalog/formatter";
import {
  buildLocalizedPath,
  DEFAULT_LOCALE,
  isSupportedLocale,
  LOCALE_REGISTRY,
  LOCALES,
  normalizeRoutePath,
  type Locale,
  type LocaleConfig,
} from "@powerrack/catalog/locales";

export interface SiteTranslator {
  readonly locale: Locale;
  readonly config: LocaleConfig;
  readonly t: (key: string, values?: MessageValues) => string;
  readonly has: (key: string) => boolean;
  readonly path: (routePath: string) => string;
  readonly formatDate: (isoDate: string) => string;
  readonly formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
}

/**
 * 纯无数据导入的翻译器构造工厂：仅消费当前语种词典，避免客户端打包全部 6 语词典或站内长文。
 */
export function createSiteTranslator(
  locale: Locale,
  messages: MessageDictionary,
  fallbackMessages?: MessageDictionary,
): SiteTranslator {
  const formatter = createMessageFormatter(locale, messages, fallbackMessages);
  const config = LOCALE_REGISTRY[locale];
  const dateFormatter = new Intl.DateTimeFormat(config.htmlLang, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  return {
    locale,
    config,
    t: (key, values) => formatter.format(key, values),
    has: (key) => formatter.hasKey(key),
    path: (routePath) => buildLocalizedPath(locale, routePath),
    formatDate: (isoDate) => {
      const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
      if (Number.isNaN(parsed.getTime())) {
        return isoDate;
      }
      return dateFormatter.format(parsed);
    },
    formatNumber: (value, options) => new Intl.NumberFormat(config.htmlLang, options).format(value),
  };
}

/**
 * 从当前浏览器路径剥离语言前缀，还原语言无关的站内规范路径。
 */
export function stripLocalePrefix(pathname: string): string {
  const normalized = normalizeRoutePath(pathname);
  const suffixIndex = normalized.search(/[?#]/);
  const pathPart = suffixIndex === -1 ? normalized : normalized.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? "" : normalized.slice(suffixIndex);
  const segments = pathPart.split("/").filter((seg) => seg.length > 0);
  const firstSegment = segments[0];
  if (firstSegment !== undefined && firstSegment !== DEFAULT_LOCALE && isSupportedLocale(firstSegment)) {
    const rest = segments.slice(1).join("/");
    const basePath = rest.length === 0 ? "/" : `/${rest}/`;
    return `${basePath}${suffix}`;
  }
  const cleanBase = segments.length === 0 ? "/" : `/${segments.join("/")}/`;
  return `${cleanBase}${suffix}`;
}

/**
 * 根据路径前缀识别当前语种（无前缀则默认为英文）。
 */
export function detectLocaleFromPathname(pathname: string): Locale {
  const segments = pathname.split("/").filter((seg) => seg.length > 0);
  const firstSegment = segments[0];
  if (firstSegment !== undefined && firstSegment !== DEFAULT_LOCALE && isSupportedLocale(firstSegment)) {
    return firstSegment;
  }
  return DEFAULT_LOCALE;
}

/**
 * 保持当前子路径不变，切换至目标语种 URL；若位于 404 / _not-found 系统页则回退到目标语种首页，杜绝死链。
 */
export function switchLocalePath(pathname: string, targetLocale: Locale): string {
  const routePath = stripLocalePrefix(pathname);
  const pathOnly = routePath.replace(/[?#].*$/, "");
  if (pathOnly === "/_not-found/" || pathOnly === "/404/" || pathOnly === "/404.html/") {
    return buildLocalizedPath(targetLocale, "/");
  }
  return buildLocalizedPath(targetLocale, routePath);
}

/**
 * 公共壳层补充六语文案（严禁出现 "App" 字样与任何状态废话）。
 */
export interface ShellCopy {
  readonly skipToContent: string;
  readonly primaryNavAria: string;
  readonly searchPlaceholder: string;
  readonly searchButtonLabel: string;
  readonly searchModalTitle: string;
  readonly searchEmptyHint: string;
  readonly searchNoExactMatch: string;
  readonly searchGroupTools: string;
  readonly searchGroupRacks: string;
  readonly searchGroupAttachments: string;
  readonly searchGroupBrands: string;
  readonly searchGroupGuides: string;
  readonly clearSearch: string;
  readonly unitGroupAria: string;
  readonly languageAria: string;
  readonly themeToggleLight: string;
  readonly themeToggleDark: string;
  readonly menuOpenLabel: string;
  readonly menuCloseLabel: string;
  readonly drawerToolsHeading: string;
  readonly drawerReferenceHeading: string;
  readonly drawerPreferencesHeading: string;
  readonly footerGuides: string;
  readonly footerCompare: string;
  readonly footerAbout: string;
  readonly footerOpenData: string;
  readonly footerCountries: string;
  readonly footerGlossary: string;
  readonly footerContact: string;
  readonly footerDisclosure: string;
  readonly footerDisclaimer: string;
  readonly footerPrivacy: string;
  readonly footerDisclosurePrefix: string;
  readonly amazonAssociateDisclosure: string;
}

const SHELL_COPY_BY_LOCALE: Record<Locale, ShellCopy> = {
  en: {
    skipToContent: "Skip to main content",
    primaryNavAria: "Primary navigation",
    searchPlaceholder: "Search racks, attachments, brands...",
    searchButtonLabel: "Open quick search",
    searchModalTitle: "Quick Search",
    searchEmptyHint: "Jump directly to a rack model, attachment, brand, or engineering tool.",
    searchNoExactMatch: "No exact match — closest entries:",
    searchGroupTools: "Tools",
    searchGroupRacks: "Power Racks",
    searchGroupAttachments: "Attachments",
    searchGroupBrands: "Brands",
    searchGroupGuides: "Guides",
    clearSearch: "Clear search",
    unitGroupAria: "Measurement unit system",
    languageAria: "Select language",
    themeToggleLight: "Switch to light theme",
    themeToggleDark: "Switch to dark theme",
    menuOpenLabel: "Open navigation menu",
    menuCloseLabel: "Close navigation menu",
    drawerToolsHeading: "Navigation",
    drawerReferenceHeading: "Reference",
    drawerPreferencesHeading: "Units & Language",
    footerGuides: "Guides",
    footerCompare: "Compare",
    footerAbout: "About",
    footerOpenData: "Open Data",
    footerCountries: "Countries",
    footerGlossary: "Glossary",
    footerContact: "Contact",
    footerDisclosure: "Disclosure",
    footerDisclaimer: "Disclaimer",
    footerPrivacy: "Privacy",
    footerDisclosurePrefix: "Disclosure & Safety:",
    amazonAssociateDisclosure: "As an Amazon Associate I earn from qualifying purchases.",
  },
  de: {
    skipToContent: "Zum Hauptinhalt springen",
    primaryNavAria: "Hauptnavigation",
    searchPlaceholder: "Racks, Zubehör, Marken suchen...",
    searchButtonLabel: "Schnellsuche öffnen",
    searchModalTitle: "Schnellsuche",
    searchEmptyHint: "Direkt zu Power-Rack-Modellen, Zubehör, Marken oder Rechnern springen.",
    searchNoExactMatch: "Kein exakter Treffer — ähnlichste Einträge:",
    searchGroupTools: "Werkzeuge",
    searchGroupRacks: "Power Racks",
    searchGroupAttachments: "Zubehör",
    searchGroupBrands: "Marken",
    searchGroupGuides: "Ratgeber",
    clearSearch: "Suche leeren",
    unitGroupAria: "Maßeinheitensystem",
    languageAria: "Sprache wählen",
    themeToggleLight: "Zum hellen Design wechseln",
    themeToggleDark: "Zum dunklen Design wechseln",
    menuOpenLabel: "Navigationsmenü öffnen",
    menuCloseLabel: "Navigationsmenü schließen",
    drawerToolsHeading: "Navigation",
    drawerReferenceHeading: "Referenz",
    drawerPreferencesHeading: "Einheiten & Sprache",
    footerGuides: "Ratgeber",
    footerCompare: "Vergleich",
    footerAbout: "Über uns",
    footerOpenData: "Offene Daten",
    footerCountries: "Länder",
    footerGlossary: "Glossar",
    footerContact: "Kontakt",
    footerDisclosure: "Offenlegung",
    footerDisclaimer: "Haftungshinweis",
    footerPrivacy: "Datenschutz",
    footerDisclosurePrefix: "Hinweis & Sicherheit:",
    amazonAssociateDisclosure: "Als Amazon-Partner verdiene ich an qualifizierten Verkäufen.",
  },
  fr: {
    skipToContent: "Aller au contenu principal",
    primaryNavAria: "Navigation principale",
    searchPlaceholder: "Rechercher racks, accessoires, marques...",
    searchButtonLabel: "Ouvrir la recherche rapide",
    searchModalTitle: "Recherche rapide",
    searchEmptyHint: "Accédez directement aux racks, accessoires, marques ou outils techniques.",
    searchNoExactMatch: "Aucun résultat exact — entrées les plus proches :",
    searchGroupTools: "Outils",
    searchGroupRacks: "Power Racks",
    searchGroupAttachments: "Accessoires",
    searchGroupBrands: "Marques",
    searchGroupGuides: "Guides",
    clearSearch: "Effacer la recherche",
    unitGroupAria: "Système d'unités",
    languageAria: "Choisir la langue",
    themeToggleLight: "Passer au thème clair",
    themeToggleDark: "Passer au thème sombre",
    menuOpenLabel: "Ouvrir le menu de navigation",
    menuCloseLabel: "Fermer le menu de navigation",
    drawerToolsHeading: "Navigation",
    drawerReferenceHeading: "Référence",
    drawerPreferencesHeading: "Unités et langue",
    footerGuides: "Guides",
    footerCompare: "Comparer",
    footerAbout: "À propos",
    footerOpenData: "Données ouvertes",
    footerCountries: "Pays",
    footerGlossary: "Glossaire",
    footerContact: "Contact",
    footerDisclosure: "Transparence",
    footerDisclaimer: "Sécurité",
    footerPrivacy: "Confidentialité",
    footerDisclosurePrefix: "Transparence et sécurité :",
    amazonAssociateDisclosure:
      "En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises.",
  },
  es: {
    skipToContent: "Ir al contenido principal",
    primaryNavAria: "Navegación principal",
    searchPlaceholder: "Buscar racks, accesorios, marcas...",
    searchButtonLabel: "Abrir búsqueda rápida",
    searchModalTitle: "Búsqueda rápida",
    searchEmptyHint: "Accede directamente a racks, accesorios, marcas o calculadoras técnicas.",
    searchNoExactMatch: "Sin coincidencia exacta — resultados más cercanos:",
    searchGroupTools: "Herramientas",
    searchGroupRacks: "Power Racks",
    searchGroupAttachments: "Accesorios",
    searchGroupBrands: "Marcas",
    searchGroupGuides: "Guías",
    clearSearch: "Borrar búsqueda",
    unitGroupAria: "Sistema de unidades",
    languageAria: "Seleccionar idioma",
    themeToggleLight: "Cambiar a tema claro",
    themeToggleDark: "Cambiar a tema oscuro",
    menuOpenLabel: "Abrir menú de navegación",
    menuCloseLabel: "Cerrar menú de navegación",
    drawerToolsHeading: "Navegación",
    drawerReferenceHeading: "Referencia",
    drawerPreferencesHeading: "Unidades e idioma",
    footerGuides: "Guías",
    footerCompare: "Comparar",
    footerAbout: "Acerca de",
    footerOpenData: "Datos abiertos",
    footerCountries: "Países",
    footerGlossary: "Glosario",
    footerContact: "Contacto",
    footerDisclosure: "Divulgación",
    footerDisclaimer: "Aviso de seguridad",
    footerPrivacy: "Privacidad",
    footerDisclosurePrefix: "Divulgación y seguridad:",
    amazonAssociateDisclosure:
      "En calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.",
  },
  ja: {
    skipToContent: "メインコンテンツへ移動",
    primaryNavAria: "メインナビゲーション",
    searchPlaceholder: "ラック・アタッチメント・ブランドを検索...",
    searchButtonLabel: "クイック検索を開く",
    searchModalTitle: "クイック検索",
    searchEmptyHint: "パワーラック、アタッチメント、ブランド、検証ツールへ素早く移動できます。",
    searchNoExactMatch: "完全一致はありません — 近い候補:",
    searchGroupTools: "ツール",
    searchGroupRacks: "パワーラック",
    searchGroupAttachments: "アタッチメント",
    searchGroupBrands: "ブランド",
    searchGroupGuides: "ガイド",
    clearSearch: "検索をクリア",
    unitGroupAria: "単位系の切替",
    languageAria: "言語を選択",
    themeToggleLight: "ライトテーマに切替",
    themeToggleDark: "ダークテーマに切替",
    menuOpenLabel: "ナビゲーションメニューを開く",
    menuCloseLabel: "ナビゲーションメニューを閉じる",
    drawerToolsHeading: "ナビゲーション",
    drawerReferenceHeading: "リファレンス",
    drawerPreferencesHeading: "単位・言語設定",
    footerGuides: "ガイド",
    footerCompare: "比較",
    footerAbout: "サイトについて",
    footerOpenData: "オープンデータ",
    footerCountries: "生産国別",
    footerGlossary: "用語集",
    footerContact: "お問い合わせ",
    footerDisclosure: "アフィリエイト開示",
    footerDisclaimer: "安全免責事項",
    footerPrivacy: "プライバシー",
    footerDisclosurePrefix: "開示・安全上の注意:",
    amazonAssociateDisclosure: "Amazonのアソシエイトとして、PowerRackWikiは適格販売により収入を得ています。",
  },
  zh: {
    skipToContent: "跳至主要内容",
    primaryNavAria: "主导航",
    searchPlaceholder: "搜索深蹲架、配件、品牌...",
    searchButtonLabel: "打开快速搜索",
    searchModalTitle: "快速搜索",
    searchEmptyHint: "直达深蹲架型号、配件、品牌页或兼容与车库空间计算工具。",
    searchNoExactMatch: "无完全匹配结果 — 最相近条目：",
    searchGroupTools: "核心工具",
    searchGroupRacks: "深蹲架",
    searchGroupAttachments: "配件",
    searchGroupBrands: "品牌",
    searchGroupGuides: "选购指南",
    clearSearch: "清空搜索",
    unitGroupAria: "切换公英制单位",
    languageAria: "选择语言",
    themeToggleLight: "切换浅色主题",
    themeToggleDark: "切换深色主题",
    menuOpenLabel: "打开导航菜单",
    menuCloseLabel: "关闭导航菜单",
    drawerToolsHeading: "主导航",
    drawerReferenceHeading: "百科与数据",
    drawerPreferencesHeading: "单位与语言",
    footerGuides: "选购指南",
    footerCompare: "对比",
    footerAbout: "关于本站",
    footerOpenData: "开放数据",
    footerCountries: "品牌产地",
    footerGlossary: "术语表",
    footerContact: "联系反馈",
    footerDisclosure: "联盟披露",
    footerDisclaimer: "安全免责",
    footerPrivacy: "隐私说明",
    footerDisclosurePrefix: "透明披露与安全提示：",
    amazonAssociateDisclosure:
      "作为亚马逊联盟成员，本站通过符合条件的推广订单获得佣金收益（As an Amazon Associate I earn from qualifying purchases.）。",
  },
};

export function getShellCopy(locale: Locale): ShellCopy {
  return SHELL_COPY_BY_LOCALE[locale];
}

export { buildLocalizedPath, DEFAULT_LOCALE, isSupportedLocale, LOCALE_REGISTRY, LOCALES };
export type { Locale, LocaleConfig };
