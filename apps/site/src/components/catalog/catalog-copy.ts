import type {
  AttachmentCategory,
  BundleType,
  CompatibilityLevel,
  ConfidenceLevel,
  CountryCode,
  Locale,
  MissingReason,
  MountType,
  StructureType,
} from "@powerrack/catalog";

export interface CatalogCopy {
  readonly common: {
    readonly home: string;
    readonly racks: string;
    readonly attachments: string;
    readonly compare: string;
    readonly brands: string;
    readonly countries: string;
    readonly guides: string;
    readonly glossary: string;
    readonly openData: string;
    readonly verifiedOn: string;
    readonly viewSpecs: string;
    readonly viewAll: string;
    readonly resetFilters: string;
    readonly all: string;
    readonly searchPlaceholderRacks: string;
    readonly searchPlaceholderAttachments: string;
    readonly noMatchesTitle: string;
    readonly noMatchesHint: string;
    readonly relaxFilters: string;
    readonly clearSearch: string;
    readonly clearAllFilters: string;
    readonly yes: string;
    readonly no: string;
    readonly fromPrice: string;
    readonly officialSite: string;
    readonly metric: string;
    readonly imperial: string;
    readonly modelsCount: string;
    readonly seriesCount: string;
    readonly attachmentsCount: string;
    readonly brandsCount: string;
    readonly discontinued: string;
    readonly upcoming: string;
    readonly current: string;
    readonly sourceLink: string;
    readonly safetyCritical: string;
    readonly uhmwLined: string;
    readonly fourSidedHoles: string;
    readonly twoSidedHoles: string;
    readonly keyholeSlots: string;
    readonly anchorRequired: string;
    readonly freeStanding: string;
    readonly proprietaryFrame: string;
    readonly bottomGussetNote: string;
  };
  readonly source: {
    readonly triggerAria: string;
    readonly domain: string;
    readonly confidence: string;
    readonly verifiedDate: string;
    readonly openSource: string;
    readonly excerpt: string;
    readonly conflictHeading: string;
    readonly conflictHint: string;
  };
  readonly spec: {
    readonly groupStructure: string;
    readonly groupPhysical: string;
    readonly groupLoadSafety: string;
    readonly groupCompatibility: string;
    readonly tubeCrossSection: string;
    readonly tubeNominal: string;
    readonly steelGauge: string;
    readonly wallThickness: string;
    readonly holeDiameter: string;
    readonly holeClearance: string;
    readonly holeSpacingMain: string;
    readonly holeSpacingBench: string;
    readonly holeFaces: string;
    readonly keyholeSlots: string;
    readonly hardwareBolt: string;
    readonly structureType: string;
    readonly insideWidth: string;
    readonly outsideWidth: string;
    readonly weightCapacity: string;
    readonly anchorRequired: string;
    readonly bottomGusset: string;
    readonly proprietaryFrame: string;
    readonly releaseYear: string;
    readonly category: string;
    readonly mountType: string;
    readonly pinDiameter: string;
    readonly pinCount: string;
    readonly pinCenterSpan: string;
    readonly targetUpright: string;
    readonly targetInsideWidth: string;
    readonly requires4Sided: string;
    readonly uhmwLined: string;
    readonly safetyCritical: string;
    readonly singlePinDowngrade: string;
    readonly availableRegions: string;
    readonly uniformSpacing: string;
    readonly blockedBottomHoles: string;
    readonly noneBlocked: string;
  };
  readonly variants: {
    readonly title: string;
    readonly subtitle: string;
    readonly heightRow: string;
    readonly depthCol: string;
    readonly colorsAvailable: string;
    readonly colorCount: string;
    readonly simulateSize: string;
    readonly msrpNotListed: string;
    readonly footprintDepth: string;
  };
  readonly commerce: {
    readonly buyTitle: string;
    readonly regionLabel: string;
    readonly officialMsrp: string;
    readonly verifiedDate: string;
    readonly checkLatestPrice: string;
    readonly visitOfficial: string;
    readonly disclosureNote: string;
    readonly noAffiliateNotice: string;
    readonly alternativesHeading: string;
    readonly alternativesSub: string;
    readonly universalAttachmentsHeading: string;
    readonly universalAttachmentsSub: string;
    readonly sameTube: string;
    readonly closeTube: string;
    readonly exactHole: string;
    readonly inRegion: string;
  };
  readonly filters: {
    readonly tubeEcosystem: string;
    readonly holeDiameter: string;
    readonly holeSpacing: string;
    readonly structureType: string;
    readonly heightBucket: string;
    readonly depthBucket: string;
    readonly region: string;
    readonly brand: string;
    readonly category: string;
    readonly mountType: string;
    readonly safetyOnly: string;
    readonly showingResults: string;
    readonly addToCompare: string;
    readonly selectedForCompare: string;
    readonly compareLimitReached: string;
    readonly compareBarTitle: string;
    readonly compareNow: string;
    readonly clearCompare: string;
    readonly heightLow: string;
    readonly heightMid: string;
    readonly heightTall: string;
    readonly depthShallow: string;
    readonly depthMid: string;
    readonly depthDeep: string;
    readonly westsideBench: string;
    readonly tubeTrue3x3: string;
    readonly tubeMetric75: string;
    readonly tubeGerman80: string;
    readonly tubeSwedish70: string;
    readonly tube2x3: string;
    readonly tube2x2: string;
  };
  readonly compare: {
    readonly title: string;
    readonly subtitle: string;
    readonly differencesOnly: string;
    readonly selectRacks: string;
    readonly addRackPlaceholder: string;
    readonly remove: string;
    readonly specColumn: string;
    readonly needTwoRacks: string;
    readonly directionalTitle: string;
    readonly directionalSub: string;
    readonly asymmetricWarning: string;
    readonly symmetricNote: string;
    readonly directionAToB: string;
    readonly directionBToA: string;
    readonly probeSingleJcup: string;
    readonly probeDualSpotter: string;
    readonly probeSingleAcc: string;
    readonly probeCrossmember: string;
    readonly shimHint: string;
    readonly curatedMatchups: string;
    readonly openInMatrix: string;
  };
  readonly detail: {
    readonly checkCompatibility: string;
    readonly simulateInGarage: string;
    readonly physicalInterface: string;
    readonly percentilesTitle: string;
    readonly percentilesSub: string;
    readonly pctCapacity: string;
    readonly pctHeight: string;
    readonly pctDepth: string;
    readonly pctPrice: string;
    readonly generationDiffTitle: string;
    readonly generationDiffSub: string;
    readonly genField: string;
    readonly genPrevious: string;
    readonly genCurrent: string;
    readonly genImpact: string;
    readonly impactBreaking: string;
    readonly impactMinor: string;
    readonly impactNone: string;
    readonly compatPreviewTitle: string;
    readonly compatPreviewSub: string;
    readonly openFullMatrix: string;
    readonly compatRacksTitle: string;
    readonly compatRacksSub: string;
    readonly mountSummary: string;
    readonly compareWithOthers: string;
  };
  readonly structureTypes: Record<StructureType, string>;
  readonly attachmentCategories: Record<AttachmentCategory, string>;
  readonly mountTypes: Record<MountType, string>;
  readonly bundleTypes: Record<BundleType, string>;
  readonly countriesMap: Record<CountryCode, string>;
}

