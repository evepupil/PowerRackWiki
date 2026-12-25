import { getDefaultUnitSystem, type Locale, type UnitSystem } from "@powerrack/catalog";
import type {
  BarbellPresetId,
  BenchPosition,
  ClearanceStatus,
  PlatePresetId,
  PullupMountMode,
  RoomPresetId,
  SpaceRecommendationCode,
} from "@powerrack/rack-core";

export interface SpaceSimulatorCopy {
  readonly subtitle: string;
  readonly invalidUrlBanner: string;
  readonly dismissLabel: string;
  readonly exportPng: string;
  readonly exportingPng: string;
  readonly exportFailed: string;
  readonly copyShareLink: string;
  readonly copyRedditMd: string;
  readonly copiedFeedback: string;
  readonly mobileControlsOpen: string;
  readonly mobileControlsClose: string;
  readonly roomPresetsHeading: string;
  readonly roomDimensionsHeading: string;
  readonly roomWidthLabel: string;
  readonly roomDepthLabel: string;
  readonly roomHeightLabel: string;
  readonly matThicknessLabel: string;
  readonly obstructionLabel: string;
  readonly floorSlopeLabel: string;
  readonly lifterAndBarHeading: string;
  readonly userHeightLabel: string;
  readonly barbellPresetLabel: string;
  readonly barbellCustomLabel: string;
  readonly platePresetLabel: string;
  readonly rackSetupHeading: string;
  readonly catalogRackLabel: string;
  readonly customRackOption: string;
  readonly variantLabel: string;
  readonly rackHeightLabel: string;
  readonly rackDepthLabel: string;
  readonly rackOuterWidthLabel: string;
  readonly cableRearDepthLabel: string;
  readonly backWallGapLabel: string;
  readonly rackOffsetLabel: string;
  readonly pullupMountLabel: string;
  readonly benchSetupHeading: string;
  readonly benchPositionLabel: string;
  readonly inclineAngleLabel: string;
  readonly checkCompatForRack: string;
  readonly validRangePrefix: string;
  readonly effectiveCeilingLabel: string;
  readonly scoreboardHeading: string;
  readonly blueprintCardTitle: string;
  readonly fixesHeading: string;
  readonly allClearNotice: string;
  readonly leftShortLabel: string;
  readonly rightShortLabel: string;
  readonly perSideSuffix: string;
  readonly peakPrefix: string;
  readonly occupiedDepthPrefix: string;
  readonly shortChecks: {
    readonly plate_loading: string;
    readonly sleeve_pinch: string;
    readonly rack_height: string;
    readonly pullup_headroom: string;
    readonly overhead_press: string;
    readonly room_depth: string;
  };
  readonly checks: {
    readonly plate_loading: string;
    readonly sleeve_pinch: string;
    readonly rack_height: string;
    readonly pullup_headroom: string;
    readonly overhead_press: string;
    readonly room_depth: string;
    readonly incline_bench: string;
    readonly floor_slope: string;
  };
  readonly statusLabels: Record<ClearanceStatus, string>;
  readonly roomPresets: Record<
    RoomPresetId,
    { readonly short: string; readonly dimsImperial: string; readonly dimsMetric: string }
  >;
  readonly barbellPresets: Record<BarbellPresetId, string>;
  readonly platePresets: Record<PlatePresetId, string>;
  readonly pullupMounts: Record<PullupMountMode, string>;
  readonly benchPositions: Record<BenchPosition, string>;
  readonly quickFix: {
    readonly useShortBar: string;
    readonly centerRack: string;
    readonly switch80Rack: string;
    readonly switch72Rack: string;
    readonly invertPullup: string;
    readonly switch25lbPlates: string;
    readonly moveBenchOut: string;
    readonly use30Depth: string;
    readonly reduceBackWallGap: string;
    readonly use24Depth: string;
    readonly benchInsideRack: string;
  };
  readonly recommendations: Record<SpaceRecommendationCode, string>;
}

interface UnitDependentCopy {
  readonly invalidUrlBanner: string;
  readonly inclineCheckTitle: string;
  readonly barbellPresets: Record<BarbellPresetId, string>;
  readonly platePresets: Record<PlatePresetId, string>;
  readonly pullupMounts: Record<PullupMountMode, string>;
  readonly quickFix: SpaceSimulatorCopy["quickFix"];
  readonly recommendations: Record<SpaceRecommendationCode, string>;
}

type BaseSpaceCopy = Omit<
  SpaceSimulatorCopy,
  "invalidUrlBanner" | "barbellPresets" | "platePresets" | "pullupMounts" | "quickFix" | "recommendations" | "checks"
> & {
  readonly checks: Omit<SpaceSimulatorCopy["checks"], "incline_bench">;
  readonly unitVariants: Record<UnitSystem, UnitDependentCopy>;
};

