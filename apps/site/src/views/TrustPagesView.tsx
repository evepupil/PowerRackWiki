import Link from "next/link";
import type { Locale } from "@powerrack/catalog";

import { getCatalogCopy } from "@/components/catalog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { getCatalogCore, getSiteConfig } from "@/lib/data";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export type TrustPageSlug = "about" | "contact" | "disclosure" | "disclaimer" | "privacy";

export interface TrustPagesViewProps {
  readonly locale: Locale;
  readonly page: TrustPageSlug;
}

interface TrustSection {
  readonly heading: string;
  readonly body: string;
}

interface TrustPageDoc {
  readonly title: string;
  readonly lead: string;
  readonly sections: readonly TrustSection[];
}

const TRUST_CONTENT: Record<Locale, Record<TrustPageSlug, TrustPageDoc>> = {
  en: {
    about: {
      title: "About PowerRackWiki",
      lead: "An independent engineering specification database, cross-brand attachment compatibility matrix, and 2D garage clearance planner built for home gym owners worldwide.",
      sections: [
        {
          heading: "Millimeter-First Methodology",
          body: "Manufacturers frequently market both 76.2 mm (true 3×3 inch) and 75.0 mm (metric) steel tubing under the same '3×3' label. PowerRackWiki normalizes every upright cross-section, hole diameter, hole clearance, and vertical hole spacing to exact millimeter values so cross-brand fit checks distinguish one-way shim fits from physical interference.",
        },
        {
          heading: "Evidence & Tri-State Transparency",
          body: "Every specification carries a verification date and source tier (Official Spec, Caliper Measured, Community Verified, or Estimated). When a manufacturer omits a measurement or two sources disagree, we display explicit missing or conflict states rather than guessing.",
        },
        {
          heading: "Editorial Independence",
          body: "The Compatibility Matrix, 2D Garage Space Simulator, and Open Data downloads remain completely free of sponsored placements and affiliate buttons. Specifications and fit verdicts are computed strictly from documented geometry and caliper overrides.",
        },
      ],
    },
    contact: {
      title: "Contact & Spec Corrections",
      lead: "Found a caliper measurement discrepancy, a new rack generation change, or a verified cross-brand attachment fit? Submit exact measurements and source links so we can audit and update the dataset.",
      sections: [
        {
          heading: "How to Submit a Measurement Correction",
          body: "Include the exact brand, rack series and generation (for example PRx Profile PRO V1 vs V2), digital caliper readings in millimeters for tube width, hole diameter, and hole spacing, plus a link to the official product page or measurement photo.",
        },
        {
          heading: "Dataset Issues & Citations",
          body: "All specification tables are published as static CSV and JSON exports on our Open Data page. Researchers, community moderators, and manufacturers can inspect exact field values directly against manufacturer specification sheets.",
        },
      ],
    },
    disclosure: {
      title: "Affiliate & Commercial Disclosure",
      lead: "How PowerRackWiki funds ongoing specification verification while keeping engineering tools and compatibility verdicts independent.",
      sections: [
        {
          heading: "Amazon Associates & FTC Compliance Statement",
          body: "As an Amazon Associate I earn from qualifying purchases. Some product links on individual rack pages, attachment pages, and comparison pages also use affiliate tracking codes for regional fitness retailers in North America, Europe, the UK, and Japan. Clicking these links and making a purchase may earn PowerRackWiki a small referral commission at no additional cost to you.",
        },
        {
          heading: "Link Rel Attributes & Non-Affiliate Brands",
          body: 'Commercial and affiliate retail links include rel="sponsored nofollow noopener". Brands without public affiliate programs (such as Eleiko and REP Fitness) retain direct official links using rel="noopener noreferrer" alongside transparent same-spec alternatives so our catalog coverage stays unbiased.',
        },
        {
          heading: "Clean Tool & Open Data Rule",
          body: "Our Compatibility Matrix (/compatibility/), 2D Garage Space Simulator (/space-simulator/), and Open Data downloads (/data/) do not display affiliate purchase buttons or promotional popups.",
        },
      ],
    },
    disclaimer: {
      title: "Load-Bearing & Engineering Safety Disclaimer",
      lead: "Strength equipment supports heavy overhead and dropped loads. Always verify manufacturer manuals and hardware integrity before lifting.",
      sections: [
        {
          heading: "Not a Substitute for Manufacturer Ratings",
          body: "PowerRackWiki compatibility verdicts (L1–L4) and 2D garage clearance calculations are informational engineering references. Manufacturing tolerances, powder-coat thickness, bolt wear, and unannounced mid-year revisions can alter real-world fit.",
        },
        {
          heading: "Safety-Critical Attachments (J-Cups, Spotters, Straps)",
          body: "Never load heavy weight onto J-cups, spotter arms, safety straps, or pin-bar safeties that exhibit excessive play, incomplete pin engagement, or unrated adapter bushings. Confirm full pin pass-through and locking clips before every set.",
        },
        {
          heading: "Floor Anchoring & Wall Mounting",
          body: "Wall-mount, folding wall, and narrow-footprint racks often require structural lag bolts into wall studs or concrete floor anchors. Follow the manufacturer's structural installation manual strictly.",
        },
      ],
    },
    privacy: {
      title: "Privacy Notice",
      lead: "PowerRackWiki is a static specification site that runs compatibility checks and 2D blueprint calculations directly inside your browser.",
      sections: [
        {
          heading: "Local Browser Preferences Only",
          body: "Your chosen unit system (in/lb vs mm/kg), preferred shopping region (NA/EU/UK/JP), and light/dark theme preference are stored locally in your browser's localStorage. We do not collect accounts, logins, or personal gym layouts on a server.",
        },
        {
          heading: "Share Links & PNG Blueprint Exports",
          body: "Configuration share links encode room dimensions and rack parameters strictly inside the URL query string. Blueprint PNG exports are rendered locally on an HTML5 canvas inside your browser and never upload images to external servers.",
        },
        {
          heading: "Outbound Retailer Links",
          body: "When you follow an external link to a manufacturer or retail store, that merchant's own privacy and cookie policies apply.",
        },
      ],
    },
  },
  de: {
    about: {
      title: "Über PowerRackWiki",
      lead: "Eine unabhängige technische Spezifikationsdatenbank, markenübergreifende Zubehör-Kompatibilitätsmatrix und ein 2D-Garagen-Raumsimulator für Home-Gyms.",
      sections: [
        {
          heading: "Millimeter-genaue Datengrundlage",
          body: "Hersteller vermarkten sowohl echte 76,2-mm-Zollrohre (3×3\") als auch metrische 75,0-mm-Profile häufig als '3×3'. PowerRackWiki speichert jedes Pfostenprofil, jeden Lochdurchmesser und jeden Lochabstand in exakten Millimetern, um einseitige Passungen sauber von Kollisionen zu trennen.",
        },
        {
          heading: "Transparente Quellen & Prüfdaten",
          body: "Jede Angabe trägt ein Prüfdatum und eine Qualitätsstufe (Herstellerangabe, Messschieber-Messung, Community-geprüft oder geschätzt). Fehlende oder widersprüchliche Werte werden offen gekennzeichnet.",
        },
        {
          heading: "Unabhängigkeit der Rechner",
          body: "Die Kompatibilitätsmatrix, der 2D-Garagen-Simulator und die Offenen Daten bleiben frei von Werbeeinblendungen und Partner-Buttons.",
        },
      ],
    },
    contact: {
      title: "Kontakt & Datenkorrekturen",
      lead: "Messabweichung entdeckt, neue Rack-Generation bemerkt oder eine markenübergreifende Passung mit dem Messschieber geprüft? Reiche exakte Millimeterwerte und Quellen ein.",
      sections: [
        {
          heading: "Korrekturhinweise richtig angeben",
          body: "Bitte nenne Marke, Serie, Generation (z. B. PRx V1 vs. V2), Messwerte in Millimetern für Pfostenbreite, Lochdurchmesser und Lochabstand sowie den offiziellen Produktlink.",
        },
        {
          heading: "Offene Datensätze prüfen",
          body: "Alle Tabellen stehen auf unserer Seite für Offene Daten als CSV und JSON zur freien Überprüfung bereit.",
        },
      ],
    },
    disclosure: {
      title: "Affiliate- & Transparenzhinweis",
      lead: "So finanziert PowerRackWiki die laufende Datenprüfung, während alle technischen Bewertungen neutral bleiben.",
      sections: [
        {
          heading: "Amazon-Partnerprogramm & Hinweis zu Händlerlinks",
          body: "Als Amazon-Partner verdiene ich an qualifizierten Verkäufen. Einige Produkt- und Vergleichsseiten enthalten außerdem Partnerlinks zu Fachhändlern in Nordamerika, Europa, UK und Japan. Bei einem Kauf über diese Links kann PowerRackWiki eine Provision erhalten – ohne Mehrkosten für dich.",
        },
        {
          heading: "Kennzeichnung & Marken ohne Partnerprogramm",
          body: 'Kommerzielle Partnerlinks tragen rel="sponsored nofollow noopener". Marken ohne Partnerprogramm (wie Eleiko oder REP Fitness) behalten direkte Herstellerlinks mit rel="noopener noreferrer".',
        },
        {
          heading: "Saubere Werkzeug- und Datenseiten",
          body: "Auf /compatibility/, /space-simulator/ und /data/ werden weder Werbebanner noch Affiliate-Kaufbuttons eingebunden.",
        },
      ],
    },
    disclaimer: {
      title: "Sicherheits- & Haftungshinweis",
      lead: "Kraftsportgeräte tragen hohe dynamische Lasten. Prüfe vor jedem Training stets die Herstellerfreigaben und die mechanische Sicherung.",
      sections: [
        {
          heading: "Keine Herstellerfreigabe",
          body: "Kompatibilitätsstufen (L1–L4) und 2D-Raummaße dienen der technischen Orientierung. Fertigungstoleranzen, Pulverbeschichtung oder unangekündigte Serienänderungen können die Passform beeinflussen.",
        },
        {
          heading: "Tragende Sicherheitsteile",
          body: "Belaste J-Cups, Spotter-Arme oder Sicherheitsgurte niemals bei unvollständigem Bolzeneingriff, übermäßigem Spiel oder ungeprüften Adapterhülsen.",
        },
      ],
    },
    privacy: {
      title: "Datenschutz",
      lead: "PowerRackWiki ist eine statische Datenbank – alle Kompatibilitäts- und 2D-Raumberechnungen laufen lokal in deinem Browser.",
      sections: [
        {
          heading: "Lokale Browsereinstellungen",
          body: "Einheitensystem (mm/kg oder in/lb), bevorzugte Region und Hell-/Dunkelmodus werden ausschließlich lokal im localStorage deines Browsers gespeichert.",
        },
        {
          heading: "Teilen-Links & PNG-Export",
          body: "Freigabelinks kodieren Raumparameter direkt in der URL. Der PNG-Export des Bauplans erfolgt vollständig lokal im Browser ohne Server-Upload.",
        },
      ],
    },
  },
  fr: {
    about: {
      title: "À propos de PowerRackWiki",
      lead: "Une base technique neutre des spécifications de power racks, une matrice de compatibilité multimarque et un simulateur 2D d'espace de garage.",
      sections: [
        {
          heading: "Approche normalisée au millimètre",
          body: "Les fabricants vendent aussi bien du tube 76,2 mm (3×3 pouces réel) que du 75,0 mm métrique sous l'appellation '3×3'. PowerRackWiki enregistre chaque section, perçage et entraxe au millimètre près pour révéler les compatibilités asymétriques.",
        },
        {
          heading: "Sources et transparence",
          body: "Chaque fiche indique la date de vérification et le niveau de preuve (spécification officielle, mesure au pied à coulisse, vérifié par la communauté). Les données manquantes ou divergentes sont signalées explicitement.",
        },
      ],
    },
    contact: {
      title: "Contact et corrections de fiches",
      lead: "Vous avez mesuré un écart au pied à coulisse ou repéré un changement de génération ? Partagez les cotes exactes en millimètres et la source.",
      sections: [
        {
          heading: "Signaler une mise à jour technique",
          body: "Précisez la marque, la série, la génération, les mesures en millimètres (section de montant, diamètre de trou, entraxe) et l'URL officielle du produit.",
        },
      ],
    },
    disclosure: {
      title: "Transparence et affiliation",
      lead: "Comment PowerRackWiki finance la maintenance des fiches tout en préservant l'indépendance des outils techniques.",
      sections: [
        {
          heading: "Programme Partenaires Amazon et liens marchands",
          body: 'En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises. Certains liens sur les pages produits et comparatifs peuvent générer une commission d\'affiliation sans surcoût pour vous et portent l\'attribut rel="sponsored nofollow noopener", tandis que les liens directs des marques sans affiliation utilisent rel="noopener noreferrer".',
        },
        {
          heading: "Outils et données sans publicité",
          body: "La matrice de compatibilité (/compatibility/), le simulateur 2D (/space-simulator/) et la page Données ouvertes (/data/) ne contiennent aucun lien affilié.",
        },
      ],
    },
    disclaimer: {
      title: "Avertissement de sécurité",
      lead: "Le matériel de musculation supporte des charges lourdes. Vérifiez toujours les manuels du fabricant avant toute utilisation.",
      sections: [
        {
          heading: "Référence technique uniquement",
          body: "Les niveaux L1–L4 et plans 2D sont fournis à titre indicatif. Les tolérances de peinture ou révisions de série peuvent modifier l'ajustement réel.",
        },
        {
          heading: "Organes de sécurité porteurs",
          body: "Ne chargez jamais des J-cups, bras de sécurité ou sangles présentant un engagement de goupille incomplet ou une bague d'adaptation non homologuée.",
        },
      ],
    },
    privacy: {
      title: "Confidentialité",
      lead: "PowerRackWiki est un site statique : les calculs de compatibilité et plans 2D s'exécutent localement dans votre navigateur.",
      sections: [
        {
          heading: "Stockage local uniquement",
          body: "Vos préférences d'unités, de région et de thème clair/sombre sont enregistrées localement dans le navigateur (localStorage). Aucun compte utilisateur n'est requis.",
        },
      ],
    },
  },
  es: {
    about: {
      title: "Acerca de PowerRackWiki",
      lead: "Base de datos técnica independiente de power racks, matriz de compatibilidad multimarca y simulador 2D de espacio para garaje.",
      sections: [
        {
          heading: "Precisión en milímetros",
          body: "Normalizamos cada sección de poste (76,2 mm frente a 75,0 mm o 80,0 mm), diámetro de orificio y paso vertical en milímetros reales para distinguir holguras corregibles con UHMW de interferencias físicas.",
        },
        {
          heading: "Fuentes y verificación",
          body: "Cada especificación muestra su fecha de verificación y nivel de fuente, indicando explícitamente datos no publicados o en conflicto.",
        },
      ],
    },
    contact: {
      title: "Contacto y correcciones técnicas",
      lead: "¿Has detectado una diferencia medida con calibre o un cambio de generación? Envía las medidas exactas en milímetros y el enlace oficial.",
      sections: [
        {
          heading: "Cómo enviar una corrección",
          body: "Incluye marca, serie, generación, medidas en milímetros de poste, orificio y paso, junto con el enlace de la ficha del fabricante.",
        },
      ],
    },
    disclosure: {
      title: "Divulgación de afiliación",
      lead: "Cómo financiamos la verificación continua de especificaciones manteniendo herramientas neutrales.",
      sections: [
        {
          heading: "Programa de Afiliados de Amazon y enlaces comerciales",
          body: 'En calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables. Algunos enlaces en páginas de producto y comparativas incluyen códigos de afiliado con rel="sponsored nofollow noopener" sin coste adicional para ti, mientras que las marcas sin programa de afiliados enlazan directamente con rel="noopener noreferrer". Las herramientas y datos abiertos no incluyen enlaces de afiliados.',
        },
      ],
    },
    disclaimer: {
      title: "Aviso de seguridad y carga",
      lead: "El equipamiento de fuerza soporta cargas elevadas. Consulta siempre las especificaciones y límites del fabricante.",
      sections: [
        {
          heading: "Uso informativo",
          body: "Los niveles L1–L4 y planos 2D son referencias de ingeniería. Verifica siempre el acople completo del pasador y la capacidad de carga antes de entrenar pesado.",
        },
      ],
    },
    privacy: {
      title: "Privacidad",
      lead: "PowerRackWiki funciona de forma estática ejecutando los cálculos directamente en tu navegador.",
      sections: [
        {
          heading: "Preferencias locales",
          body: "Tu unidad de medida, región preferida y tema claro/oscuro se guardan únicamente en el almacenamiento local del navegador.",
        },
      ],
    },
  },
  ja: {
    about: {
      title: "PowerRackWiki について",
      lead: "世界中のホームジム構築者に向けて、パワーラックの実測ミリ規格データベース・他社アタッチメント互換マトリクス・2Dガレージ空間シミュレーターを提供する中立技術サイトです。",
      sections: [
        {
          heading: "実測ミリ基準のデータベース",
          body: "公称「3×3」と表記されていても、米国インチ規格（76.2mm）とメトリック規格（75.0mm）には1.2mmの差があり片方向互換が生じます。当サイトは全モデルを実測ミリ単位で正規化し、穴ピッチの累積ずれまで計算します。",
        },
        {
          heading: "出典明記と欠損値の3分類",
          body: "すべての仕様項目に確認日と信頼区分（公式仕様・ノギス実測・コミュニティ確認）を紐づけ、メーカー非公開・出典間不一致・非該当を明確に区別しています。",
        },
      ],
    },
    contact: {
      title: "お問い合わせ・仕様訂正",
      lead: "ノギス実測値の違い、世代変更、他社アタッチメントの装着確認結果などがあれば、正確なミリ数値と出典URLをご共有ください。",
      sections: [
        {
          heading: "訂正・情報提供のポイント",
          body: "ブランド名・シリーズ・世代（例：PRx V1 / V2）、支柱断面・穴径・穴ピッチの実測ミリ数値、公式製品ページURLを明記いただくと迅速に反映できます。",
        },
      ],
    },
    disclosure: {
      title: "アフィリエイト開示",
      lead: "PowerRackWiki の運営方針および商業リンクの取り扱いについて明示します。",
      sections: [
        {
          heading: "Amazonアソシエイトおよび紹介リンクの取り扱い",
          body: 'Amazonのアソシエイトとして、PowerRackWikiは適格販売により収入を得ています。製品詳細ページや比較ページの一部販売リンクにはアフィリエイト識別子が含まれる場合がありますが、購入者様の負担額が増えることはありません。商業リンクには rel="sponsored nofollow noopener" を、非アフィリエイトブランドの公式直リンクには rel="noopener noreferrer" を付与しています。',
        },
        {
          heading: "ツール・オープンデータの完全中立",
          body: "互換マトリクス（/compatibility/）、2D空間シミュレーター（/space-simulator/）、オープンデータ（/data/）にはアフィリエイトボタンや広告を一切配置していません。",
        },
      ],
    },
    disclaimer: {
      title: "耐荷重・安全上の免責事項",
      lead: "高重量を扱うトレーニング器具の改造や他社パーツ流用は重大な事故につながります。必ずメーカーの公式説明書と耐荷重基準を優先してください。",
      sections: [
        {
          heading: "互換判定・空間検証の位置づけ",
          body: "L1〜L4の互換判定および2Dガレージ図面は技術参考情報です。塗装厚や製造公差、予告ない仕様変更により実物の嵌合が異なる場合があります。",
        },
        {
          heading: "安全重要パーツの注意事項",
          body: "Jカップ、スポッターアーム、セーフティストラップなどの耐荷重パーツは、ピンの完全貫通・ロック確認およびメーカー推奨荷重範囲内での使用を徹底してください。",
        },
      ],
    },
    privacy: {
      title: "プライバシーポリシー",
      lead: "PowerRackWiki は静的サイトとして設計されており、互換判定や2D図面生成はすべてご利用のブラウザ内で完結します。",
      sections: [
        {
          heading: "ブラウザ内ローカル設定のみ保存",
          body: "単位系（mm/kg・in/lb）、地域設定、ライト/ダークテーマはブラウザの localStorage のみに保存されます。アカウント登録や個人データのサーバー送信は行いません。",
        },
      ],
    },
  },
  zh: {
    about: {
      title: "关于 PowerRackWiki",
      lead: "面向全球家庭健身房与力量训练者的中立深蹲架工程规格库、跨品牌配件兼容矩阵与 2D 车库空间模拟器。",
      sections: [
        {
          heading: "毫米真值归一化原则",
          body: "行业内常将真美制 76.2mm（3×3 英寸）与公制 75.0mm 统称为“3×3 方管”。PowerRackWiki 统一以毫米真值记录每一条立柱截面、孔径、孔距与多孔跨距，确保单向垫片兼容与物理卡死清晰可辨。",
        },
        {
          heading: "可核验来源与缺失三分法",
          body: "每一项参数均附核对日期与可信度来源（官网标称、游标卡尺实测、社区验证）。对于官网未公开或多处口径冲突的数值，我们明确标注缺失状态与冲突来源，绝不主观臆测。",
        },
        {
          heading: "核心工具零广告中立",
          body: "跨品牌兼容矩阵（/compatibility/）、2D 车库空间模拟器（/space-simulator/）与开放数据下载页（/data/）严格保持无广告、无商业弹窗、无联盟按钮。",
        },
      ],
    },
    contact: {
      title: "联系与规格纠错",
      lead: "如果你手头有游标卡尺实测数据、发现品牌跨代改款，或希望补充新的实测兼容记录，欢迎提交精准毫米数据与原页面出处。",
      sections: [
        {
          heading: "纠错提交建议格式",
          body: "请注明品牌、系列与世代（例如 PRx Profile PRO V1 与 V2）、立柱外径/孔径/孔距的毫米实测值，以及官网链接或实测佐证说明，便于我们复核入库。",
        },
        {
          heading: "开放数据核对",
          body: "所有公开规格表与兼容覆写记录均在开放数据页提供 CSV 与 JSON 静态下载，方便社区成员与评测作者交叉核验。",
        },
      ],
    },
    disclosure: {
      title: "联盟推广透明披露",
      lead: "说明 PowerRackWiki 如何维持数据维护与服务器成本，同时确保参数与兼容结论保持中立。",
      sections: [
        {
          heading: "亚马逊联盟必备声明与佣金披露",
          body: "作为亚马逊联盟成员，本站通过符合条件的推广订单获得佣金收益（As an Amazon Associate I earn from qualifying purchases.）。在深蹲架单品页、配件页与对比页中的部分分区商城购买链接也可能包含联盟追踪代码，通过这些链接购买可能会为本站带来少量推广佣金，但不会增加您的任何购买成本。",
        },
        {
          heading: "无联盟品牌客观保留",
          body: '商业/联盟推广外链均标注 rel="sponsored nofollow noopener"；对于暂未开放公开联盟渠道的品牌（如 Eleiko、REP Fitness），其直达官网链接标注为 rel="noopener noreferrer"，并在下方客观提供同规格现货参考。',
        },
        {
          heading: "工具页与开放数据页纯净承诺",
          body: "兼容检测工作台、2D 车库空间模拟器与开放数据下载页不放置联盟购买按钮或营销弹窗。",
        },
      ],
    },
    disclaimer: {
      title: "器械承重与工程安全免责声明",
      lead: "力量训练架承受高危静载与冲击载荷。跨品牌混搭配件或改装前，请务必以原厂安全手册与承重标称为准。",
      sections: [
        {
          heading: "仅供参考，不替代原厂认证",
          body: "本站的四级兼容结论（L1–L4）与 2D 车库净空模拟基于公开规格与实测样本计算。粉末喷涂厚度、加工批次公差与厂家未公告的改款均可能导致实际装配差异。",
        },
        {
          heading: "承重安全关键件使用底线",
          body: "针对 J-Cup 杠铃托、护杠（Spotter Arms）、尼龙安全带等承重关键件，若存在插销未完全贯穿、明显晃动或使用未经原厂承重认证的变径衬套，切勿进行大重量深蹲或卧推。",
        },
        {
          heading: "固定与安装规范",
          body: "墙挂折叠架与窄脚深蹲架通常需要按原厂说明打入墙体龙骨或地面膨胀螺栓，请严格遵守结构安装要求。",
        },
      ],
    },
    privacy: {
      title: "隐私说明",
      lead: "PowerRackWiki 为纯静态站点，全部兼容判定、筛选与 2D 工程蓝图绘制均在您的浏览器本地执行。",
      sections: [
        {
          heading: "仅本地保存界面偏好",
          body: "您选择的公英制单位（mm/kg 或 in/lb）、购买大区（NA/EU/UK/JP）及浅深主题偏好仅保存在浏览器本地 localStorage，本站不设账号登录，也不向服务器收集您的车库尺寸数据。",
        },
        {
          heading: "分享链接与 PNG 蓝图导出",
          body: "分享链接将尺寸参数直接编码在 URL 查询串中；PNG 蓝图通过浏览器本地 Canvas 合成下载，不会上传至任何远程服务器。",
        },
      ],
    },
  },
};