const COPY_EN: CatalogCopy = {
  common: {
    home: "Home",
    racks: "Power Racks",
    attachments: "Attachments",
    compare: "Compare",
    brands: "Brands",
    countries: "Countries",
    guides: "Guides",
    glossary: "Glossary",
    openData: "Open Data",
    verifiedOn: "Verified",
    viewSpecs: "View specs",
    viewAll: "View all",
    resetFilters: "Reset filters",
    all: "All",
    searchPlaceholderRacks: "Search model, series, or brand...",
    searchPlaceholderAttachments: "Search attachment, pin size, or brand...",
    noMatchesTitle: "0 matches",
    noMatchesHint: "No entries match your active filters. Relax one condition or reset all filters.",
    relaxFilters: "Relax filters:",
    clearSearch: "Clear search",
    clearAllFilters: "Reset all filters",
    yes: "Yes",
    no: "No",
    fromPrice: "From",
    officialSite: "Official website",
    metric: "Metric (mm / kg)",
    imperial: "Imperial (in / lb)",
    modelsCount: "models",
    seriesCount: "series",
    attachmentsCount: "attachments",
    brandsCount: "brands",
    discontinued: "Discontinued",
    upcoming: "Upcoming",
    current: "In Production",
    sourceLink: "Source",
    safetyCritical: "Load-bearing safety item",
    uhmwLined: "UHMW lined",
    fourSidedHoles: "4-sided holes",
    twoSidedHoles: "2-sided holes",
    keyholeSlots: "Side keyhole slots",
    anchorRequired: "Floor anchor required",
    freeStanding: "Freestanding",
    proprietaryFrame: "Proprietary frame",
    bottomGussetNote: "Bottom gusset blocks lowest upright holes",
  },
  source: {
    triggerAria: "View specification source and verification date",
    domain: "Source domain",
    confidence: "Confidence",
    verifiedDate: "Last verified",
    openSource: "Open source",
    excerpt: "Recorded note",
    conflictHeading: "Conflicting manufacturer or caliper sources",
    conflictHint: "Multiple sources report different values for this specification:",
  },
  spec: {
    groupStructure: "Structure & Footprint",
    groupPhysical: "Physical Interface (True mm)",
    groupLoadSafety: "Load Capacity & Safety",
    groupCompatibility: "Compatibility Essentials",
    tubeCrossSection: "Upright Cross-Section",
    tubeNominal: "Nominal Upright Label",
    steelGauge: "Steel Gauge",
    wallThickness: "Wall Thickness",
    holeDiameter: "Hole Diameter",
    holeClearance: "Hole Clearance Tolerance",
    holeSpacingMain: "Primary Hole Spacing",
    holeSpacingBench: "Bench-Zone Spacing",
    holeFaces: "Perforated Faces",
    keyholeSlots: "Side Keyhole Slots",
    hardwareBolt: "Assembly Bolt Size",
    structureType: "Frame Type",
    insideWidth: "Inside Upright Width",
    outsideWidth: "Outside Upright Width",
    weightCapacity: "Rated Weight Capacity",
    anchorRequired: "Bolting / Anchoring",
    bottomGusset: "Flat-Foot Gusset",
    proprietaryFrame: "Cross-Brand Ecosystem",
    releaseYear: "Release Year",
    category: "Category",
    mountType: "Mount Interface",
    pinDiameter: "Pin Diameter",
    pinCount: "Pin Count",
    pinCenterSpan: "Multi-Pin Center Span",
    targetUpright: "Target Upright Tube",
    targetInsideWidth: "Target Inside Width",
    requires4Sided: "Requires 4-Sided Holes",
    uhmwLined: "UHMW Protection",
    safetyCritical: "Safety-Critical Load Item",
    singlePinDowngrade: "Single-Pin Downgrade Allowed",
    availableRegions: "Regional Availability",
    uniformSpacing: "Uniform (no Westside zone)",
    blockedBottomHoles: "Blocks bottom holes",
    noneBlocked: "None",
  },
  variants: {
    title: "Height × Depth Configuration Matrix",
    subtitle: "Color finishes are grouped per size to keep variant pricing clear.",
    heightRow: "Height",
    depthCol: "Depth",
    colorsAvailable: "Finish options",
    colorCount: "colors",
    simulateSize: "Simulate",
    msrpNotListed: "MSRP undisclosed",
    footprintDepth: "Footprint",
  },
  commerce: {
    buyTitle: "Where to Buy",
    regionLabel: "Region",
    officialMsrp: "Reference MSRP",
    verifiedDate: "Checked",
    checkLatestPrice: "Check latest price",
    visitOfficial: "Visit official product page",
    disclosureNote: "Retail links may earn a commission at no extra cost. Specs remain neutral.",
    noAffiliateNotice: "This brand has no public affiliate program. We keep the direct official link below.",
    alternativesHeading: "Same-Spec In-Stock Alternatives",
    alternativesSub: "Partner racks with matching upright geometry and hole standards:",
    universalAttachmentsHeading: "Compatible Universal Attachments",
    universalAttachmentsSub: "Cross-brand attachments verified against this upright spec:",
    sameTube: "Exact tube",
    closeTube: "Close tube",
    exactHole: "Exact hole",
    inRegion: "In region",
  },
  filters: {
    tubeEcosystem: "Upright Tube (True mm)",
    holeDiameter: "Hole Size",
    holeSpacing: "Hole Spacing",
    structureType: "Frame Type",
    heightBucket: "Height",
    depthBucket: "Depth",
    region: "Region",
    brand: "Brand",
    category: "Category",
    mountType: "Mount Type",
    safetyOnly: "Load-bearing safety items only",
    showingResults: "Showing",
    addToCompare: "Compare",
    selectedForCompare: "Selected",
    compareLimitReached: "Max 4 racks in compare",
    compareBarTitle: "Selected for comparison",
    compareNow: "Compare now",
    clearCompare: "Clear",
    heightLow: 'Low (≤ 82" / 208 cm)',
    heightMid: 'Standard (83–93" / 209–236 cm)',
    heightTall: 'Tall (> 93" / 236 cm)',
    depthShallow: 'Compact (≤ 24" / 61 cm)',
    depthMid: 'Mid (25–32" / 62–81 cm)',
    depthDeep: 'Deep (> 32" / 81 cm)',
    westsideBench: "Westside bench zone",
    tubeTrue3x3: 'True 3×3" (76.2 mm)',
    tubeMetric75: "Metric 75×75 mm",
    tubeGerman80: "German 80×80 mm",
    tubeSwedish70: "Swedish 70×70 mm",
    tube2x3: '2×3" / 50×75 mm',
    tube2x2: '2×2" / 50×50 mm',
  },
  compare: {
    title: "Side-by-Side Power Rack Comparison",
    subtitle:
      "Compare 2 to 4 racks on true millimeter tolerances, upright geometry, and one-way attachment interchange.",
    differencesOnly: "Show differences only",
    selectRacks: "Racks in comparison (2–4)",
    addRackPlaceholder: "Add a power rack...",
    remove: "Remove",
    specColumn: "Specification",
    needTwoRacks: "Select at least 2 racks to inspect millimeter differences and cross-brand interchange.",
    directionalTitle: "Directional Attachment Interchange",
    directionalSub: "Evaluated with exact millimeter tube tolerances and 4-hole cumulative spacing drift.",
    asymmetricWarning: "One-way compatibility asymmetry detected between these two uprights.",
    symmetricNote: "Both directions produce matching mechanical fit levels.",
    directionAToB: "Attachments from A on Rack B",
    directionBToA: "Attachments from B on Rack A",
    probeSingleJcup: "Single-Pin J-Cup (Wrap)",
    probeDualSpotter: "Dual-Pin Spotter Arm (4-Hole)",
    probeSingleAcc: "Single-Pin Accessory",
    probeCrossmember: "Crossmember / Pull-Up Span",
    shimHint: "UHMW shim / side",
    curatedMatchups: "Popular Head-to-Head Matchups",
    openInMatrix: "Open full compatibility matrix",
  },
  detail: {
    checkCompatibility: "Check Compatibility",
    simulateInGarage: "Simulate in Garage",
    physicalInterface: "Physical Interface Summary",
    percentilesTitle: "Catalog Percentile Position",
    percentilesSub: "Relative standing across all verified racks in the database.",
    pctCapacity: "Weight Capacity",
    pctHeight: "Max Height",
    pctDepth: "Max Depth",
    pctPrice: "Starting MSRP",
    generationDiffTitle: "Generation Changes (Cross-Gen Alert)",
    generationDiffSub: "Verify your upright generation before ordering replacement hardware or attachments.",
    genField: "Specification",
    genPrevious: "Previous Gen",
    genCurrent: "Current Gen",
    genImpact: "Compat Impact",
    impactBreaking: "Breaking",
    impactMinor: "Minor",
    impactNone: "None",
    compatPreviewTitle: "Compatible Attachments Preview",
    compatPreviewSub: "Evaluated against all attachments using true millimeter upright and hole geometry.",
    openFullMatrix: "Explore all attachments in Compatibility Matrix",
    compatRacksTitle: "Compatible Power Rack Series",
    compatRacksSub: "Real-time millimeter fit check across all tracked rack series.",
    mountSummary: "Mount & Pin Specification",
    compareWithOthers: "Compare with other racks",
  },
  structureTypes: {
    four_post: "4-Post Power Rack",
    six_post: "6-Post Power Rack",
    half_rack: "Half Rack",
    wall_mount: "Wall-Mount Rack",
    flat_foot: "Flat-Foot Rack",
    folding_wall: "Folding Wall Rack",
  },
  attachmentCategories: {
    j_cup: "J-Cups",
    spotter_arms: "Spotter Arms",
    safety_straps: "Safety Straps",
    dip_attachment: "Dip Attachments",
    landmine: "Landmines",
    weight_horn: "Weight Horns",
    jammer_arms: "Jammer / Lever Arms",
    leg_roller: "Leg Rollers",
  },
  mountTypes: {
    pin_only: "Pin-Only Mount",
    wrap_3_side: "3-Sided Wrap Bracket",
    wrap_4_side: "4-Sided Wrap Bracket",
    bolt_on: "Bolt-On",
    keyhole: "Keyhole Slot",
    span_crossmember: "Crossmember Span",
    proprietary: "Proprietary Mount",
  },
  bundleTypes: {
    rack_only: "Rack Only",
    with_pullup: "With Pull-Up Bar",
    with_lat_pulldown: "With Lat Pulldown",
    with_functional_trainer: "With Functional Trainer",
    bundle: "Bundle",
  },
  countriesMap: {
    US: "United States",
    CA: "Canada",
    DE: "Germany",
    SE: "Sweden",
    GB: "United Kingdom",
    CN: "China",
    AU: "Australia",
    JP: "Japan",
    FR: "France",
    ES: "Spain",
    IT: "Italy",
    NL: "Netherlands",
    PL: "Poland",
    TW: "Taiwan",
  },
};