const BASE_COPY_BY_LOCALE: Record<Locale, BaseSpaceCopy> = {
  en: {
    subtitle:
      "Real-time 2D top-down & side-elevation clearance checks for plate loading, sleeve pinch, pull-ups, standing OHP, and room depth.",
    dismissLabel: "Dismiss",
    exportPng: "Export Blueprint PNG",
    exportingPng: "Exporting...",
    exportFailed: "PNG export failed. Please retry.",
    copyShareLink: "Copy Share Link",
    copyRedditMd: "Copy Reddit Markdown",
    copiedFeedback: "Copied",
    mobileControlsOpen: "Edit Room & Rack Controls",
    mobileControlsClose: "Hide Controls",
    roomPresetsHeading: "Room Presets",
    roomDimensionsHeading: "Room & Ceiling",
    roomWidthLabel: "Room Width",
    roomDepthLabel: "Room Depth",
    roomHeightLabel: "Ceiling Height",
    matThicknessLabel: "Rubber Mat",
    obstructionLabel: "Ceiling Beam / Track",
    floorSlopeLabel: "Floor Slope",
    lifterAndBarHeading: "Lifter, Barbell & Plates",
    userHeightLabel: "Lifter Height",
    barbellPresetLabel: "Barbell Length",
    barbellCustomLabel: "Custom Bar Length",
    platePresetLabel: "Bumper Plate Dia",
    rackSetupHeading: "Power Rack Dimensions",
    catalogRackLabel: "Load Real Rack Model (90)",
    customRackOption: "Custom Rack Dimensions",
    variantLabel: "Height × Depth Variant",
    rackHeightLabel: "Rack Height",
    rackDepthLabel: "Rack Footprint Depth",
    rackOuterWidthLabel: "Outer Width",
    cableRearDepthLabel: "Rear Cable Stack",
    backWallGapLabel: "Rear Wall Gap",
    rackOffsetLabel: "Left/Right Offset",
    pullupMountLabel: "Pull-Up Bar Mount",
    benchSetupHeading: "Incline Bench Check",
    benchPositionLabel: "Bench Position",
    inclineAngleLabel: "Incline Angle",
    checkCompatForRack: "Check Compatible Attachments",
    validRangePrefix: "Valid range:",
    effectiveCeilingLabel: "Eff. Ceiling",
    scoreboardHeading: "6-Point Clearance Check",
    blueprintCardTitle: "Dual-View 2D Garage Blueprint",
    fixesHeading: "Room Fixes & Options",
    allClearNotice: "All clearance checks pass — clear for setup.",
    leftShortLabel: "L",
    rightShortLabel: "R",
    perSideSuffix: "/ side",
    peakPrefix: "Peak",
    occupiedDepthPrefix: "Used",
    shortChecks: {
      plate_loading: "Plate Loading",
      sleeve_pinch: "Sleeve Gap",
      rack_height: "Rack Height",
      pullup_headroom: "Pull-Up",
      overhead_press: "OHP",
      room_depth: "Room Depth",
    },
    checks: {
      plate_loading: "Plate Loading (Min Side)",
      sleeve_pinch: "Sleeve Pinch Gap",
      rack_height: "Rack Height & Assembly",
      pullup_headroom: "Pull-Up Headroom",
      overhead_press: "Standing OHP Lockout",
      room_depth: "Room Depth & Front Clearance",
      floor_slope: "Garage Drainage Slope",
    },
    statusLabels: { safe: "Clear", warn: "Tight", danger: "Collision" },
    roomPresets: {
      single_car_garage: { short: "1-Car Garage", dimsImperial: "10×20×8 ft", dimsMetric: "3.0×6.1×2.4 m" },
      two_car_garage: { short: "2-Car Garage", dimsImperial: "20×20×9 ft", dimsMetric: "6.1×6.1×2.7 m" },
      low_basement: { short: "Low Basement", dimsImperial: "12×16×7.5 ft", dimsMetric: "3.7×4.9×2.3 m" },
      spare_bedroom: { short: "Spare Room", dimsImperial: "10×11×8 ft", dimsMetric: "3.0×3.4×2.4 m" },
    },
    benchPositions: { in: "Inside Rack", out: "Outside Rack" },
    unitVariants: {
      imperial: {
        invalidUrlBanner:
          "Some shared link parameters were invalid or out of range and fell back to the 10×20×8 ft single-car garage preset.",
        inclineCheckTitle: "Shallow-Rack Incline Bench",
        barbellPresets: {
          mens_olympic: "86.6\" Men's",
          womens_olympic: "79.1\" Women's",
          short_olympic: '72" Short',
        },
        platePresets: {
          bumper_45lb: '45 lb (17.7")',
          bumper_35lb: '35 lb (15.4")',
          bumper_25lb: '25 lb (12.6")',
        },
        pullupMounts: {
          standard: 'Flat (0")',
          lowered: 'Lowered (-4")',
          inverted: 'Inverted (-6")',
          raised: 'Raised (+6")',
        },
        quickFix: {
          useShortBar: 'Use 72" Short Bar',
          centerRack: "Center Rack",
          switch80Rack: 'Switch to 80" Rack',
          switch72Rack: 'Switch to 72" Rack',
          invertPullup: 'Invert Pull-Up (-6")',
          switch25lbPlates: "Use 25 lb Plates",
          moveBenchOut: "Bench Outside Rack",
          use30Depth: 'Use 30" Rack Depth',
          reduceBackWallGap: 'Set Rear Gap to 6"',
          use24Depth: 'Switch to 24" Depth',
          benchInsideRack: "Bench Inside Rack",
        },
        recommendations: {
          use_short_barbell_72in: 'Under 12" loading room. Switch to a 72" short Olympic bar.',
          tight_plate_loading_consider_short_bar: '12"–18" tight plate loading; a 72" short bar eases loading.',
          center_rack_in_room: "Re-center the rack horizontally to balance both walls.",
          sleeve_pinch_risk_narrower_rack: 'Under 2" collar gap risks pinching hands on uprights.',
          watch_hands_near_sleeves: '2"–4" sleeve clearance is tight; watch hand placement.',
          rack_exceeds_ceiling_choose_shorter_uprights: "Rack height exceeds effective ceiling; pick shorter uprights.",
          assemble_horizontal_and_slide_in: "Tight vertical margin: pre-assemble top frame horizontally.",
          flip_or_lower_pullup_bar_or_shorter_rack:
            'Under 12" pull-up headroom; invert bar (-6") or pick shorter rack.',
          invert_pullup_bar_for_extra_headroom: '12"–18" headroom; invert pull-up bar (-6") for comfortable reps.',
          switch_to_25lb_plates_for_ohp: '45 lb bumpers hit ceiling; 25 lb plates save 2.55" of height.',
          perform_seated_overhead_press: "Ceiling too low for standing OHP; switch to seated press.",
          control_ohp_lockout_near_ceiling: 'Under 3" margin at lockout; control bar path near ceiling.',
          move_incline_bench_outside_or_use_30in_rack:
            '24" rack interferes at ≥30° incline; move bench out or pick 30" depth.',
          level_floor_platform_or_shim_rack:
            "Noticeable floor slope drop across footprint; level platform or shim base.",
          room_depth_exceeded_reduce_rack_or_gap:
            "Rack footprint + rear stack + wall gap exceeds room depth; choose a shallower rack or reduce rear gap.",
          tight_front_room_depth:
            'Tight front training clearance (under 36" walkout or 60" bench-out); reduce rear gap or rack depth.',
        },
      },
      metric: {
        invalidUrlBanner:
          "Some shared link parameters were invalid or out of range and fell back to the 3.0×6.1×2.4 m single-car garage preset.",
        inclineCheckTitle: "Shallow-Rack Incline Bench",
        barbellPresets: {
          mens_olympic: "220 cm Men's",
          womens_olympic: "201 cm Women's",
          short_olympic: "183 cm Short",
        },
        platePresets: {
          bumper_45lb: "20 kg (450 mm)",
          bumper_35lb: "15 kg (391 mm)",
          bumper_25lb: "10 kg (320 mm)",
        },
        pullupMounts: {
          standard: "Flat (0 cm)",
          lowered: "Lowered (-10 cm)",
          inverted: "Inverted (-15 cm)",
          raised: "Raised (+15 cm)",
        },
        quickFix: {
          useShortBar: "Use 183 cm Short Bar",
          centerRack: "Center Rack",
          switch80Rack: "Switch to 203 cm Rack",
          switch72Rack: "Switch to 183 cm Rack",
          invertPullup: "Invert Pull-Up (-15 cm)",
          switch25lbPlates: "Use 10 kg Plates",
          moveBenchOut: "Bench Outside Rack",
          use30Depth: "Use 76 cm Depth",
          reduceBackWallGap: "Set Rear Gap to 15 cm",
          use24Depth: "Switch to 61 cm Depth",
          benchInsideRack: "Bench Inside Rack",
        },
        recommendations: {
          use_short_barbell_72in: "Under 30 cm loading room. Switch to a 183 cm short Olympic bar.",
          tight_plate_loading_consider_short_bar: "30–46 cm tight plate loading; a 183 cm short bar eases loading.",
          center_rack_in_room: "Re-center the rack horizontally to balance both walls.",
          sleeve_pinch_risk_narrower_rack: "Under 5 cm collar gap risks pinching hands on uprights.",
          watch_hands_near_sleeves: "5–10 cm sleeve clearance is tight; watch hand placement.",
          rack_exceeds_ceiling_choose_shorter_uprights: "Rack height exceeds effective ceiling; pick shorter uprights.",
          assemble_horizontal_and_slide_in: "Tight vertical margin: pre-assemble top frame horizontally.",
          flip_or_lower_pullup_bar_or_shorter_rack:
            "Under 30 cm pull-up headroom; invert bar (-15 cm) or pick shorter rack.",
          invert_pullup_bar_for_extra_headroom: "30–46 cm headroom; invert pull-up bar (-15 cm) for comfortable reps.",
          switch_to_25lb_plates_for_ohp: "450 mm plates hit ceiling; 320 mm (10 kg) plates save 6.5 cm of height.",
          perform_seated_overhead_press: "Ceiling too low for standing OHP; switch to seated press.",
          control_ohp_lockout_near_ceiling: "Under 7.6 cm margin at lockout; control bar path near ceiling.",
          move_incline_bench_outside_or_use_30in_rack:
            "61 cm shallow rack interferes at ≥30° incline; move bench out or pick 76 cm depth.",
          level_floor_platform_or_shim_rack:
            "Noticeable floor slope drop across footprint; level platform or shim base.",
          room_depth_exceeded_reduce_rack_or_gap:
            "Rack footprint + rear stack + wall gap exceeds room depth; choose a shallower rack or reduce rear gap.",
          tight_front_room_depth:
            "Tight front training clearance (under 91 cm walkout or 152 cm bench-out); reduce rear gap or rack depth.",
        },
      },
    },
  },
  de: {
    subtitle:
      "Echtzeit-2D-Draufsicht und Seitenansicht für Scheiben-Abstand, Klimmzug-Kopffreiheit, OHP und Raumtiefe.",
    dismissLabel: "Schließen",
    exportPng: "Bauplan als PNG",
    exportingPng: "Exportiert...",
    exportFailed: "PNG-Export fehlgeschlagen.",
    copyShareLink: "Link kopieren",
    copyRedditMd: "Reddit Markdown",
    copiedFeedback: "Kopiert",
    mobileControlsOpen: "Raum- & Rack-Maße bearbeiten",
    mobileControlsClose: "Steuerung ausblenden",
    roomPresetsHeading: "Raum-Vorlagen",
    roomDimensionsHeading: "Raum & Decke",
    roomWidthLabel: "Raumbreite",
    roomDepthLabel: "Raumtiefe",
    roomHeightLabel: "Deckenhöhe",
    matThicknessLabel: "Gummimatte",
    obstructionLabel: "Deckenbalken / Tor",
    floorSlopeLabel: "Bodengefälle",
    lifterAndBarHeading: "Körpergröße, Stange & Scheiben",
    userHeightLabel: "Körpergröße",
    barbellPresetLabel: "Langhantel-Länge",
    barbellCustomLabel: "Eigene Stangenlänge",
    platePresetLabel: "Scheiben-Ø",
    rackSetupHeading: "Power-Rack-Maße",
    catalogRackLabel: "Echtes Rack laden (90)",
    customRackOption: "Eigene Rack-Maße",
    variantLabel: "Höhe × Tiefe Variante",
    rackHeightLabel: "Rack-Höhe",
    rackDepthLabel: "Stelltiefe (Footprint)",
    rackOuterWidthLabel: "Außenbreite",
    cableRearDepthLabel: "Kabelturm hinten",
    backWallGapLabel: "Wandabstand hinten",
    rackOffsetLabel: "Links/Rechts-Versatz",
    pullupMountLabel: "Klimmzugstange",
    benchSetupHeading: "Schrägbank-Prüfung",
    benchPositionLabel: "Bankposition",
    inclineAngleLabel: "Neigungswinkel",
    checkCompatForRack: "Zubehör-Kompatibilität prüfen",
    validRangePrefix: "Gültiger Bereich:",
    effectiveCeilingLabel: "Nutzhöhe",
    scoreboardHeading: "6-Punkte-Freiraumprüfung",
    blueprintCardTitle: "2D-Garagen-Bauplan (Draufsicht & Profil)",
    fixesHeading: "Lösungen & Optionen",
    allClearNotice: "Alle Freiraumprüfungen bestanden.",
    leftShortLabel: "L",
    rightShortLabel: "R",
    perSideSuffix: "/ Seite",
    peakPrefix: "Spitze",
    occupiedDepthPrefix: "Belegt",
    shortChecks: {
      plate_loading: "Scheiben",
      sleeve_pinch: "Hülsenspalt",
      rack_height: "Rack-Höhe",
      pullup_headroom: "Klimmzug",
      overhead_press: "OHP",
      room_depth: "Raumtiefe",
    },
    checks: {
      plate_loading: "Scheiben-Abstand (min)",
      sleeve_pinch: "Hülsenspalt",
      rack_height: "Rack-Höhe & Montage",
      pullup_headroom: "Klimmzug-Kopffreiheit",
      overhead_press: "Stehendes OHP",
      room_depth: "Raumtiefe & Freiraum vorn",
      floor_slope: "Garagen-Bodengefälle",
    },
    statusLabels: { safe: "Frei", warn: "Knapp", danger: "Kollision" },
    roomPresets: {
      single_car_garage: { short: "1-Auto-Garage", dimsImperial: "10×20×8 ft", dimsMetric: "3,0×6,1×2,4 m" },
      two_car_garage: { short: "Doppelgarage", dimsImperial: "20×20×9 ft", dimsMetric: "6,1×6,1×2,7 m" },
      low_basement: { short: "Niedriger Keller", dimsImperial: "12×16×7.5 ft", dimsMetric: "3,7×4,9×2,3 m" },
      spare_bedroom: { short: "Gästezimmer", dimsImperial: "10×11×8 ft", dimsMetric: "3,0×3,4×2,4 m" },
    },
    benchPositions: { in: "Im Rack", out: "Vor dem Rack" },
    unitVariants: {
      metric: {
        invalidUrlBanner:
          "Einige Link-Parameter waren ungültig und wurden auf die 1-Auto-Garage (3,0×6,1×2,4 m) zurückgesetzt.",
        inclineCheckTitle: "Schrägbank im flachen Rack",
        barbellPresets: {
          mens_olympic: "220 cm Männer",
          womens_olympic: "201 cm Frauen",
          short_olympic: "183 cm Kurz",
        },
        platePresets: {
          bumper_45lb: "20 kg (450 mm)",
          bumper_35lb: "15 kg (391 mm)",
          bumper_25lb: "10 kg (320 mm)",
        },
        pullupMounts: {
          standard: "Flach (0 cm)",
          lowered: "Tiefer (-10 cm)",
          inverted: "Gedreht (-15 cm)",
          raised: "Erhöht (+15 cm)",
        },
        quickFix: {
          useShortBar: "183 cm Kurzstange",
          centerRack: "Rack zentrieren",
          switch80Rack: "203 cm Rack wählen",
          switch72Rack: "183 cm Rack wählen",
          invertPullup: "Klimmzug drehen (-15 cm)",
          switch25lbPlates: "10 kg Scheiben wählen",
          moveBenchOut: "Bank vor das Rack",
          use30Depth: "76 cm Tiefe wählen",
          reduceBackWallGap: "Wandabstand auf 15 cm",
          use24Depth: "61 cm Tiefe wählen",
          benchInsideRack: "Bank ins Rack stellen",
        },
        recommendations: {
          use_short_barbell_72in: "Weniger als 30 cm Platz zum Laden. 183 cm Kurzstange wählen.",
          tight_plate_loading_consider_short_bar: "30–46 cm Ladeplatz knapp; eine 183 cm Kurzstange hilft.",
          center_rack_in_room: "Rack mittig ausrichten für gleichmäßigen Wandabstand.",
          sleeve_pinch_risk_narrower_rack: "Unter 5 cm Hülsenspalt: Quetschgefahr an den Pfosten.",
          watch_hands_near_sleeves: "Knapper Hülsenspalt (5–10 cm); Handposition beim Ablegen beachten.",
          rack_exceeds_ceiling_choose_shorter_uprights: "Rack überschreitet Nutzhöhe; kürzere Pfosten wählen.",
          assemble_horizontal_and_slide_in: "Knapper Deckenspalt: Rahmen liegend vormontieren.",
          flip_or_lower_pullup_bar_or_shorter_rack:
            "Unter 30 cm Kopffreiheit; Stange drehen (-15 cm) oder kürzeres Rack wählen.",
          invert_pullup_bar_for_extra_headroom: "Klimmzugstange umgedreht montieren (+15 cm Kopffreiheit).",
          switch_to_25lb_plates_for_ohp: "450-mm-Scheiben treffen Decke; 10-kg-Scheiben sparen 6,5 cm.",
          perform_seated_overhead_press: "Decke zu niedrig für stehendes OHP; sitzend drücken.",
          control_ohp_lockout_near_ceiling: "Weniger als 7,6 cm Reserve oben; kontrolliert ausstoßen.",
          move_incline_bench_outside_or_use_30in_rack:
            "61 cm Rack kollidiert ab 30° Schrägbank; Bank nach vorn stellen oder 76 cm Tiefe wählen.",
          level_floor_platform_or_shim_rack: "Spürbares Bodengefälle; Plattform nivellieren oder unterlegen.",
          room_depth_exceeded_reduce_rack_or_gap:
            "Rack-Tiefe + Kabelturm + Wandabstand überschreiten die Raumtiefe; flacheres Rack oder weniger Wandabstand wählen.",
          tight_front_room_depth:
            "Knapper Trainingsraum vor dem Rack (< 91 cm bzw. < 152 cm mit Bank davor); Wandabstand oder Rack-Tiefe reduzieren.",
        },
      },
      imperial: {
        invalidUrlBanner:
          "Einige Link-Parameter waren ungültig und wurden auf die 1-Auto-Garage (10×20×8 ft) zurückgesetzt.",
        inclineCheckTitle: "Schrägbank im flachen Rack",
        barbellPresets: {
          mens_olympic: '86.6" Männer',
          womens_olympic: '79.1" Frauen',
          short_olympic: '72" Kurz',
        },
        platePresets: {
          bumper_45lb: '45 lb (17.7")',
          bumper_35lb: '35 lb (15.4")',
          bumper_25lb: '25 lb (12.6")',
        },
        pullupMounts: {
          standard: 'Flach (0")',
          lowered: 'Tiefer (-4")',
          inverted: 'Gedreht (-6")',
          raised: 'Erhöht (+6")',
        },
        quickFix: {
          useShortBar: '72" Kurzstange',
          centerRack: "Rack zentrieren",
          switch80Rack: '80" Rack wählen',
          switch72Rack: '72" Rack wählen',
          invertPullup: 'Klimmzug drehen (-6")',
          switch25lbPlates: "25 lb Scheiben wählen",
          moveBenchOut: "Bank vor das Rack",
          use30Depth: '30" Tiefe wählen',
          reduceBackWallGap: 'Wandabstand auf 6"',
          use24Depth: '24" Tiefe wählen',
          benchInsideRack: "Bank ins Rack stellen",
        },
        recommendations: {
          use_short_barbell_72in: 'Weniger als 12" Platz zum Laden. 72" Kurzstange wählen.',
          tight_plate_loading_consider_short_bar: '12"–18" Ladeplatz knapp; eine 72" Kurzstange hilft.',
          center_rack_in_room: "Rack mittig ausrichten für gleichmäßigen Wandabstand.",
          sleeve_pinch_risk_narrower_rack: 'Unter 2" Hülsenspalt: Quetschgefahr an den Pfosten.',
          watch_hands_near_sleeves: 'Knapper Hülsenspalt (2"–4"); Handposition beachten.',
          rack_exceeds_ceiling_choose_shorter_uprights: "Rack überschreitet Nutzhöhe; kürzere Pfosten wählen.",
          assemble_horizontal_and_slide_in: "Knapper Deckenspalt: Rahmen liegend vormontieren.",
          flip_or_lower_pullup_bar_or_shorter_rack:
            'Unter 12" Kopffreiheit; Stange drehen (-6") oder kürzeres Rack wählen.',
          invert_pullup_bar_for_extra_headroom: 'Klimmzugstange drehen (+6" Kopffreiheit).',
          switch_to_25lb_plates_for_ohp: '45-lb-Scheiben treffen Decke; 25-lb-Scheiben sparen 2.55".',
          perform_seated_overhead_press: "Decke zu niedrig für stehendes OHP; sitzend drücken.",
          control_ohp_lockout_near_ceiling: 'Weniger als 3" Reserve oben; kontrolliert ausstoßen.',
          move_incline_bench_outside_or_use_30in_rack:
            '24" Rack kollidiert ab 30° Schrägbank; Bank nach vorn stellen oder 30" Tiefe wählen.',
          level_floor_platform_or_shim_rack: "Spürbares Bodengefälle; Plattform nivellieren oder unterlegen.",
          room_depth_exceeded_reduce_rack_or_gap:
            "Rack-Tiefe + Kabelturm + Wandabstand überschreiten die Raumtiefe; flacheres Rack oder weniger Wandabstand wählen.",
          tight_front_room_depth:
            'Knapper Trainingsraum vor dem Rack (< 36" bzw. < 60" mit Bank davor); Wandabstand oder Rack-Tiefe reduzieren.',
        },
      },
    },
  },
  fr: {
    subtitle: "Plan 2D vue de dessus et profil en temps réel : chargement des disques, tractions, OHP et profondeur.",
    dismissLabel: "Fermer",
    exportPng: "Exporter le plan PNG",
    exportingPng: "Export...",
    exportFailed: "Échec de l'export PNG.",
    copyShareLink: "Copier le lien",
    copyRedditMd: "Markdown Reddit",
    copiedFeedback: "Copié",
    mobileControlsOpen: "Modifier la pièce et le rack",
    mobileControlsClose: "Masquer les réglages",
    roomPresetsHeading: "Préréglages de pièce",
    roomDimensionsHeading: "Pièce et plafond",
    roomWidthLabel: "Largeur pièce",
    roomDepthLabel: "Profondeur pièce",
    roomHeightLabel: "Hauteur plafond",
    matThicknessLabel: "Dalle caoutchouc",
    obstructionLabel: "Poutre / rail plafond",
    floorSlopeLabel: "Pente du sol",
    lifterAndBarHeading: "Athlète, barre et disques",
    userHeightLabel: "Taille athlète",
    barbellPresetLabel: "Longueur barre",
    barbellCustomLabel: "Barre personnalisée",
    platePresetLabel: "Diamètre disques",
    rackSetupHeading: "Dimensions du Power Rack",
    catalogRackLabel: "Charger un rack réel (90)",
    customRackOption: "Dimensions personnalisées",
    variantLabel: "Variante Hauteur × Profondeur",
    rackHeightLabel: "Hauteur rack",
    rackDepthLabel: "Profondeur au sol",
    rackOuterWidthLabel: "Largeur ext.",
    cableRearDepthLabel: "Colonne câble arrière",
    backWallGapLabel: "Jeu mur arrière",
    rackOffsetLabel: "Décalage latéral",
    pullupMountLabel: "Barre de traction",
    benchSetupHeading: "Banc incliné",
    benchPositionLabel: "Position banc",
    inclineAngleLabel: "Angle inclinaison",
    checkCompatForRack: "Voir accessoires compatibles",
    validRangePrefix: "Plage valide :",
    effectiveCeilingLabel: "Plafond utile",
    scoreboardHeading: "Bilan 6 points",
    blueprintCardTitle: "Plan 2D Garage (Dessus & Profil)",
    fixesHeading: "Solutions & Options",
    allClearNotice: "Toutes les vérifications d'espace sont conformes.",
    leftShortLabel: "G",
    rightShortLabel: "D",
    perSideSuffix: "/ côté",
    peakPrefix: "Sommet",
    occupiedDepthPrefix: "Occupé",
    shortChecks: {
      plate_loading: "Disques",
      sleeve_pinch: "Manchon",
      rack_height: "Hauteur rack",
      pullup_headroom: "Tractions",
      overhead_press: "OHP",
      room_depth: "Profondeur",
    },
    checks: {
      plate_loading: "Chargement disques",
      sleeve_pinch: "Jeu manchon",
      rack_height: "Hauteur rack & montage",
      pullup_headroom: "Dégagement tractions",
      overhead_press: "Développé militaire (OHP)",
      room_depth: "Profondeur & espace avant",
      floor_slope: "Pente de drainage",
    },
    statusLabels: { safe: "Libre", warn: "Serré", danger: "Collision" },
    roomPresets: {
      single_car_garage: { short: "Garage 1 voiture", dimsImperial: "10×20×8 ft", dimsMetric: "3,0×6,1×2,4 m" },
      two_car_garage: { short: "Garage 2 voitures", dimsImperial: "20×20×9 ft", dimsMetric: "6,1×6,1×2,7 m" },
      low_basement: { short: "Sous-sol bas", dimsImperial: "12×16×7.5 ft", dimsMetric: "3,7×4,9×2,3 m" },
      spare_bedroom: { short: "Chambre libre", dimsImperial: "10×11×8 ft", dimsMetric: "3,0×3,4×2,4 m" },
    },
    benchPositions: { in: "Dans le rack", out: "Hors du rack" },
    unitVariants: {
      metric: {
        invalidUrlBanner:
          "Certains paramètres du lien étaient invalides et ont été ramenés au garage simple 3,0×6,1×2,4 m.",
        inclineCheckTitle: "Banc incliné rack court",
        barbellPresets: {
          mens_olympic: "220 cm Homme",
          womens_olympic: "201 cm Femme",
          short_olympic: "183 cm Courte",
        },
        platePresets: {
          bumper_45lb: "20 kg (450 mm)",
          bumper_35lb: "15 kg (391 mm)",
          bumper_25lb: "10 kg (320 mm)",
        },
        pullupMounts: {
          standard: "Standard (0 cm)",
          lowered: "Abaissée (-10 cm)",
          inverted: "Inversée (-15 cm)",
          raised: "Relevée (+15 cm)",
        },
        quickFix: {
          useShortBar: "Barre courte 183 cm",
          centerRack: "Centrer le rack",
          switch80Rack: "Rack 203 cm",
          switch72Rack: "Rack 183 cm",
          invertPullup: "Inverser traction (-15 cm)",
          switch25lbPlates: "Disques 10 kg",
          moveBenchOut: "Sortir le banc",
          use30Depth: "Profondeur 76 cm",
          reduceBackWallGap: "Jeu mur 15 cm",
          use24Depth: "Profondeur 61 cm",
          benchInsideRack: "Banc dans le rack",
        },
        recommendations: {
          use_short_barbell_72in: "Moins de 30 cm pour charger ; passez à une barre courte 183 cm.",
          tight_plate_loading_consider_short_bar: "Espace de chargement serré (30–46 cm) ; une barre de 183 cm aide.",
          center_rack_in_room: "Recentrez le rack pour équilibrer les deux côtés.",
          sleeve_pinch_risk_narrower_rack: "Moins de 5 cm aux manchons : risque de pincement des doigts.",
          watch_hands_near_sleeves: "Jeu serré aux manchons (5–10 cm) ; surveillez vos mains.",
          rack_exceeds_ceiling_choose_shorter_uprights: "Le rack dépasse le plafond utile ; choisissez moins haut.",
          assemble_horizontal_and_slide_in: "Jeu vertical serré : assemblez à l'horizontale.",
          flip_or_lower_pullup_bar_or_shorter_rack: "Moins de 30 cm au-dessus de la barre ; inversez-la (-15 cm).",
          invert_pullup_bar_for_extra_headroom: "Inversez la barre de traction pour gagner 15 cm.",
          switch_to_25lb_plates_for_ohp: "Disques 450 mm touchent ; les 10 kg économisent 6,5 cm.",
          perform_seated_overhead_press: "Plafond trop bas pour OHP debout ; faites-le assis.",
          control_ohp_lockout_near_ceiling: "Marge faible (< 7,6 cm) au verrouillage ; contrôlez le haut.",
          move_incline_bench_outside_or_use_30in_rack:
            "Rack 61 cm trop court en incliné ≥30° ; sortez le banc ou passez à 76 cm.",
          level_floor_platform_or_shim_rack: "Pente sensible ; prévoyez une plateforme de niveau.",
          room_depth_exceeded_reduce_rack_or_gap:
            "Emprise du rack + colonne arrière + jeu mural dépassent la profondeur de la pièce.",
          tight_front_room_depth:
            "Espace avant restreint (< 91 cm ou < 152 cm banc sorti) ; réduisez le jeu arrière ou la profondeur du rack.",
        },
      },
      imperial: {
        invalidUrlBanner:
          "Certains paramètres du lien étaient invalides et ont été ramenés au garage simple 10×20×8 ft.",
        inclineCheckTitle: "Banc incliné rack court",
        barbellPresets: {
          mens_olympic: '86.6" Homme',
          womens_olympic: '79.1" Femme',
          short_olympic: '72" Courte',
        },
        platePresets: {
          bumper_45lb: '45 lb (17.7")',
          bumper_35lb: '35 lb (15.4")',
          bumper_25lb: '25 lb (12.6")',
        },
        pullupMounts: {
          standard: 'Standard (0")',
          lowered: 'Abaissée (-4")',
          inverted: 'Inversée (-6")',
          raised: 'Relevée (+6")',
        },
        quickFix: {
          useShortBar: 'Barre courte 72"',
          centerRack: "Centrer le rack",
          switch80Rack: 'Rack 80"',
          switch72Rack: 'Rack 72"',
          invertPullup: 'Inverser traction (-6")',
          switch25lbPlates: "Disques 25 lb",
          moveBenchOut: "Sortir le banc",
          use30Depth: 'Profondeur 30"',
          reduceBackWallGap: 'Jeu mur 6"',
          use24Depth: 'Profondeur 24"',
          benchInsideRack: "Banc dans le rack",
        },
        recommendations: {
          use_short_barbell_72in: 'Moins de 12" pour charger ; passez à une barre courte 72".',
          tight_plate_loading_consider_short_bar: 'Espace serré (12"–18") ; une barre courte 72" aide.',
          center_rack_in_room: "Recentrez le rack pour équilibrer les deux côtés.",
          sleeve_pinch_risk_narrower_rack: 'Moins de 2" aux manchons : risque de pincement.',
          watch_hands_near_sleeves: 'Jeu serré (2"–4") ; surveillez vos mains.',
          rack_exceeds_ceiling_choose_shorter_uprights: "Le rack dépasse le plafond utile ; choisissez moins haut.",
          assemble_horizontal_and_slide_in: "Jeu vertical serré : assemblez à l'horizontale.",
          flip_or_lower_pullup_bar_or_shorter_rack: 'Moins de 12" au-dessus de la barre ; inversez-la (-6").',
          invert_pullup_bar_for_extra_headroom: 'Inversez la barre de traction pour gagner 6".',
          switch_to_25lb_plates_for_ohp: 'Disques 45 lb touchent ; les 25 lb économisent 2.55".',
          perform_seated_overhead_press: "Plafond trop bas pour OHP debout ; faites-le assis.",
          control_ohp_lockout_near_ceiling: 'Marge faible (< 3") au verrouillage ; contrôlez le haut.',
          move_incline_bench_outside_or_use_30in_rack:
            'Rack 24" trop court en incliné ≥30° ; sortez le banc ou passez à 30".',
          level_floor_platform_or_shim_rack: "Pente sensible ; prévoyez une plateforme de niveau.",
          room_depth_exceeded_reduce_rack_or_gap:
            "Emprise du rack + colonne arrière + jeu mural dépassent la profondeur de la pièce.",
          tight_front_room_depth:
            'Espace avant restreint (< 36" ou < 60" banc sorti) ; réduisez le jeu arrière ou la profondeur.',
        },
      },
    },
  },
  es: {
    subtitle:
      "Planos 2D en planta y alzado en tiempo real para carga de discos, dominadas, press militar y fondo de sala.",
    dismissLabel: "Cerrar",
    exportPng: "Exportar plano PNG",
    exportingPng: "Exportando...",
    exportFailed: "Error al exportar PNG.",
    copyShareLink: "Copiar enlace",
    copyRedditMd: "Markdown Reddit",
    copiedFeedback: "Copiado",
    mobileControlsOpen: "Editar sala y rack",
    mobileControlsClose: "Ocultar controles",
    roomPresetsHeading: "Espacios predefinidos",
    roomDimensionsHeading: "Sala y techo",
    roomWidthLabel: "Ancho sala",
    roomDepthLabel: "Fondo sala",
    roomHeightLabel: "Altura techo",
    matThicknessLabel: "Suelo caucho",
    obstructionLabel: "Viga / riel techo",
    floorSlopeLabel: "Pendiente suelo",
    lifterAndBarHeading: "Usuario, barra y discos",
    userHeightLabel: "Estatura",
    barbellPresetLabel: "Longitud barra",
    barbellCustomLabel: "Barra personalizada",
    platePresetLabel: "Diámetro discos",
    rackSetupHeading: "Dimensiones del Power Rack",
    catalogRackLabel: "Cargar rack real (90)",
    customRackOption: "Medidas personalizadas",
    variantLabel: "Variante Alto × Fondo",
    rackHeightLabel: "Altura rack",
    rackDepthLabel: "Fondo ocupado (base)",
    rackOuterWidthLabel: "Ancho ext.",
    cableRearDepthLabel: "Torre polea trasera",
    backWallGapLabel: "Separación pared trasera",
    rackOffsetLabel: "Desplazamiento lateral",
    pullupMountLabel: "Barra dominadas",
    benchSetupHeading: "Banco inclinado",
    benchPositionLabel: "Posición banco",
    inclineAngleLabel: "Ángulo inclinación",
    checkCompatForRack: "Ver accesorios compatibles",
    validRangePrefix: "Rango válido:",
    effectiveCeilingLabel: "Techo útil",
    scoreboardHeading: "Chequeo de 6 holguras",
    blueprintCardTitle: "Plano 2D de Garaje (Planta y Alzado)",
    fixesHeading: "Soluciones y Opciones",
    allClearNotice: "Todas las comprobaciones de espacio son correctas.",
    leftShortLabel: "Izq",
    rightShortLabel: "Der",
    perSideSuffix: "/ lado",
    peakPrefix: "Pico",
    occupiedDepthPrefix: "Ocupado",
    shortChecks: {
      plate_loading: "Discos",
      sleeve_pinch: "Manga",
      rack_height: "Altura rack",
      pullup_headroom: "Dominadas",
      overhead_press: "OHP",
      room_depth: "Fondo sala",
    },
    checks: {
      plate_loading: "Carga de discos",
      sleeve_pinch: "Holgura manga",
      rack_height: "Altura rack y montaje",
      pullup_headroom: "Altura dominadas",
      overhead_press: "Press militar (OHP)",
      room_depth: "Fondo de sala y espacio frontal",
      floor_slope: "Desnivel por pendiente",
    },
    statusLabels: { safe: "Libre", warn: "Justo", danger: "Colisión" },
    roomPresets: {
      single_car_garage: { short: "Garaje 1 coche", dimsImperial: "10×20×8 ft", dimsMetric: "3,0×6,1×2,4 m" },
      two_car_garage: { short: "Garaje 2 coches", dimsImperial: "20×20×9 ft", dimsMetric: "6,1×6,1×2,7 m" },
      low_basement: { short: "Sótano bajo", dimsImperial: "12×16×7.5 ft", dimsMetric: "3,7×4,9×2,3 m" },
      spare_bedroom: { short: "Habitación", dimsImperial: "10×11×8 ft", dimsMetric: "3,0×3,4×2,4 m" },
    },
    benchPositions: { in: "Dentro del rack", out: "Fuera del rack" },
    unitVariants: {
      metric: {
        invalidUrlBanner: "Algunos parámetros del enlace eran inválidos y se restableció el garaje 3,0×6,1×2,4 m.",
        inclineCheckTitle: "Banco inclinado rack corto",
        barbellPresets: {
          mens_olympic: "220 cm Hombre",
          womens_olympic: "201 cm Mujer",
          short_olympic: "183 cm Corta",
        },
        platePresets: {
          bumper_45lb: "20 kg (450 mm)",
          bumper_35lb: "15 kg (391 mm)",
          bumper_25lb: "10 kg (320 mm)",
        },
        pullupMounts: {
          standard: "Plana (0 cm)",
          lowered: "Bajada (-10 cm)",
          inverted: "Invertida (-15 cm)",
          raised: "Elevada (+15 cm)",
        },
        quickFix: {
          useShortBar: "Barra corta 183 cm",
          centerRack: "Centrar rack",
          switch80Rack: "Rack 203 cm",
          switch72Rack: "Rack 183 cm",
          invertPullup: "Invertir barra (-15 cm)",
          switch25lbPlates: "Discos 10 kg",
          moveBenchOut: "Sacar banco",
          use30Depth: "Fondo 76 cm",
          reduceBackWallGap: "Pared trasera 15 cm",
          use24Depth: "Fondo 61 cm",
          benchInsideRack: "Banco dentro del rack",
        },
        recommendations: {
          use_short_barbell_72in: "Menos de 30 cm para cargar discos; usa barra corta de 183 cm.",
          tight_plate_loading_consider_short_bar: "Espacio justo (30–46 cm) para discos; una barra de 183 cm ayuda.",
          center_rack_in_room: "Centra el rack para equilibrar ambos lados.",
          sleeve_pinch_risk_narrower_rack: "Menos de 5 cm en mangas: riesgo de pellizco de manos.",
          watch_hands_near_sleeves: "Margen ajustado (5–10 cm) en mangas; cuida las manos.",
          rack_exceeds_ceiling_choose_shorter_uprights: "El rack supera el techo útil; elige postes más bajos.",
          assemble_horizontal_and_slide_in: "Poco margen vertical: ensambla en horizontal.",
          flip_or_lower_pullup_bar_or_shorter_rack: "Menos de 30 cm sobre barra; inviértela (-15 cm) o baja altura.",
          invert_pullup_bar_for_extra_headroom: "Invierte la barra de dominadas para ganar 15 cm.",
          switch_to_25lb_plates_for_ohp: "Discos de 450 mm tocan techo; los de 10 kg ahorran 6,5 cm.",
          perform_seated_overhead_press: "Techo bajo para OHP de pie; hazlo sentado.",
          control_ohp_lockout_near_ceiling: "Margen estrecho (< 7,6 cm) arriba; controla el bloqueo.",
          move_incline_bench_outside_or_use_30in_rack: "Rack de 61 cm interfiere a ≥30°; saca el banco o usa 76 cm.",
          level_floor_platform_or_shim_rack: "Pendiente notable; nivela plataforma o calza el rack.",
          room_depth_exceeded_reduce_rack_or_gap:
            "El fondo del rack + polea trasera + separación mural supera el fondo de la sala.",
          tight_front_room_depth:
            "Espacio frontal ajustado (< 91 cm o < 152 cm con banco fuera); reduce la separación trasera o el fondo.",
        },
      },
      imperial: {
        invalidUrlBanner: "Algunos parámetros del enlace eran inválidos y se restableció el garaje 10×20×8 ft.",
        inclineCheckTitle: "Banco inclinado rack corto",
        barbellPresets: {
          mens_olympic: '86.6" Hombre',
          womens_olympic: '79.1" Mujer',
          short_olympic: '72" Corta',
        },
        platePresets: {
          bumper_45lb: '45 lb (17.7")',
          bumper_35lb: '35 lb (15.4")',
          bumper_25lb: '25 lb (12.6")',
        },
        pullupMounts: {
          standard: 'Plana (0")',
          lowered: 'Bajada (-4")',
          inverted: 'Invertida (-6")',
          raised: 'Elevada (+6")',
        },
        quickFix: {
          useShortBar: 'Barra corta 72"',
          centerRack: "Centrar rack",
          switch80Rack: 'Rack 80"',
          switch72Rack: 'Rack 72"',
          invertPullup: 'Invertir barra (-6")',
          switch25lbPlates: "Discos 25 lb",
          moveBenchOut: "Sacar banco",
          use30Depth: 'Fondo 30"',
          reduceBackWallGap: 'Pared trasera 6"',
          use24Depth: 'Fondo 24"',
          benchInsideRack: "Banco dentro del rack",
        },
        recommendations: {
          use_short_barbell_72in: 'Menos de 12" para cargar discos; usa barra corta de 72".',
          tight_plate_loading_consider_short_bar: 'Espacio justo (12"–18") para discos; una barra corta 72" ayuda.',
          center_rack_in_room: "Centra el rack para equilibrar ambos lados.",
          sleeve_pinch_risk_narrower_rack: 'Menos de 2" en mangas: riesgo de pellizco.',
          watch_hands_near_sleeves: 'Margen ajustado (2"–4") en mangas; cuida las manos.',
          rack_exceeds_ceiling_choose_shorter_uprights: "El rack supera el techo útil; elige postes más bajos.",
          assemble_horizontal_and_slide_in: "Poco margen vertical: ensambla en horizontal.",
          flip_or_lower_pullup_bar_or_shorter_rack: 'Menos de 12" sobre barra; inviértela (-6") o baja altura.',
          invert_pullup_bar_for_extra_headroom: 'Invierte la barra de dominadas para ganar 6".',
          switch_to_25lb_plates_for_ohp: 'Discos de 45 lb tocan techo; los de 25 lb ahorran 2.55".',
          perform_seated_overhead_press: "Techo bajo para OHP de pie; hazlo sentado.",
          control_ohp_lockout_near_ceiling: 'Margen estrecho (< 3") arriba; controla el bloqueo.',
          move_incline_bench_outside_or_use_30in_rack: 'Rack de 24" interfiere a ≥30°; saca el banco o usa 30".',
          level_floor_platform_or_shim_rack: "Pendiente notable; nivela plataforma o calza el rack.",
          room_depth_exceeded_reduce_rack_or_gap:
            "El fondo del rack + polea trasera + separación mural supera el fondo de la sala.",
          tight_front_room_depth:
            'Espacio frontal ajustado (< 36" o < 60" con banco fuera); reduce la separación trasera o el fondo.',
        },
      },
    },
  },
  ja: {
    subtitle: "2D 上面図・側面図でプレート装填余白、スリーブ挟み込み、懸垂、OHP、部屋奥行を即時検証。",
    dismissLabel: "閉じる",
    exportPng: "ブループリント PNG 出力",
    exportingPng: "書き出し中...",
    exportFailed: "PNG の出力に失敗しました。",
    copyShareLink: "共有リンクをコピー",
    copyRedditMd: "Reddit Markdown",
    copiedFeedback: "コピー済",
    mobileControlsOpen: "部屋・ラック寸法を編集",
    mobileControlsClose: "操作パネルを閉じる",
    roomPresetsHeading: "部屋プリセット",
    roomDimensionsHeading: "部屋・天井寸法",
    roomWidthLabel: "部屋幅",
    roomDepthLabel: "部屋奥行",
    roomHeightLabel: "天井高",
    matThicknessLabel: "ゴムマット厚",
    obstructionLabel: "天井梁・レール",
    floorSlopeLabel: "床勾配",
    lifterAndBarHeading: "身長・バーベル・プレート",
    userHeightLabel: "身長",
    barbellPresetLabel: "バーベル長",
    barbellCustomLabel: "カスタムバー長",
    platePresetLabel: "プレート直径",
    rackSetupHeading: "パワーラック寸法",
    catalogRackLabel: "実在ラック読込 (90機種)",
    customRackOption: "カスタムラック寸法",
    variantLabel: "高さ × 奥行バリエーション",
    rackHeightLabel: "ラック全高",
    rackDepthLabel: "設置占有奥行",
    rackOuterWidthLabel: "ラック外幅",
    cableRearDepthLabel: "背面ケーブル奥行",
    backWallGapLabel: "背面壁との余白",
    rackOffsetLabel: "左右オフセット",
    pullupMountLabel: "懸垂バー取付",
    benchSetupHeading: "インクラインベンチ検証",
    benchPositionLabel: "ベンチ位置",
    inclineAngleLabel: "背もたれ角度",
    checkCompatForRack: "このラックの互換アタッチメントを見る",
    validRangePrefix: "有効範囲:",
    effectiveCeilingLabel: "有効天井高",
    scoreboardHeading: "6項目クリアランス診断",
    blueprintCardTitle: "2D ガレージ設計図（上面・側面）",
    fixesHeading: "改善オプション・修正提案",
    allClearNotice: "すべてのクリアランス診断をクリアしました。",
    leftShortLabel: "左",
    rightShortLabel: "右",
    perSideSuffix: "/ 片側",
    peakPrefix: "最高到達",
    occupiedDepthPrefix: "占有奥行",
    shortChecks: {
      plate_loading: "装填余白",
      sleeve_pinch: "スリーブ",
      rack_height: "ラック高",
      pullup_headroom: "懸垂",
      overhead_press: "OHP",
      room_depth: "部屋奥行",
    },
    checks: {
      plate_loading: "左右プレート装填余白",
      sleeve_pinch: "スリーブ挟み込み隙間",
      rack_height: "ラック全高・組立余裕",
      pullup_headroom: "懸垂頭上クリアランス",
      overhead_press: "スタンディング OHP",
      room_depth: "部屋奥行・前方スペース",
      floor_slope: "床排水勾配の落差",
    },
    statusLabels: { safe: "安全", warn: "注意", danger: "干渉" },
    roomPresets: {
      single_car_garage: { short: "1台ガレージ", dimsImperial: "10×20×8 ft", dimsMetric: "3.0×6.1×2.4 m" },
      two_car_garage: { short: "2台ガレージ", dimsImperial: "20×20×9 ft", dimsMetric: "6.1×6.1×2.7 m" },
      low_basement: { short: "低天井地下室", dimsImperial: "12×16×7.5 ft", dimsMetric: "3.7×4.9×2.3 m" },
      spare_bedroom: { short: "6畳洋室", dimsImperial: "10×11×8 ft", dimsMetric: "3.0×3.4×2.4 m" },
    },
    benchPositions: { in: "ラック内", out: "ラック外" },
    unitVariants: {
      metric: {
        invalidUrlBanner: "共有リンクに不正な値があったため、標準ガレージ (3.0×6.1×2.4 m) に復元しました。",
        inclineCheckTitle: "浅型ラック斜めベンチ",
        barbellPresets: {
          mens_olympic: "2200 mm 標準",
          womens_olympic: "2010 mm 女子",
          short_olympic: "1829 mm ショート",
        },
        platePresets: {
          bumper_45lb: "20 kg (450 mm)",
          bumper_35lb: "15 kg (391 mm)",
          bumper_25lb: "10 kg (320 mm)",
        },
        pullupMounts: {
          standard: "標準 (0 cm)",
          lowered: "下段 (-10 cm)",
          inverted: "反転 (-15 cm)",
          raised: "上向き (+15 cm)",
        },
        quickFix: {
          useShortBar: "183 cm ショートバーへ",
          centerRack: "ラックを中央配置",
          switch80Rack: "高さ 203 cm ラックへ",
          switch72Rack: "高さ 183 cm ラックへ",
          invertPullup: "懸垂バー反転 (-15 cm)",
          switch25lbPlates: "10 kg プレートへ変更",
          moveBenchOut: "ベンチをラック外へ",
          use30Depth: "奥行 76 cm へ変更",
          reduceBackWallGap: "背面余白を 15 cm に",
          use24Depth: "奥行 61 cm へ変更",
          benchInsideRack: "ベンチをラック内へ",
        },
        recommendations: {
          use_short_barbell_72in: "装填余白が 30 cm 未満です。183 cm ショートバーを推奨。",
          tight_plate_loading_consider_short_bar:
            "装填余白が 30–46 cm とやや狭めです。183 cm ショートバーで快適になります。",
          center_rack_in_room: "ラックを左右中央へ配置してください。",
          sleeve_pinch_risk_narrower_rack: "スリーブ隙間が 5 cm 未満で指を挟む危険があります。",
          watch_hands_near_sleeves: "スリーブ隙間（5–10 cm）が狭いためラックアップ時に注意してください。",
          rack_exceeds_ceiling_choose_shorter_uprights: "有効天井高を超えています。低い支柱を選択してください。",
          assemble_horizontal_and_slide_in: "組立余裕が少ないため水平に仮組してから起こしてください。",
          flip_or_lower_pullup_bar_or_shorter_rack:
            "懸垂頭上余白が 30 cm 未満です。バー反転 (-15 cm) または低いラックを推奨。",
          invert_pullup_bar_for_extra_headroom: "懸垂バーを反転すると頭上余白が 15 cm 増えます。",
          switch_to_25lb_plates_for_ohp: "450 mm バンパーが天井に接触。10 kg (320 mm) プレートで 6.5 cm 節約可能。",
          perform_seated_overhead_press: "スタンディング OHP には天井が低いためシーテッドを推奨。",
          control_ohp_lockout_near_ceiling: "トップ位置の余裕が 7.6 cm 未満です。",
          move_incline_bench_outside_or_use_30in_rack:
            "奥行 61 cm ラックでは 30° 以上のインクラインが干渉します。外へ出すか 76 cm 奥行を選択。",
          level_floor_platform_or_shim_rack: "床勾配による段差が大きいためプラットフォーム等で水平出しを推奨。",
          room_depth_exceeded_reduce_rack_or_gap:
            "背面余白・ケーブルタワー・ラック占有奥行の合計が部屋奥行を超過しています。",
          tight_front_room_depth:
            "ラック前方の作業余白が不足しています（標準 91 cm / ベンチ外置き 152 cm 未満）。背面余白や奥行を調整してください。",
        },
      },
      imperial: {
        invalidUrlBanner: "共有リンクに不正な値があったため、標準ガレージ (10×20×8 ft) に復元しました。",
        inclineCheckTitle: "浅型ラック斜めベンチ",
        barbellPresets: {
          mens_olympic: '86.6" 標準',
          womens_olympic: '79.1" 女子',
          short_olympic: '72" ショート',
        },
        platePresets: {
          bumper_45lb: '45 lb (17.7")',
          bumper_35lb: '35 lb (15.4")',
          bumper_25lb: '25 lb (12.6")',
        },
        pullupMounts: {
          standard: '標準 (0")',
          lowered: '下段 (-4")',
          inverted: '反転 (-6")',
          raised: '上向き (+6")',
        },
        quickFix: {
          useShortBar: '72" ショートバーへ',
          centerRack: "ラックを中央配置",
          switch80Rack: '80" ラックへ',
          switch72Rack: '72" ラックへ',
          invertPullup: '懸垂バー反転 (-6")',
          switch25lbPlates: "25 lb プレートへ変更",
          moveBenchOut: "ベンチをラック外へ",
          use30Depth: '奥行 30" へ変更',
          reduceBackWallGap: '背面余白を 6" に',
          use24Depth: '奥行 24" へ変更',
          benchInsideRack: "ベンチをラック内へ",
        },
        recommendations: {
          use_short_barbell_72in: '装填余白が 12" 未満です。72" ショートバーを推奨。',
          tight_plate_loading_consider_short_bar:
            '装填余白が 12"–18" とやや狭めです。72" ショートバーで快適になります。',
          center_rack_in_room: "ラックを左右中央へ配置してください。",
          sleeve_pinch_risk_narrower_rack: 'スリーブ隙間が 2" 未満で指を挟む危険があります。',
          watch_hands_near_sleeves: 'スリーブ隙間（2"–4"）が狭いため注意してください。',
          rack_exceeds_ceiling_choose_shorter_uprights: "有効天井高を超えています。低い支柱を選択してください。",
          assemble_horizontal_and_slide_in: "組立余裕が少ないため水平に仮組してから起こしてください。",
          flip_or_lower_pullup_bar_or_shorter_rack:
            '懸垂頭上余白が 12" 未満です。バー反転 (-6") または低いラックを推奨。',
          invert_pullup_bar_for_extra_headroom: '懸垂バーを反転すると頭上余白が 6" 増えます。',
          switch_to_25lb_plates_for_ohp: '45 lb バンパーが天井に接触。25 lb プレートで 2.55" 節約可能。',
          perform_seated_overhead_press: "スタンディング OHP には天井が低いためシーテッドを推奨。",
          control_ohp_lockout_near_ceiling: 'トップ位置の余裕が 3" 未満です。',
          move_incline_bench_outside_or_use_30in_rack:
            '奥行 24" ラックでは 30° 以上のインクラインが干渉します。外へ出すか 30" 奥行を選択。',
          level_floor_platform_or_shim_rack: "床勾配による段差が大きいためプラットフォーム等で水平出しを推奨。",
          room_depth_exceeded_reduce_rack_or_gap:
            "背面余白・ケーブルタワー・ラック占有奥行の合計が部屋奥行を超過しています。",
          tight_front_room_depth:
            'ラック前方の作業余白が不足しています（標準 36" / ベンチ外置き 60" 未満）。背面余白や奥行を調整してください。',
        },
      },
    },
  },
  zh: {
    subtitle: "实时联动俯视与侧视 2D 工程蓝图，精确体检装片、套筒夹手、吊顶、引体、站姿 OHP 与房间进深。",
    dismissLabel: "关闭",
    exportPng: "导出高清蓝图 PNG",
    exportingPng: "合成导出中...",
    exportFailed: "PNG 导出失败，请重试。",
    copyShareLink: "复制分享链接",
    copyRedditMd: "复制 Reddit 表格",
    copiedFeedback: "已复制",
    mobileControlsOpen: "展开房间与架型参数",
    mobileControlsClose: "收起控制面板",
    roomPresetsHeading: "4 组车库 / 房间预设",
    roomDimensionsHeading: "房间尺寸与吊顶环境",
    roomWidthLabel: "房间宽度",
    roomDepthLabel: "房间进深",
    roomHeightLabel: "原始层高",
    matThicknessLabel: "地胶垫厚度",
    obstructionLabel: "顶梁 / 车库门轨道",
    floorSlopeLabel: "地面排水坡度",
    lifterAndBarHeading: "身高、杠铃与胶片",
    userHeightLabel: "训练者身高",
    barbellPresetLabel: "杠铃长度预设",
    barbellCustomLabel: "自定义杠铃长度",
    platePresetLabel: "杠铃片外径预设",
    rackSetupHeading: "深蹲架参数（联动 90 款真实型号）",
    catalogRackLabel: "选择库内真实深蹲架",
    customRackOption: "自定义深蹲架尺寸",
    variantLabel: "高度 × 深度规格",
    rackHeightLabel: "深蹲架高度",
    rackDepthLabel: "真实占地深度",
    rackOuterWidthLabel: "深蹲架外宽",
    cableRearDepthLabel: "后置配重塔深度",
    backWallGapLabel: "后墙留空距离",
    rackOffsetLabel: "左右偏心位移",
    pullupMountLabel: "引体杆安装方式",
    benchSetupHeading: "斜板卧推干涉检查",
    benchPositionLabel: "卧推凳位置",
    inclineAngleLabel: "斜板角度",
    checkCompatForRack: "查该架全网兼容配件",
    validRangePrefix: "合法范围：",
    effectiveCeilingLabel: "有效净高",
    scoreboardHeading: "6 项核心空间体检",
    blueprintCardTitle: "2D 车库俯视 / 侧视工程蓝图",
    fixesHeading: "空间优化与一键修复方案",
    allClearNotice: "全部空间体检项均已安全通过。",
    leftShortLabel: "左",
    rightShortLabel: "右",
    perSideSuffix: "/ 侧",
    peakPrefix: "最高点",
    occupiedDepthPrefix: "总占深",
    shortChecks: {
      plate_loading: "装片净空",
      sleeve_pinch: "套筒距",
      rack_height: "架高余量",
      pullup_headroom: "引体净空",
      overhead_press: "站姿 OHP",
      room_depth: "房间进深",
    },
    checks: {
      plate_loading: "两侧装片净空",
      sleeve_pinch: "套筒夹手距",
      rack_height: "架高与装配余量",
      pullup_headroom: "引体头顶净空",
      overhead_press: "站姿 OHP 撞顶检查",
      room_depth: "房间进深与前方余量",
      floor_slope: "车库排水坡度落差",
    },
    statusLabels: { safe: "安全", warn: "临界", danger: "碰撞" },
    roomPresets: {
      single_car_garage: { short: "单车库", dimsImperial: "10×20×8 ft", dimsMetric: "3.0×6.1×2.4 m" },
      two_car_garage: { short: "双车库", dimsImperial: "20×20×9 ft", dimsMetric: "6.1×6.1×2.7 m" },
      low_basement: { short: "低层地下室", dimsImperial: "12×16×7.5 ft", dimsMetric: "3.7×4.9×2.3 m" },
      spare_bedroom: { short: "次卧改造", dimsImperial: "10×11×8 ft", dimsMetric: "3.0×3.4×2.4 m" },
    },
    benchPositions: { in: "架内卧推", out: "架外卧推" },
    unitVariants: {
      metric: {
        invalidUrlBanner: "分享链接中存在损坏或越界参数，已自动回退至默认 3.0×6.1×2.4 m 单车库预设。",
        inclineCheckTitle: "61 cm 浅架斜板卧推检查",
        barbellPresets: {
          mens_olympic: "220 cm 男奥杆",
          womens_olympic: "201 cm 女杆",
          short_olympic: "183 cm 短奥杆",
        },
        platePresets: {
          bumper_45lb: "20 kg (450 mm)",
          bumper_35lb: "15 kg (391 mm)",
          bumper_25lb: "10 kg (320 mm)",
        },
        pullupMounts: {
          standard: "平装 (0 cm)",
          lowered: "下移 (-10 cm)",
          inverted: "翻转 (-15 cm)",
          raised: "上拱 (+15 cm)",
        },
        quickFix: {
          useShortBar: "换 183 cm 短杆",
          centerRack: "深蹲架居中",
          switch80Rack: "切 203 cm 架高",
          switch72Rack: "切 183 cm 架高",
          invertPullup: "翻转引体杆 (-15 cm)",
          switch25lbPlates: "换 10 kg 胶片",
          moveBenchOut: "移至架外卧推",
          use30Depth: "切 76 cm 深架",
          reduceBackWallGap: "后墙留空缩至 15 cm",
          use24Depth: "切 61 cm 浅架",
          benchInsideRack: "改回架内卧推",
        },
        recommendations: {
          use_short_barbell_72in: "单侧装片不足 30 cm，建议改用 183 cm 短奥杆。",
          tight_plate_loading_consider_short_bar: "装片净空处于 30–46 cm 偏紧区间，换 183 cm 短杆会顺手很多。",
          center_rack_in_room: "将深蹲架沿房间宽度居中放置，平衡左右装片空间。",
          sleeve_pinch_risk_narrower_rack: "套筒夹手距不足 5 cm，落杆极易夹手，建议选择外宽更窄的深蹲架。",
          watch_hands_near_sleeves: "套筒夹手距偏窄（5–10 cm），归位落杆时注意手部位置。",
          rack_exceeds_ceiling_choose_shorter_uprights: "架高已超过有效净高，无法竖起，请切换更矮立柱规格。",
          assemble_horizontal_and_slide_in: "顶部装配余量偏小，需水平预装横梁后再整体竖起滑入。",
          flip_or_lower_pullup_bar_or_shorter_rack:
            "引体头顶净空不足 30 cm，请翻转引体杆（降低 15 cm）或切换更矮深蹲架。",
          invert_pullup_bar_for_extra_headroom: "引体头顶净空在 30–46 cm，翻转引体杆可立刻多出 15 cm 头顶空间。",
          switch_to_25lb_plates_for_ohp: "450 mm（20 kg）胶片顶峰撞顶！改用 320 mm（10 kg）胶片可立省 6.5 cm 净高。",
          perform_seated_overhead_press: "站姿推举空间不足，建议改在卧推凳上做坐姿推举。",
          control_ohp_lockout_near_ceiling: "推举锁定距吊顶不足 7.6 cm，顶部发力需控制节奏避免磕碰。",
          move_incline_bench_outside_or_use_30in_rack:
            "61 cm 浅架在 ≥30° 斜板时后立柱易干涉，请移至架外或改选 76 cm 深架。",
          level_floor_platform_or_shim_rack: "车库排水坡度在架体跨度内落差明显，建议铺设找平举重台或垫片。",
          room_depth_exceeded_reduce_rack_or_gap:
            "后墙留空 + 后置配重塔 + 深蹲架占地深度已超出房间进深，无法摆入，请缩减后墙留空或换浅架。",
          tight_front_room_depth:
            "深蹲架前方训练/出杠空间偏紧（架内卧推建议 ≥91 cm，架外卧推建议 ≥152 cm），可缩减后墙留空或架深。",
        },
      },
      imperial: {
        invalidUrlBanner: "分享链接中存在损坏或越界参数，已自动回退至默认 10×20×8 ft 单车库预设。",
        inclineCheckTitle: '24" 浅架斜板卧推检查',
        barbellPresets: {
          mens_olympic: '86.6" 男奥杆',
          womens_olympic: '79.1" 女杆',
          short_olympic: '72" 短奥杆',
        },
        platePresets: {
          bumper_45lb: '45 lb (17.7")',
          bumper_35lb: '35 lb (15.4")',
          bumper_25lb: '25 lb (12.6")',
        },
        pullupMounts: {
          standard: '平装 (0")',
          lowered: '下移 (-4")',
          inverted: '翻转 (-6")',
          raised: '上拱 (+6")',
        },
        quickFix: {
          useShortBar: '换 72" 短杆',
          centerRack: "深蹲架居中",
          switch80Rack: '切 80" 架',
          switch72Rack: '切 72" 架',
          invertPullup: '翻转引体杆 (-6")',
          switch25lbPlates: "换 25 lb 胶片",
          moveBenchOut: "移至架外卧推",
          use30Depth: '切 30" 深架',
          reduceBackWallGap: '后墙留空缩至 6"',
          use24Depth: '切 24" 浅架',
          benchInsideRack: "改回架内卧推",
        },
        recommendations: {
          use_short_barbell_72in: '单侧装片不足 12"，建议改用 72" 短奥杆。',
          tight_plate_loading_consider_short_bar: '装片净空处于 12"–18" 偏紧区间，换 72" 短杆会顺手很多。',
          center_rack_in_room: "将深蹲架沿房间宽度居中放置，平衡左右装片空间。",
          sleeve_pinch_risk_narrower_rack: '套筒夹手距不足 2"，落杆极易夹手，建议选择外宽更窄的深蹲架。',
          watch_hands_near_sleeves: '套筒夹手距偏窄（2"–4"），归位落杆时注意手部位置。',
          rack_exceeds_ceiling_choose_shorter_uprights: "架高已超过有效净高，无法竖起，请切换更矮立柱规格。",
          assemble_horizontal_and_slide_in: "顶部装配余量偏小，需水平预装横梁后再整体竖起滑入。",
          flip_or_lower_pullup_bar_or_shorter_rack: '引体头顶净空不足 12"，请翻转引体杆 (-6") 或切换更矮深蹲架。',
          invert_pullup_bar_for_extra_headroom: '引体头顶净空在 12"–18"，翻转引体杆可立刻多出 6" 头顶空间。',
          switch_to_25lb_plates_for_ohp: '45 lb 胶片顶峰撞顶！改用 25 lb 胶片可立省 2.55" 净高。',
          perform_seated_overhead_press: "站姿推举空间不足，建议改在卧推凳上做坐姿推举。",
          control_ohp_lockout_near_ceiling: '推举锁定距吊顶不足 3"，顶部发力需控制节奏避免磕碰。',
          move_incline_bench_outside_or_use_30in_rack:
            '24" 浅架在 ≥30° 斜板时后立柱易干涉，请移至架外或改选 30" 深架。',
          level_floor_platform_or_shim_rack: "车库排水坡度在架体跨度内落差明显，建议铺设找平举重台或垫片。",
          room_depth_exceeded_reduce_rack_or_gap:
            "后墙留空 + 后置配重塔 + 深蹲架占地深度已超出房间进深，无法摆入，请缩减后墙留空或换浅架。",
          tight_front_room_depth:
            '深蹲架前方训练/出杠空间偏紧（架内建议 ≥36"，架外卧推建议 ≥60"），可缩减后墙留空或架深。',
        },
      },
    },
  },
};