export function TrustPagesView({ locale, page }: TrustPagesViewProps) {
  const translator = getTranslator(locale);
  const catalogCopy = getCatalogCopy(locale);
  const doc = TRUST_CONTENT[locale][page];
  const siteConfig = getSiteConfig();
  const catalog = getCatalogCore();

  const routePath = `/${page}/`;
  const breadcrumbs = [
    { name: catalogCopy.common.home, routePath: "/" },
    { name: doc.title, routePath },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header className="space-y-2">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{doc.title}</h1>
          <p className="text-base leading-[26px] text-muted-foreground">{doc.lead}</p>
        </header>
      </div>

      <div className="space-y-4">
        {doc.sections.map((section) => (
          <Card key={section.heading} className="py-5">
            <CardHeader className="px-5 pb-0">
              <CardTitle className="text-lg leading-6 font-bold text-foreground">{section.heading}</CardTitle>
            </CardHeader>
            <CardContent className="mt-2 px-5 text-base leading-[26px] text-foreground/90">{section.body}</CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-secondary/30 py-4">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5 text-xs text-muted-foreground">
          <span>
            {siteConfig.siteName} · {catalogCopy.common.verifiedOn}:{" "}
            <strong className="text-foreground tabular-nums">
              {translator.formatDate(catalog.generated_at.slice(0, 10))}
            </strong>
          </span>
          <div className="flex flex-wrap gap-3">
            <Link href={translator.path("/data/")} className="font-medium text-foreground hover:underline">
              {catalogCopy.common.openData}
            </Link>
            <Link href={translator.path("/compatibility/")} className="font-medium text-foreground hover:underline">
              {translator.t("nav.compatibility")}
            </Link>
            <Link href={translator.path("/space-simulator/")} className="font-medium text-foreground hover:underline">
              {translator.t("nav.spaceSimulator")}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function getTrustPageTitle(locale: Locale, page: TrustPageSlug): string {
  return TRUST_CONTENT[locale][page].title;
}

export function getTrustPageDescription(locale: Locale, page: TrustPageSlug): string {
  return TRUST_CONTENT[locale][page].lead;
}