const COPY_DE: CatalogCopy = {
  ...COPY_EN,
  common: {
    ...COPY_EN.common,
    home: "Startseite",
    racks: "Power Racks",
    attachments: "Zubehör",
    compare: "Vergleich",
    brands: "Marken",
    countries: "Länder",
    guides: "Ratgeber",
    glossary: "Glossar",
    openData: "Offene Daten",
    verifiedOn: "Geprüft",
    viewSpecs: "Daten ansehen",
    viewAll: "Alle ansehen",
    resetFilters: "Filter zurücksetzen",
    all: "Alle",
    searchPlaceholderRacks: "Modell, Serie oder Marke suchen...",
    searchPlaceholderAttachments: "Zubehör, Bolzenmaß oder Marke suchen...",
    noMatchesTitle: "0 Treffer",
    noMatchesHint: "Keine Einträge passen zu den aktiven Filtern. Einzelne Filter lockern oder alle zurücksetzen.",
    relaxFilters: "Filter lockern:",
    clearSearch: "Suche leeren",
    clearAllFilters: "Alle Filter zurücksetzen",
    yes: "Ja",
    no: "Nein",
    fromPrice: "Ab",
    officialSite: "Offizielle Website",
    metric: "Metrisch (mm / kg)",
    imperial: "Zoll / lb (in / lb)",
    modelsCount: "Modelle",
    seriesCount: "Serien",
    attachmentsCount: "Zubehörteile",
    brandsCount: "Marken",
    discontinued: "Eingestellt",
    upcoming: "Angekündigt",
    current: "Aktuell",
    sourceLink: "Quelle",
    safetyCritical: "Sicherheitsrelevantes Tragteil",
    uhmwLined: "UHMW-Schutz",
    fourSidedHoles: "4-seitige Lochung",
    twoSidedHoles: "2-seitige Lochung",
    keyholeSlots: "Schlüsselloch-Schlitze",
    anchorRequired: "Bodenverankerung nötig",
    freeStanding: "Freistehend",
    proprietaryFrame: "Proprietärer Rahmen",
    bottomGussetNote: "Bodenknotenblech blockiert unterste Löcher",
  },
  source: {
    triggerAria: "Datenquelle und Prüfdatum anzeigen",
    domain: "Quelldomain",
    confidence: "Datenqualität",
    verifiedDate: "Zuletzt geprüft",
    openSource: "Quelle öffnen",
    excerpt: "Hinweis",
    conflictHeading: "Abweichende Quellenangaben",
    conflictHint: "Mehrere Quellen nennen unterschiedliche Werte für diese Spezifikation:",
  },
  spec: {
    ...COPY_EN.spec,
    groupStructure: "Struktur & Stellfläche",
    groupPhysical: "Physische Schnittstelle (mm-Werte)",
    groupLoadSafety: "Belastbarkeit & Sicherheit",
    groupCompatibility: "Kompatibilitäts-Eckdaten",
    tubeCrossSection: "Pfostenprofil",
    tubeNominal: "Nennmaß Pfosten",
    steelGauge: "Stahlstärke (Gauge)",
    wallThickness: "Wandstärke",
    holeDiameter: "Lochdurchmesser",
    holeClearance: "Lochspiel-Toleranz",
    holeSpacingMain: "Lochabstand (Standard)",
    holeSpacingBench: "Bankdrück-Lochabstand",
    holeFaces: "Gelochte Seiten",
    keyholeSlots: "Seitliche Schlüssellöcher",
    hardwareBolt: "Schraubengröße",
    structureType: "Bauform",
    insideWidth: "Innenbreite",
    outsideWidth: "Außenbreite",
    weightCapacity: "Max. Belastbarkeit",
    anchorRequired: "Bodenverankerung",
    bottomGusset: "Flat-Foot-Knotenblech",
    proprietaryFrame: "Marken-Ökosystem",
    releaseYear: "Erscheinungsjahr",
    category: "Kategorie",
    mountType: "Montageart",
    pinDiameter: "Bolzendurchmesser",
    pinCount: "Bolzenanzahl",
    pinCenterSpan: "Bolzenabstand (Mitte-Mitte)",
    targetUpright: "Ziel-Pfostenprofil",
    targetInsideWidth: "Ziel-Innenbreite",
    requires4Sided: "Benötigt 4-seitige Lochung",
    uhmwLined: "UHMW-Auskleidung",
    safetyCritical: "Tragendes Sicherheitsteil",
    singlePinDowngrade: "Einzelbolzen-Betrieb zulässig",
    availableRegions: "Verfügbare Regionen",
    uniformSpacing: "Einheitlich",
    blockedBottomHoles: "Blockiert untere Löcher",
    noneBlocked: "Keine",
  },
  variants: {
    title: "Höhe × Tiefe Konfigurationsmatrix",
    subtitle: "Farbvarianten sind pro Größe gebündelt, um die Preisübersicht kompakt zu halten.",
    heightRow: "Höhe",
    depthCol: "Tiefe",
    colorsAvailable: "Farboptionen",
    colorCount: "Farben",
    simulateSize: "Simulieren",
    msrpNotListed: "UVP nicht angegeben",
    footprintDepth: "Stellmaß",
  },
  commerce: {
    buyTitle: "Bezugsquellen",
    regionLabel: "Region",
    officialMsrp: "Richtpreis (UVP)",
    verifiedDate: "Geprüft",
    checkLatestPrice: "Aktuellen Preis prüfen",
    visitOfficial: "Offizielle Produktseite öffnen",
    disclosureNote: "Händlerlinks können eine Provision enthalten – ohne Mehrkosten. Daten bleiben neutral.",
    noAffiliateNotice:
      "Diese Marke bietet kein öffentliches Partnerprogramm. Der direkte Herstellerlink bleibt erhalten.",
    alternativesHeading: "Baugleiche Alternativen auf Lager",
    alternativesSub: "Partner-Racks mit passendem Pfosten- und Lochstandard:",
    universalAttachmentsHeading: "Kompatibles Universal-Zubehör",
    universalAttachmentsSub: "Markenübergreifendes Zubehör, geprüft gegen dieses Pfostenprofil:",
    sameTube: "Exaktes Profil",
    closeTube: "Nahes Profil",
    exactHole: "Exaktes Lochmaß",
    inRegion: "In Region",
  },
  filters: {
    ...COPY_EN.filters,
    tubeEcosystem: "Pfostenprofil (mm)",
    holeDiameter: "Lochdurchmesser",
    holeSpacing: "Lochabstand",
    structureType: "Bauform",
    heightBucket: "Höhe",
    depthBucket: "Tiefe",
    region: "Region",
    brand: "Marke",
    category: "Kategorie",
    mountType: "Montageart",
    safetyOnly: "Nur tragende Sicherheitsteile",
    showingResults: "Angezeigt",
    addToCompare: "Vergleichen",
    selectedForCompare: "Ausgewählt",
    compareLimitReached: "Max. 4 Racks im Vergleich",
    compareBarTitle: "Zum Vergleich ausgewählt",
    compareNow: "Jetzt vergleichen",
    clearCompare: "Leeren",
    heightLow: "Niedrig (≤ 208 cm)",
    heightMid: "Standard (209–236 cm)",
    heightTall: "Hoch (> 236 cm)",
    depthShallow: "Kompakt (≤ 61 cm)",
    depthMid: "Mittel (62–81 cm)",
    depthDeep: "Tief (> 81 cm)",
    westsideBench: "Westside-Bankzone",
    tubeTrue3x3: 'Zoll 3×3" (76,2 mm)',
    tubeMetric75: "Metrisch 75×75 mm",
    tubeGerman80: "Deutsch 80×80 mm",
    tubeSwedish70: "Schwedisch 70×70 mm",
    tube2x3: '2×3" / 50×75 mm',
    tube2x2: '2×2" / 50×50 mm',
  },
  compare: {
    ...COPY_EN.compare,
    title: "Power-Rack-Direktvergleich",
    subtitle: "Vergleiche 2 bis 4 Racks anhand exakter Millimeter-Toleranzen und gerichteter Zubehör-Kompatibilität.",
    differencesOnly: "Nur Unterschiede anzeigen",
    selectRacks: "Racks im Vergleich (2–4)",
    addRackPlaceholder: "Power Rack hinzufügen...",
    remove: "Entfernen",
    specColumn: "Spezifikation",
    needTwoRacks: "Mindestens 2 Racks wählen, um Millimeter-Abweichungen und Tauschbarkeit zu prüfen.",
    directionalTitle: "Gerichtete Zubehör-Austauschbarkeit",
    directionalSub: "Berechnet aus exakten Profilmaßen und 4-Loch-Abstandsdrift.",
    asymmetricWarning: "Einseitige Kompatibilitäts-Asymmetrie zwischen beiden Pfostenprofilen erkannt.",
    symmetricNote: "Beide Richtungen ergeben identische Passungsstufen.",
    directionAToB: "Zubehör von A an Rack B",
    directionBToA: "Zubehör von B an Rack A",
    probeSingleJcup: "Einzelbolzen J-Cup (U-Profil)",
    probeDualSpotter: "Doppelbolzen Spotter-Arm (4 Löcher)",
    probeSingleAcc: "Einzelbolzen-Zubehör",
    probeCrossmember: "Querstrebe / Klimmzugstange",
    shimHint: "UHMW-Folie / Seite",
    curatedMatchups: "Beliebte Direktvergleiche",
    openInMatrix: "Vollständige Kompatibilitätsmatrix öffnen",
  },
  detail: {
    ...COPY_EN.detail,
    checkCompatibility: "Kompatibilität prüfen",
    simulateInGarage: "In Garage simulieren",
    physicalInterface: "Physische Eckdaten",
    percentilesTitle: "Perzentil im Gesamtkatalog",
    percentilesSub: "Einordnung gegenüber allen geprüften Racks in der Datenbank.",
    pctCapacity: "Belastbarkeit",
    pctHeight: "Max. Höhe",
    pctDepth: "Max. Tiefe",
    pctPrice: "Einstiegspreis",
    generationDiffTitle: "Generationswechsel (Kompatibilitätshinweis)",
    generationDiffSub: "Vor der Zubehörbestellung unbedingt die Pfosten-Generation prüfen.",
    genField: "Merkmal",
    genPrevious: "Vorherige Gen.",
    genCurrent: "Aktuelle Gen.",
    genImpact: "Auswirkung",
    impactBreaking: "Inkompatibel",
    impactMinor: "Gering",
    impactNone: "Keine",
    compatPreviewTitle: "Passendes Zubehör (Vorschau)",
    compatPreviewSub: "Geprüft gegen alle Zubehörteile anhand exakter Millimetermaße.",
    openFullMatrix: "Alle Zubehörteile in der Kompatibilitätsmatrix prüfen",
    compatRacksTitle: "Passende Power-Rack-Serien",
    compatRacksSub: "Millimeter-Passungsprüfung über alle erfassten Rack-Serien.",
    mountSummary: "Montage- & Bolzendaten",
    compareWithOthers: "Mit anderen Racks vergleichen",
  },
  structureTypes: {
    four_post: "4-Pfosten Power Rack",
    six_post: "6-Pfosten Power Rack",
    half_rack: "Half Rack",
    wall_mount: "Wand-Rack",
    flat_foot: "Flat-Foot Rack",
    folding_wall: "Klappbares Wand-Rack",
  },
  attachmentCategories: {
    j_cup: "J-Cups",
    spotter_arms: "Spotter-Arme",
    safety_straps: "Sicherheitsgurte",
    dip_attachment: "Dip-Barren",
    landmine: "Landmine",
    weight_horn: "Gewichtsaufnahme",
    jammer_arms: "Lever / Jammer Arms",
    leg_roller: "Beinpolster",
  },
  mountTypes: {
    pin_only: "Steckbolzen",
    wrap_3_side: "3-seitige U-Klammer",
    wrap_4_side: "4-seitige Vollklammer",
    bolt_on: "Verschraubt",
    keyhole: "Schlüsselloch-Aufnahme",
    span_crossmember: "Querstreben-Spannmaß",
    proprietary: "Proprietäre Aufnahme",
  },
  bundleTypes: {
    rack_only: "Nur Rack",
    with_pullup: "Mit Klimmzugstange",
    with_lat_pulldown: "Mit Latzug",
    with_functional_trainer: "Mit Kabelzug-Turm",
    bundle: "Komplett-Set",
  },
  countriesMap: {
    US: "USA",
    CA: "Kanada",
    DE: "Deutschland",
    SE: "Schweden",
    GB: "Vereinigtes Königreich",
    CN: "China",
    AU: "Australien",
    JP: "Japan",
    FR: "Frankreich",
    ES: "Spanien",
    IT: "Italien",
    NL: "Niederlande",
    PL: "Polen",
    TW: "Taiwan",
  },
};