export function getSpaceSimulatorCopy(locale: Locale, unitSystem?: UnitSystem): SpaceSimulatorCopy {
  const resolvedUnit = unitSystem ?? getDefaultUnitSystem(locale);
  const base = BASE_COPY_BY_LOCALE[locale];
  const variant = base.unitVariants[resolvedUnit];

  return {
    subtitle: base.subtitle,
    invalidUrlBanner: variant.invalidUrlBanner,
    dismissLabel: base.dismissLabel,
    exportPng: base.exportPng,
    exportingPng: base.exportingPng,
    exportFailed: base.exportFailed,
    copyShareLink: base.copyShareLink,
    copyRedditMd: base.copyRedditMd,
    copiedFeedback: base.copiedFeedback,
    mobileControlsOpen: base.mobileControlsOpen,
    mobileControlsClose: base.mobileControlsClose,
    roomPresetsHeading: base.roomPresetsHeading,
    roomDimensionsHeading: base.roomDimensionsHeading,
    roomWidthLabel: base.roomWidthLabel,
    roomDepthLabel: base.roomDepthLabel,
    roomHeightLabel: base.roomHeightLabel,
    matThicknessLabel: base.matThicknessLabel,
    obstructionLabel: base.obstructionLabel,
    floorSlopeLabel: base.floorSlopeLabel,
    lifterAndBarHeading: base.lifterAndBarHeading,
    userHeightLabel: base.userHeightLabel,
    barbellPresetLabel: base.barbellPresetLabel,
    barbellCustomLabel: base.barbellCustomLabel,
    platePresetLabel: base.platePresetLabel,
    rackSetupHeading: base.rackSetupHeading,
    catalogRackLabel: base.catalogRackLabel,
    customRackOption: base.customRackOption,
    variantLabel: base.variantLabel,
    rackHeightLabel: base.rackHeightLabel,
    rackDepthLabel: base.rackDepthLabel,
    rackOuterWidthLabel: base.rackOuterWidthLabel,
    cableRearDepthLabel: base.cableRearDepthLabel,
    backWallGapLabel: base.backWallGapLabel,
    rackOffsetLabel: base.rackOffsetLabel,
    pullupMountLabel: base.pullupMountLabel,
    benchSetupHeading: base.benchSetupHeading,
    benchPositionLabel: base.benchPositionLabel,
    inclineAngleLabel: base.inclineAngleLabel,
    checkCompatForRack: base.checkCompatForRack,
    validRangePrefix: base.validRangePrefix,
    effectiveCeilingLabel: base.effectiveCeilingLabel,
    scoreboardHeading: base.scoreboardHeading,
    blueprintCardTitle: base.blueprintCardTitle,
    fixesHeading: base.fixesHeading,
    allClearNotice: base.allClearNotice,
    leftShortLabel: base.leftShortLabel,
    rightShortLabel: base.rightShortLabel,
    perSideSuffix: base.perSideSuffix,
    peakPrefix: base.peakPrefix,
    occupiedDepthPrefix: base.occupiedDepthPrefix,
    shortChecks: base.shortChecks,
    checks: {
      ...base.checks,
      incline_bench: variant.inclineCheckTitle,
    },
    statusLabels: base.statusLabels,
    roomPresets: base.roomPresets,
    barbellPresets: variant.barbellPresets,
    platePresets: variant.platePresets,
    pullupMounts: variant.pullupMounts,
    benchPositions: base.benchPositions,
    quickFix: variant.quickFix,
    recommendations: variant.recommendations,
  };
}