const COPY_FR: CatalogCopy = {
  ...COPY_EN,
  common: {
    ...COPY_EN.common,
    home: "Accueil",
    racks: "Power Racks",
    attachments: "Accessoires",
    compare: "Comparer",
    brands: "Marques",
    countries: "Pays",
    guides: "Guides",
    glossary: "Glossaire",
    openData: "Données ouvertes",
    verifiedOn: "Vérifié le",
    viewSpecs: "Voir les fiches",
    viewAll: "Tout voir",
    resetFilters: "Réinitialiser",
    all: "Tous",
    searchPlaceholderRacks: "Rechercher modèle, série ou marque...",
    searchPlaceholderAttachments: "Rechercher accessoire, axe ou marque...",
    noMatchesTitle: "0 résultat",
    noMatchesHint: "Aucune entrée ne correspond aux filtres actifs. Assouplissez un critère ou réinitialisez.",
    relaxFilters: "Assouplir les filtres :",
    clearSearch: "Effacer la recherche",
    clearAllFilters: "Réinitialiser tous les filtres",
    yes: "Oui",
    no: "Non",
    fromPrice: "Dès",
    officialSite: "Site officiel",
    metric: "Métrique (mm / kg)",
    imperial: "Impérial (in / lb)",
    modelsCount: "modèles",
    seriesCount: "séries",
    attachmentsCount: "accessoires",
    brandsCount: "marques",
    discontinued: "Arrêté",
    upcoming: "À venir",
    current: "En production",
    sourceLink: "Source",
    safetyCritical: "Élément porteur de sécurité",
    uhmwLined: "Protection UHMW",
    fourSidedHoles: "Perçage 4 faces",
    twoSidedHoles: "Perçage 2 faces",
    keyholeSlots: "Encoches trou de serrure",
    anchorRequired: "Ancrage au sol requis",
    freeStanding: "Autoportant",
    proprietaryFrame: "Cadre propriétaire",
    bottomGussetNote: "Le gousset inférieur bloque les trous bas",
  },
  source: {
    triggerAria: "Afficher la source et la date de vérification",
    domain: "Domaine source",
    confidence: "Fiabilité",
    verifiedDate: "Dernière vérification",
    openSource: "Ouvrir la source",
    excerpt: "Note enregistrée",
    conflictHeading: "Sources divergentes",
    conflictHint: "Plusieurs sources indiquent des valeurs différentes pour cette mesure :",
  },
  spec: {
    ...COPY_EN.spec,
    groupStructure: "Structure & Encombrement",
    groupPhysical: "Interface physique (mm réels)",
    groupLoadSafety: "Charge & Sécurité",
    groupCompatibility: "Clés de compatibilité",
    tubeCrossSection: "Section des montants",
    tubeNominal: "Appellation nominale",
    steelGauge: "Épaisseur d'acier (Gauge)",
    wallThickness: "Épaisseur de paroi",
    holeDiameter: "Diamètre des trous",
    holeClearance: "Jeu d'usinage",
    holeSpacingMain: "Entraxe principal",
    holeSpacingBench: "Entraxe zone développé",
    holeFaces: "Faces percées",
    keyholeSlots: "Encoches latérales",
    hardwareBolt: "Boulonnerie",
    structureType: "Architecture",
    insideWidth: "Largeur intérieure",
    outsideWidth: "Largeur extérieure",
    weightCapacity: "Charge maximale",
    anchorRequired: "Fixation au sol",
    bottomGusset: "Gousset pied plat",
    proprietaryFrame: "Écosystème",
    releaseYear: "Année de sortie",
    category: "Catégorie",
    mountType: "Type de montage",
    pinDiameter: "Diamètre de goupille",
    pinCount: "Nombre de goupilles",
    pinCenterSpan: "Entraxe entre goupilles",
    targetUpright: "Montant cible",
    targetInsideWidth: "Largeur intérieure cible",
    requires4Sided: "Requiert 4 faces percées",
    uhmwLined: "Garniture UHMW",
    safetyCritical: "Organe de sécurité",
    singlePinDowngrade: "Montage 1 goupille autorisé",
    availableRegions: "Régions disponibles",
    uniformSpacing: "Uniforme",
    blockedBottomHoles: "Trous bas bloqués",
    noneBlocked: "Aucun",
  },
  variants: {
    title: "Matrice Hauteur × Profondeur",
    subtitle: "Les coloris sont regroupés par dimension pour clarifier les tarifs.",
    heightRow: "Hauteur",
    depthCol: "Profondeur",
    colorsAvailable: "Coloris disponibles",
    colorCount: "coloris",
    simulateSize: "Simuler",
    msrpNotListed: "Prix non communiqué",
    footprintDepth: "Emprise",
  },
  commerce: {
    buyTitle: "Où acheter",
    regionLabel: "Région",
    officialMsrp: "Prix indicatif",
    verifiedDate: "Vérifié",
    checkLatestPrice: "Voir le dernier prix",
    visitOfficial: "Voir la page officielle",
    disclosureNote: "Certains liens marchands peuvent générer une commission sans surcoût. Données neutres.",
    noAffiliateNotice: "Cette marque ne propose pas de programme d'affiliation. Lien officiel direct conservé.",
    alternativesHeading: "Alternatives en stock aux mêmes cotes",
    alternativesSub: "Racks partenaires partageant le profil et le perçage :",
    universalAttachmentsHeading: "Accessoires universels compatibles",
    universalAttachmentsSub: "Accessoires multimarques vérifiés sur ce montant :",
    sameTube: "Tube exact",
    closeTube: "Tube proche",
    exactHole: "Perçage exact",
    inRegion: "Disponible",
  },
  filters: {
    ...COPY_EN.filters,
    tubeEcosystem: "Section montant (mm)",
    holeDiameter: "Diamètre trou",
    holeSpacing: "Entraxe",
    structureType: "Type de cadre",
    heightBucket: "Hauteur",
    depthBucket: "Profondeur",
    region: "Région",
    brand: "Marque",
    category: "Catégorie",
    mountType: "Montage",
    safetyOnly: "Sécurité portante uniquement",
    showingResults: "Affichage",
    addToCompare: "Comparer",
    selectedForCompare: "Sélectionné",
    compareLimitReached: "4 racks max",
    compareBarTitle: "Sélection pour comparaison",
    compareNow: "Comparer",
    clearCompare: "Vider",
  },
  compare: {
    ...COPY_EN.compare,
    title: "Comparateur de Power Racks",
    subtitle: "Comparez 2 à 4 racks sur leurs cotes exactes en millimètres et leur compatibilité croisée.",
    differencesOnly: "Différences uniquement",
    selectRacks: "Racks comparés (2–4)",
    addRackPlaceholder: "Ajouter un power rack...",
    remove: "Retirer",
    specColumn: "Caractéristique",
    needTwoRacks: "Sélectionnez au moins 2 racks pour analyser les écarts en millimètres.",
    directionalTitle: "Interchangeabilité directionnelle",
    directionalSub: "Calculée avec tolérances exactes en mm et dérive cumulée sur 4 trous.",
    asymmetricWarning: "Compatibilité asymétrique détectée entre ces deux montants.",
    symmetricNote: "Les deux sens donnent le même niveau d'ajustement.",
    directionAToB: "Accessoires de A sur Rack B",
    directionBToA: "Accessoires de B sur Rack A",
    curatedMatchups: "Duels populaires",
    openInMatrix: "Ouvrir la matrice de compatibilité",
  },
  detail: {
    ...COPY_EN.detail,
    checkCompatibility: "Vérifier la compatibilité",
    simulateInGarage: "Simuler dans le garage",
    physicalInterface: "Résumé mécanique",
    percentilesTitle: "Position dans le catalogue",
    percentilesSub: "Classement relatif parmi tous les racks vérifiés.",
    pctCapacity: "Charge max",
    pctHeight: "Hauteur max",
    pctDepth: "Profondeur max",
    pctPrice: "Prix d'appel",
    generationDiffTitle: "Évolutions inter-générations",
    generationDiffSub: "Vérifiez votre génération avant d'acheter un accessoire.",
    compatPreviewTitle: "Accessoires compatibles (aperçu)",
    openFullMatrix: "Explorer tous les accessoires dans la matrice",
    compatRacksTitle: "Séries de racks compatibles",
    mountSummary: "Spécification de fixation",
    compareWithOthers: "Comparer avec d'autres racks",
  },
  structureTypes: {
    four_post: "Rack 4 montants",
    six_post: "Rack 6 montants",
    half_rack: "Half Rack",
    wall_mount: "Rack mural fixe",
    flat_foot: "Rack pied plat",
    folding_wall: "Rack mural pliable",
  },
  attachmentCategories: {
    j_cup: "J-Cups",
    spotter_arms: "Bras de sécurité",
    safety_straps: "Sangles de sécurité",
    dip_attachment: "Station dips",
    landmine: "Landmine",
    weight_horn: "Épis de rangement",
    jammer_arms: "Bras de levier",
    leg_roller: "Rouleau jambes",
  },
  mountTypes: {
    pin_only: "à goupille simple",
    wrap_3_side: "étrier 3 faces",
    wrap_4_side: "étrier 4 faces",
    bolt_on: "boulonnée",
    keyhole: "encoche trou de serrure",
    span_crossmember: "entre montants / traverse",
    proprietary: "fixation propriétaire",
  },
  countriesMap: {
    US: "États-Unis",
    CA: "Canada",
    DE: "Allemagne",
    SE: "Suède",
    GB: "Royaume-Uni",
    CN: "Chine",
    AU: "Australie",
    JP: "Japon",
    FR: "France",
    ES: "Espagne",
    IT: "Italie",
    NL: "Pays-Bas",
    PL: "Pologne",
    TW: "Taïwan",
  },
};

const COPY_ES: CatalogCopy = {
  ...COPY_EN,
  common: {
    ...COPY_EN.common,
    home: "Inicio",
    racks: "Power Racks",
    attachments: "Accesorios",
    compare: "Comparar",
    brands: "Marcas",
    countries: "Países",
    guides: "Guías",
    glossary: "Glosario",
    openData: "Datos abiertos",
    verifiedOn: "Verificado",
    viewSpecs: "Ver ficha",
    viewAll: "Ver todo",
    resetFilters: "Restablecer filtros",
    all: "Todos",
    searchPlaceholderRacks: "Buscar modelo, serie o marca...",
    searchPlaceholderAttachments: "Buscar accesorio, pasador o marca...",
    noMatchesTitle: "0 coincidencias",
    noMatchesHint: "Ningún elemento coincide con los filtros actuales. Relaja un criterio o restablece.",
    relaxFilters: "Relajar filtros:",
    clearSearch: "Borrar búsqueda",
    clearAllFilters: "Restablecer todos",
    yes: "Sí",
    no: "No",
    fromPrice: "Desde",
    officialSite: "Sitio oficial",
    metric: "Métrico (mm / kg)",
    imperial: "Imperial (in / lb)",
    modelsCount: "modelos",
    seriesCount: "series",
    attachmentsCount: "accesorios",
    brandsCount: "marcas",
    discontinued: "Descatalogado",
    upcoming: "Próximo",
    current: "En producción",
    sourceLink: "Fuente",
    safetyCritical: "Elemento crítico de carga",
    uhmwLined: "Forro UHMW",
    fourSidedHoles: "Perforación 4 caras",
    twoSidedHoles: "Perforación 2 caras",
    keyholeSlots: "Ranuras keyhole",
    anchorRequired: "Anclaje al suelo requerido",
    freeStanding: "Independiente",
    proprietaryFrame: "Estructura propietaria",
    bottomGussetNote: "La cartela inferior bloquea los orificios bajos",
  },
  source: {
    triggerAria: "Ver fuente de especificación y fecha",
    domain: "Dominio fuente",
    confidence: "Confianza",
    verifiedDate: "Última verificación",
    openSource: "Abrir fuente",
    excerpt: "Nota registrada",
    conflictHeading: "Fuentes en conflicto",
    conflictHint: "Varias fuentes informan valores distintos para este dato:",
  },
  spec: {
    ...COPY_EN.spec,
    groupStructure: "Estructura y dimensiones",
    groupPhysical: "Interfaz física (mm reales)",
    groupLoadSafety: "Carga y seguridad",
    groupCompatibility: "Claves de compatibilidad",
    tubeCrossSection: "Sección del poste",
    holeDiameter: "Diámetro de orificio",
    holeSpacingMain: "Paso de orificios",
    holeSpacingBench: "Paso zona press banca",
    holeFaces: "Caras perforadas",
    insideWidth: "Ancho interior",
    outsideWidth: "Ancho exterior",
    weightCapacity: "Capacidad de carga",
  },
  variants: {
    title: "Matriz Altura × Profundidad",
    subtitle: "Los colores se agrupan por tamaño para evitar tablas extensas.",
    heightRow: "Altura",
    depthCol: "Profundidad",
    colorsAvailable: "Acabados",
    colorCount: "colores",
    simulateSize: "Simular",
    msrpNotListed: "PVP no publicado",
    footprintDepth: "Huella",
  },
  commerce: {
    buyTitle: "Dónde comprar",
    regionLabel: "Región",
    officialMsrp: "PVP de referencia",
    verifiedDate: "Verificado",
    checkLatestPrice: "Consultar último precio",
    visitOfficial: "Visitar página oficial",
    disclosureNote: "Algunos enlaces pueden generar comisión sin coste adicional. Especificaciones neutrales.",
    noAffiliateNotice: "Esta marca no tiene programa de afiliados. Mantenemos el enlace oficial directo.",
    alternativesHeading: "Alternativas en stock con mismas cotas",
    alternativesSub: "Racks asociados con geometría de poste y perno equivalente:",
    universalAttachmentsHeading: "Accesorios universales compatibles",
    universalAttachmentsSub: "Accesorios multimarca validados para este poste:",
    sameTube: "Tubo exacto",
    closeTube: "Tubo similar",
    exactHole: "Orificio exacto",
    inRegion: "En región",
  },
  compare: {
    ...COPY_EN.compare,
    title: "Comparador de Power Racks",
    subtitle: "Compara de 2 a 4 racks en tolerancias reales en milímetros e intercambio direccional.",
    differencesOnly: "Solo diferencias",
    selectRacks: "Racks a comparar (2–4)",
    addRackPlaceholder: "Añadir power rack...",
    remove: "Quitar",
    specColumn: "Especificación",
    needTwoRacks: "Selecciona al menos 2 racks para inspeccionar diferencias.",
    directionalTitle: "Intercambio direccional de accesorios",
    curatedMatchups: "Comparativas destacadas",
    openInMatrix: "Abrir matriz de compatibilidad",
  },
  detail: {
    ...COPY_EN.detail,
    checkCompatibility: "Comprobar compatibilidad",
    simulateInGarage: "Simular en garaje",
    physicalInterface: "Resumen de interfaz física",
    percentilesTitle: "Percentil en el catálogo",
    generationDiffTitle: "Cambios entre generaciones",
    compatPreviewTitle: "Vista previa de accesorios compatibles",
    openFullMatrix: "Ver todos los accesorios en la matriz",
    compatRacksTitle: "Series de racks compatibles",
    compareWithOthers: "Comparar con otros racks",
  },
  structureTypes: {
    four_post: "Power Rack de 4 postes",
    six_post: "Power Rack de 6 postes",
    half_rack: "Half Rack",
    wall_mount: "Rack de pared fijo",
    flat_foot: "Rack de base plana",
    folding_wall: "Rack de pared plegable",
  },
  attachmentCategories: {
    j_cup: "J-Cups",
    spotter_arms: "Brazos de seguridad",
    safety_straps: "Correas de seguridad",
    dip_attachment: "Barras de fondos",
    landmine: "Landmine",
    weight_horn: "Soportes para discos",
    jammer_arms: "Brazos de palanca",
    leg_roller: "Rodillo para piernas",
  },
  mountTypes: {
    pin_only: "de pasador simple",
    wrap_3_side: "abrazadera de 3 caras",
    wrap_4_side: "abrazadera de 4 caras",
    bolt_on: "atornillado",
    keyhole: "ranura keyhole",
    span_crossmember: "travesaño entre postes",
    proprietary: "montaje propietario",
  },
  countriesMap: {
    US: "Estados Unidos",
    CA: "Canadá",
    DE: "Alemania",
    SE: "Suecia",
    GB: "Reino Unido",
    CN: "China",
    AU: "Australia",
    JP: "Japón",
    FR: "Francia",
    ES: "España",
    IT: "Italia",
    NL: "Países Bajos",
    PL: "Polonia",
    TW: "Taiwán",
  },
};

const COPY_JA: CatalogCopy = {
  ...COPY_EN,
  common: {
    ...COPY_EN.common,
    home: "ホーム",
    racks: "パワーラック",
    attachments: "アタッチメント",
    compare: "比較",
    brands: "ブランド",
    countries: "生産国別",
    guides: "ガイド",
    glossary: "用語集",
    openData: "オープンデータ",
    verifiedOn: "確認日",
    viewSpecs: "仕様を見る",
    viewAll: "すべて見る",
    resetFilters: "条件をリセット",
    all: "すべて",
    searchPlaceholderRacks: "モデル・シリーズ・ブランドを検索...",
    searchPlaceholderAttachments: "アタッチメント・ピン径・ブランドを検索...",
    noMatchesTitle: "0 件一致",
    noMatchesHint: "条件に合う製品がありません。条件を緩めるかリセットしてください。",
    relaxFilters: "条件を緩和:",
    clearSearch: "検索をクリア",
    clearAllFilters: "すべてリセット",
    yes: "あり",
    no: "なし",
    fromPrice: "参考価格",
    officialSite: "公式サイト",
    metric: "メートル法 (mm / kg)",
    imperial: "ヤード・ポンド法 (in / lb)",
    modelsCount: "モデル",
    seriesCount: "シリーズ",
    attachmentsCount: "アタッチメント",
    brandsCount: "ブランド",
    discontinued: "生産終了",
    upcoming: "発売予定",
    current: "現行品",
    sourceLink: "出典",
    safetyCritical: "耐荷重・安全重要パーツ",
    uhmwLined: "UHMW保護ライナー",
    fourSidedHoles: "4面穴",
    twoSidedHoles: "2面穴",
    keyholeSlots: "側面キーホール対応",
    anchorRequired: "床アンカー固定必須",
    freeStanding: "自立式",
    proprietaryFrame: "独自フレーム規格",
    bottomGussetNote: "底部ガセットにより下部の穴が使用不可",
  },
  source: {
    triggerAria: "仕様出典と確認日を表示",
    domain: "出典ドメイン",
    confidence: "信頼区分",
    verifiedDate: "最終確認日",
    openSource: "出典を開く",
    excerpt: "記録メモ",
    conflictHeading: "出典間の数値不一致",
    conflictHint: "複数の出典で異なる数値が報告されています:",
  },
  spec: {
    ...COPY_EN.spec,
    groupStructure: "構造・設置寸法",
    groupPhysical: "物理インターフェース (実測 mm)",
    groupLoadSafety: "耐荷重・安全仕様",
    groupCompatibility: "互換性チェック項目",
    tubeCrossSection: "支柱断面サイズ",
    tubeNominal: "公称支柱サイズ",
    steelGauge: "鋼材ゲージ",
    wallThickness: "肉厚",
    holeDiameter: "穴径",
    holeClearance: "穴クリアランス",
    holeSpacingMain: "基本穴ピッチ",
    holeSpacingBench: "ベンチゾーンピッチ",
    holeFaces: "穴あけ面数",
    keyholeSlots: "側面キーホール",
    hardwareBolt: "組立ボルト規格",
    structureType: "構造タイプ",
    insideWidth: "支柱内幅",
    outsideWidth: "支柱外幅",
    weightCapacity: "公称耐荷重",
    anchorRequired: "床固定要否",
    bottomGusset: "フラットフット補強板",
    proprietaryFrame: "汎用互換エコシステム",
    releaseYear: "発売年",
    category: "カテゴリ",
    mountType: "固定方式",
    pinDiameter: "ピン径",
    pinCount: "ピン本数",
    pinCenterSpan: "複数ピン中心間距離",
    targetUpright: "適合支柱サイズ",
    targetInsideWidth: "適合内幅",
    requires4Sided: "4面穴必須",
    uhmwLined: "UHMW保護",
    safetyCritical: "耐荷重安全パーツ",
    singlePinDowngrade: "1本ピン運用可否",
    availableRegions: "販売地域",
    uniformSpacing: "均等ピッチ",
    blockedBottomHoles: "下部穴干渉あり",
    noneBlocked: "なし",
  },
  variants: {
    title: "高さ × 奥行き バリエーション表",
    subtitle: "カラー違いをサイズ単位で集約し、価格帯を整理しています。",
    heightRow: "高さ",
    depthCol: "奥行き",
    colorsAvailable: "カラー展開",
    colorCount: "色",
    simulateSize: "空間検証",
    msrpNotListed: "参考価格未公開",
    footprintDepth: "設置奥行",
  },
  commerce: {
    buyTitle: "販売チャネル・価格確認",
    regionLabel: "地域",
    officialMsrp: "メーカー参考価格",
    verifiedDate: "確認日",
    checkLatestPrice: "最新価格を確認",
    visitOfficial: "公式製品ページを開く",
    disclosureNote: "一部リンクは紹介料を得る場合がありますが、仕様評価は中立です。",
    noAffiliateNotice: "このブランドは公開アフィリエイト非対応のため、公式直リンクを維持しています。",
    alternativesHeading: "同規格の在庫あり代替ラック",
    alternativesSub: "支柱断面・穴径が一致または近似するパートナーモデル:",
    universalAttachmentsHeading: "互換性の高い汎用アタッチメント",
    universalAttachmentsSub: "この支柱規格に対して適合判定済みの他社パーツ:",
    sameTube: "同一支柱",
    closeTube: "近似支柱",
    exactHole: "同一穴径",
    inRegion: "地域対応",
  },
  filters: {
    ...COPY_EN.filters,
    tubeEcosystem: "支柱サイズ (実測 mm)",
    holeDiameter: "穴径",
    holeSpacing: "穴ピッチ",
    structureType: "構造タイプ",
    heightBucket: "高さ帯",
    depthBucket: "奥行き帯",
    region: "販売地域",
    brand: "ブランド",
    category: "カテゴリ",
    mountType: "固定方式",
    safetyOnly: "安全重要パーツのみ",
    showingResults: "表示件数",
    addToCompare: "比較に追加",
    selectedForCompare: "選択中",
    compareLimitReached: "最大4モデルまで比較可能",
    compareBarTitle: "比較リスト",
    compareNow: "比較する",
    clearCompare: "クリア",
    heightLow: "低め (≤ 208 cm)",
    heightMid: "標準 (209–236 cm)",
    heightTall: "高め (> 236 cm)",
    depthShallow: "省奥行 (≤ 61 cm)",
    depthMid: "標準 (62–81 cm)",
    depthDeep: "深め (> 81 cm)",
    westsideBench: "ウェストサイド穴あり",
    tubeTrue3x3: 'インチ 3×3" (76.2 mm)',
    tubeMetric75: "メトリック 75×75 mm",
    tubeGerman80: "ドイツ 80×80 mm",
    tubeSwedish70: "スウェーデン 70×70 mm",
    tube2x3: '2×3" / 50×75 mm',
    tube2x2: '2×2" / 50×50 mm',
  },
  compare: {
    ...COPY_EN.compare,
    title: "パワーラック並列比較",
    subtitle: "2〜4モデルの支柱ミリ実測値・穴ピッチ・双方向互換性を一括比較します。",
    differencesOnly: "差分のみ表示",
    selectRacks: "比較対象ラック (2–4)",
    addRackPlaceholder: "ラックを追加...",
    remove: "削除",
    specColumn: "仕様項目",
    needTwoRacks: "2モデル以上選択するとミリ公差と互換差を表示します。",
    directionalTitle: "双方向アタッチメント互換判定",
    directionalSub: "支柱外径差と4穴累積ピッチずれから方向別に計算しています。",
    asymmetricWarning: "この2機種間では片方向のみ適合する非対称公差が発生します。",
    symmetricNote: "双方向で同一の適合レベルとなります。",
    directionAToB: "A社パーツ → Bラック",
    directionBToA: "B社パーツ → Aラック",
    probeSingleJcup: "1本ピン Jカップ (3面包み)",
    probeDualSpotter: "2本ピン セーフティアーム (4穴)",
    probeSingleAcc: "1本ピン 汎用パーツ",
    probeCrossmember: "クロスメンバー内幅",
    shimHint: "片側UHMWシム目安",
    curatedMatchups: "人気の定番対決",
    openInMatrix: "互換マトリクスで詳細確認",
  },
  detail: {
    ...COPY_EN.detail,
    checkCompatibility: "互換性を確認",
    simulateInGarage: "ガレージ空間を検証",
    physicalInterface: "主要物理インターフェース",
    percentilesTitle: "データベース内パーセンタイル",
    percentilesSub: "収録済み全ラック中での相対位置。",
    pctCapacity: "耐荷重",
    pctHeight: "最大高さ",
    pctDepth: "最大奥行",
    pctPrice: "最安価格帯",
    generationDiffTitle: "世代変更・仕様差異アラート",
    generationDiffSub: "パーツ購入前に所有ラックの世代を確認してください。",
    genField: "変更項目",
    genPrevious: "旧世代",
    genCurrent: "現行世代",
    genImpact: "互換影響",
    impactBreaking: "非互換",
    impactMinor: "軽微",
    impactNone: "影響なし",
    compatPreviewTitle: "適合アタッチメント速報",
    compatPreviewSub: "実測ミリ値から全アタッチメントを自動判定。",
    openFullMatrix: "互換マトリクスで全件を見る",
    compatRacksTitle: "適合パワーラックシリーズ一覧",
    compatRacksSub: "全収録ラックシリーズに対するリアルタイム適合判定。",
    mountSummary: "取付・ピン仕様",
    compareWithOthers: "他モデルと比較する",
  },
  structureTypes: {
    four_post: "4柱パワーラック",
    six_post: "6柱パワーラック",
    half_rack: "ハーフラック",
    wall_mount: "壁固定ラック",
    flat_foot: "フラットフットラック",
    folding_wall: "折りたたみ壁掛ラック",
  },
  attachmentCategories: {
    j_cup: "Jカップ",
    spotter_arms: "スポッターアーム",
    safety_straps: "セーフティストラップ",
    dip_attachment: "ディップスバー",
    landmine: "ランドマイン",
    weight_horn: "プレートストレージ",
    jammer_arms: "レバー / ジャマーアーム",
    leg_roller: "レッグローラー",
  },
  mountTypes: {
    pin_only: "ピン差し込み式",
    wrap_3_side: "3面ラップ式",
    wrap_4_side: "4面ラップ式",
    bolt_on: "ボルト固定式",
    keyhole: "キーホール式",
    span_crossmember: "クロスメンバー連結",
    proprietary: "専用独自マウント",
  },
  bundleTypes: {
    rack_only: "ラック単体",
    with_pullup: "懸垂バー付",
    with_lat_pulldown: "ラットプル付",
    with_functional_trainer: "ケーブルマシン統合",
    bundle: "セット構成",
  },
  countriesMap: {
    US: "アメリカ",
    CA: "カナダ",
    DE: "ドイツ",
    SE: "スウェーデン",
    GB: "イギリス",
    CN: "中国",
    AU: "オーストラリア",
    JP: "日本",
    FR: "フランス",
    ES: "スペイン",
    IT: "イタリア",
    NL: "オランダ",
    PL: "ポーランド",
    TW: "台湾",
  },
};

const COPY_ZH: CatalogCopy = {
  common: {
    home: "首页",
    racks: "深蹲架",
    attachments: "配件",
    compare: "对比",
    brands: "品牌",
    countries: "品牌产地",
    guides: "选购指南",
    glossary: "术语表",
    openData: "开放数据",
    verifiedOn: "核对日期",
    viewSpecs: "查看规格",
    viewAll: "查看全部",
    resetFilters: "重置筛选",
    all: "全部",
    searchPlaceholderRacks: "搜索架型、系列或品牌...",
    searchPlaceholderAttachments: "搜索配件、销径或品牌...",
    noMatchesTitle: "0 项匹配",
    noMatchesHint: "当前筛选条件下暂无匹配条目，可放宽任一条件或一键重置。",
    relaxFilters: "一键放宽条件：",
    clearSearch: "清空关键词",
    clearAllFilters: "重置全部条件",
    yes: "是",
    no: "否",
    fromPrice: "起售价",
    officialSite: "品牌官网",
    metric: "公制 (mm / kg)",
    imperial: "英制 (in / lb)",
    modelsCount: "款架型",
    seriesCount: "个系列",
    attachmentsCount: "款配件",
    brandsCount: "个品牌",
    discontinued: "已停产",
    upcoming: "即将发售",
    current: "在售",
    sourceLink: "数据来源",
    safetyCritical: "承重安全关键件",
    uhmwLined: "含 UHMW 护垫",
    fourSidedHoles: "四面开孔",
    twoSidedHoles: "两面开孔",
    keyholeSlots: "侧面钥匙孔",
    anchorRequired: "需膨胀螺栓固定",
    freeStanding: "可独立摆放",
    proprietaryFrame: "专有非标框架",
    bottomGussetNote: "底部三角加强筋会遮挡最下方若干立柱孔",
  },
  source: {
    triggerAria: "查看规格数据来源与核对日期",
    domain: "来源域名",
    confidence: "可信度",
    verifiedDate: "核对日期",
    openSource: "访问原页面",
    excerpt: "核验摘录",
    conflictHeading: "多处口径存在冲突",
    conflictHint: "以下多份来源给出了不一致的数值，请以实测为准：",
  },
  spec: {
    groupStructure: "结构与占地尺寸",
    groupPhysical: "物理接口（毫米真值）",
    groupLoadSafety: "承重与安全参数",
    groupCompatibility: "兼容关键属性",
    tubeCrossSection: "立柱管材截面",
    tubeNominal: "官网标称管材",
    steelGauge: "钢材规格 (Gauge)",
    wallThickness: "管壁厚度",
    holeDiameter: "立柱孔径",
    holeClearance: "孔径余量公差",
    holeSpacingMain: "主孔距",
    holeSpacingBench: "卧推加密孔距",
    holeFaces: "开孔面数",
    keyholeSlots: "侧面钥匙孔",
    hardwareBolt: "装配紧固螺栓",
    structureType: "结构形态",
    insideWidth: "立柱内宽",
    outsideWidth: "立柱外宽",
    weightCapacity: "标称最大承重",
    anchorRequired: "地面固定要求",
    bottomGusset: "平脚三角加强筋",
    proprietaryFrame: "跨品牌通用生态",
    releaseYear: "发布年份",
    category: "配件分类",
    mountType: "装卡方式",
    pinDiameter: "插销直径",
    pinCount: "插销数量",
    pinCenterSpan: "多孔中心跨距",
    targetUpright: "适配立柱管材",
    targetInsideWidth: "适配内宽跨距",
    requires4Sided: "是否依赖四面孔",
    uhmwLined: "UHMW 防刮内衬",
    safetyCritical: "承重安全关键件",
    singlePinDowngrade: "可降级单销安装",
    availableRegions: "销售覆盖大区",
    uniformSpacing: "全柱等距（无卧推加密区）",
    blockedBottomHoles: "遮挡底部孔位",
    noneBlocked: "无遮挡",
  },
  variants: {
    title: "高度 × 深度 规格矩阵",
    subtitle: "同尺寸多配色已自动折叠汇总，避免冗长 SKU 表格。",
    heightRow: "高度",
    depthCol: "深度",
    colorsAvailable: "可选配色",
    colorCount: "种配色",
    simulateSize: "带入模拟",
    msrpNotListed: "官方未标明售价",
    footprintDepth: "占地深",
  },
  commerce: {
    buyTitle: "分区购买入口",
    regionLabel: "购买大区",
    officialMsrp: "官方参考价",
    verifiedDate: "核对日期",
    checkLatestPrice: "查看最新价格",
    visitOfficial: "前往品牌官网页面",
    disclosureNote: "部分商城外链可能产生联盟佣金，不影响您的购买价格，参数评测保持中立。",
    noAffiliateNotice: "该品牌暂未开放公开联盟渠道，保留直达官网链接供客观参考。",
    alternativesHeading: "同规格现货平替深蹲架",
    alternativesSub: "立柱管材与孔径高度接近的合作渠道现货架型：",
    universalAttachmentsHeading: "高兼容度通用配件推荐",
    universalAttachmentsSub: "按当前立柱毫米真值实时核验可用的跨品牌配件：",
    sameTube: "同管材",
    closeTube: "近似管材",
    exactHole: "同孔径",
    inRegion: "本区现货",
  },
  filters: {
    tubeEcosystem: "立柱管材（毫米真值）",
    holeDiameter: "立柱孔径",
    holeSpacing: "孔距规格",
    structureType: "结构形态",
    heightBucket: "高度区间",
    depthBucket: "深度区间",
    region: "销售大区",
    brand: "品牌",
    category: "配件分类",
    mountType: "装卡方式",
    safetyOnly: "仅看承重安全关键件",
    showingResults: "当前显示",
    addToCompare: "加入对比",
    selectedForCompare: "已选对比",
    compareLimitReached: "最多同时对比 4 款架型",
    compareBarTitle: "已选对比深蹲架",
    compareNow: "立即对比",
    clearCompare: "清空",
    heightLow: '低矮空间 (≤ 208 cm / 82")',
    heightMid: '标准车库 (209–236 cm / 83–93")',
    heightTall: '挑高商用 (> 236 cm / 93")',
    depthShallow: '紧凑省位 (≤ 61 cm / 24")',
    depthMid: '均衡实用 (62–81 cm / 25–32")',
    depthDeep: '深笼宽敞 (> 81 cm / 32")',
    westsideBench: "含 Westside 卧推加密孔",
    tubeTrue3x3: '真美制 3×3" (76.2 mm)',
    tubeMetric75: "公制 75×75 mm",
    tubeGerman80: "德系 80×80 mm",
    tubeSwedish70: "瑞典 70×70 mm",
    tube2x3: '2×3" / 50×75 mm',
    tube2x2: '2×2" / 50×50 mm',
  },
  compare: {
    title: "深蹲架多款并排对比",
    subtitle: "支持自选 2 至 4 款深蹲架，直观对比毫米真值公差、结构参数与单向配件互换结论。",
    differencesOnly: "只看差异项",
    selectRacks: "对比架型（2–4 款）",
    addRackPlaceholder: "选择要加入对比的深蹲架...",
    remove: "移除",
    specColumn: "参数项",
    needTwoRacks: "请至少选择 2 款深蹲架以查看毫米公差与跨品牌互换分析。",
    directionalTitle: "双向配件互换单向公差分析",
    directionalSub: "严格区分方向性（如 76.2mm 套 75.0mm 需垫片，反向卡死）与 4 孔累计漂移。",
    asymmetricWarning: "检测到单向兼容不对称：两款立柱在相反方向上的装配结果不同。",
    symmetricNote: "双向互换测试得出一致的物理适配等级。",
    directionAToB: "A 品牌配件装上 B 架",
    directionBToA: "B 品牌配件装上 A 架",
    probeSingleJcup: "单销 J-Cup（三面包覆）",
    probeDualSpotter: "双销护杠（跨 4 孔）",
    probeSingleAcc: "单销通用配件",
    probeCrossmember: "内跨距横梁 / 引体杆",
    shimHint: "单侧建议 UHMW 垫片",
    curatedMatchups: "热门精选对决",
    openInMatrix: "前往兼容矩阵深度核验",
  },
  detail: {
    checkCompatibility: "检测配件兼容性",
    simulateInGarage: "带入车库空间模拟",
    physicalInterface: "关键物理接口摘要",
    percentilesTitle: "同库百分位刻度",
    percentilesSub: "在全站全部已核验深蹲架中的相对位置。",
    pctCapacity: "标称承重",
    pctHeight: "最大高度",
    pctDepth: "最大深度",
    pctPrice: "起售价位",
    generationDiffTitle: "跨代硬件差异警示",
    generationDiffSub: "购买替换件或第三方配件前，务必核对自家架体所属世代。",
    genField: "变更项",
    genPrevious: "旧世代",
    genCurrent: "现款世代",
    genImpact: "兼容影响",
    impactBreaking: "不兼容变更",
    impactMinor: "细微差异",
    impactNone: "无影响",
    compatPreviewTitle: "兼容配件实时速览",
    compatPreviewSub: "基于当前立柱毫米真值自动评估全库配件。",
    openFullMatrix: "在完整兼容矩阵中查看全部配件",
    compatRacksTitle: "适配深蹲架系列实时速览",
    compatRacksSub: "针对全站所有已收录深蹲架系列的毫米公差判定。",
    mountSummary: "装卡方式与插销规格",
    compareWithOthers: "与其他深蹲架对比",
  },
  structureTypes: {
    four_post: "四柱深蹲架",
    six_post: "六柱深蹲架",
    half_rack: "半架 (Half Rack)",
    wall_mount: "固定墙挂架",
    flat_foot: "平脚免打孔架",
    folding_wall: "折叠墙挂架",
  },
  attachmentCategories: {
    j_cup: "J-Cup 杠铃托",
    spotter_arms: "护杠 / Spotter Arms",
    safety_straps: "尼龙安全带",
    dip_attachment: "双杠臂屈伸架",
    landmine: "地雷管",
    weight_horn: "挂片柱",
    jammer_arms: "杠杆推举臂",
    leg_roller: "滚筒腿垫",
  },
  mountTypes: {
    pin_only: "纯插销式",
    wrap_3_side: "三面包覆卡口",
    wrap_4_side: "四面全包卡口",
    bolt_on: "螺栓紧固",
    keyhole: "侧面钥匙孔",
    span_crossmember: "内跨距横梁安装",
    proprietary: "品牌专有接口",
  },
  bundleTypes: {
    rack_only: "裸架",
    with_pullup: "含引体杆",
    with_lat_pulldown: "含高位下拉",
    with_functional_trainer: "含大飞鸟拉索",
    bundle: "组合套装",
  },
  countriesMap: {
    US: "美国",
    CA: "加拿大",
    DE: "德国",
    SE: "瑞典",
    GB: "英国",
    CN: "中国",
    AU: "澳大利亚",
    JP: "日本",
    FR: "法国",
    ES: "西班牙",
    IT: "意大利",
    NL: "荷兰",
    PL: "波兰",
    TW: "中国台湾",
  },
};

const CATALOG_COPY_BY_LOCALE: Record<Locale, CatalogCopy> = {
  en: COPY_EN,
  de: COPY_DE,
  fr: COPY_FR,
  es: COPY_ES,
  ja: COPY_JA,
  zh: COPY_ZH,
};

export function getCatalogCopy(locale: Locale): CatalogCopy {
  return CATALOG_COPY_BY_LOCALE[locale];
}

export function getConfidenceBadgeVariant(confidence: ConfidenceLevel): "l1" | "dimension" | "secondary" | "muted" {
  switch (confidence) {
    case "official_spec":
      return "l1";
    case "caliper_measured":
      return "dimension";
    case "community_verified":
      return "secondary";
    case "estimated":
      return "muted";
  }
}

export function getCompatBadgeVariant(level: CompatibilityLevel): "l1" | "l2" | "l3" | "l4" {
  switch (level) {
    case "L1_exact_fit":
      return "l1";
    case "L2_minor_play":
      return "l2";
    case "L3_adapter_required":
      return "l3";
    case "L4_incompatible":
      return "l4";
  }
}

export function getMissingReasonKey(reason: MissingReason): string {
  switch (reason) {
    case "undisclosed":
      return "missing.undisclosed";
    case "conflicting":
      return "missing.conflicting";
    case "not_applicable":
      return "missing.not_applicable";
  }
}

export type TubeEcosystemBucket = "true_3x3" | "metric_75" | "german_80" | "swedish_70" | "rect_2x3" | "small_2x2";

export function classifyTubeEcosystem(frontMm: number, sideMm: number): TubeEcosystemBucket {
  const maxSide = Math.max(frontMm, sideMm);
  const minSide = Math.min(frontMm, sideMm);
  if (maxSide >= 79 && minSide >= 79) {
    return "german_80";
  }
  if (Math.abs(frontMm - 76.2) <= 0.4 && Math.abs(sideMm - 76.2) <= 0.4) {
    return "true_3x3";
  }
  if (Math.abs(frontMm - 75) <= 0.6 && Math.abs(sideMm - 75) <= 0.6) {
    return "metric_75";
  }
  if (Math.abs(frontMm - 70) <= 1.2 && Math.abs(sideMm - 70) <= 1.2) {
    return "swedish_70";
  }
  if (maxSide >= 68 && minSide <= 60) {
    return "rect_2x3";
  }
  return "small_2x2";
}
