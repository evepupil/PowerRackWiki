import { inchesToMm, roundTo } from "@powerrack/catalog/units";

export const ROOM_PRESET_IDS = ["single_car_garage", "two_car_garage", "low_basement", "spare_bedroom"] as const;
export type RoomPresetId = (typeof ROOM_PRESET_IDS)[number];

export interface RoomPreset {
  readonly id: RoomPresetId;
  readonly label: string;
  readonly widthFt: number;
  readonly depthFt: number;
  readonly heightFt: number;
  readonly widthIn: number;
  readonly depthIn: number;
  readonly heightIn: number;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
  readonly defaultMatThicknessIn: number;
  readonly defaultFloorSlopeInPerFt: number;
}

export const ROOM_PRESETS: Record<RoomPresetId, RoomPreset> = {
  single_car_garage: {
    id: "single_car_garage",
    label: "1-Car Garage (10×20×8 ft)",
    widthFt: 10,
    depthFt: 20,
    heightFt: 8,
    widthIn: 120,
    depthIn: 240,
    heightIn: 96,
    widthMm: inchesToMm(120, 1),
    depthMm: inchesToMm(240, 1),
    heightMm: inchesToMm(96, 1),
    defaultMatThicknessIn: 0.75,
    defaultFloorSlopeInPerFt: 0.125,
  },
  two_car_garage: {
    id: "two_car_garage",
    label: "2-Car Garage (20×20×9 ft)",
    widthFt: 20,
    depthFt: 20,
    heightFt: 9,
    widthIn: 240,
    depthIn: 240,
    heightIn: 108,
    widthMm: inchesToMm(240, 1),
    depthMm: inchesToMm(240, 1),
    heightMm: inchesToMm(108, 1),
    defaultMatThicknessIn: 0.75,
    defaultFloorSlopeInPerFt: 0.125,
  },
  low_basement: {
    id: "low_basement",
    label: "Low Basement (12×16×7.5 ft)",
    widthFt: 12,
    depthFt: 16,
    heightFt: 7.5,
    widthIn: 144,
    depthIn: 192,
    heightIn: 90,
    widthMm: inchesToMm(144, 1),
    depthMm: inchesToMm(192, 1),
    heightMm: inchesToMm(90, 1),
    defaultMatThicknessIn: 0.75,
    defaultFloorSlopeInPerFt: 0,
  },
  spare_bedroom: {
    id: "spare_bedroom",
    label: "Spare Bedroom (10×11×8 ft)",
    widthFt: 10,
    depthFt: 11,
    heightFt: 8,
    widthIn: 120,
    depthIn: 132,
    heightIn: 96,
    widthMm: inchesToMm(120, 1),
    depthMm: inchesToMm(132, 1),
    heightMm: inchesToMm(96, 1),
    defaultMatThicknessIn: 0.75,
    defaultFloorSlopeInPerFt: 0,
  },
};

export const BARBELL_PRESET_IDS = ["mens_olympic", "womens_olympic", "short_olympic"] as const;
export type BarbellPresetId = (typeof BARBELL_PRESET_IDS)[number];

export interface BarbellPreset {
  readonly id: BarbellPresetId;
  readonly label: string;
  readonly lengthIn: number;
  readonly lengthMm: number;
  readonly innerCollarSpacingIn: number;
  readonly innerCollarSpacingMm: number;
  readonly loadableSleeveIn: number;
  readonly loadableSleeveMm: number;
  readonly shaftDiameterMm: number;
}

export const BARBELL_PRESETS: Record<BarbellPresetId, BarbellPreset> = {
  mens_olympic: {
    id: "mens_olympic",
    label: "Standard Men's Olympic Bar (86.6\" / 2200 mm)",
    lengthIn: 86.6,
    lengthMm: 2200,
    innerCollarSpacingIn: 51.57,
    innerCollarSpacingMm: 1310,
    loadableSleeveIn: 16.34,
    loadableSleeveMm: 415,
    shaftDiameterMm: 28.5,
  },
  womens_olympic: {
    id: "womens_olympic",
    label: "Women's Olympic Bar (79.1\" / 2010 mm)",
    lengthIn: 79.1,
    lengthMm: 2010,
    innerCollarSpacingIn: 51.57,
    innerCollarSpacingMm: 1310,
    loadableSleeveIn: 12.6,
    loadableSleeveMm: 320,
    shaftDiameterMm: 25,
  },
  short_olympic: {
    id: "short_olympic",
    label: 'Short Olympic Bar (72.0" / 1829 mm)',
    lengthIn: 72.0,
    lengthMm: 1829,
    innerCollarSpacingIn: 51.57,
    innerCollarSpacingMm: 1310,
    loadableSleeveIn: 9.5,
    loadableSleeveMm: 241,
    shaftDiameterMm: 28.5,
  },
};

export const PLATE_PRESET_IDS = ["bumper_45lb", "bumper_35lb", "bumper_25lb"] as const;
export type PlatePresetId = (typeof PLATE_PRESET_IDS)[number];

export interface PlatePreset {
  readonly id: PlatePresetId;
  readonly label: string;
  readonly diameterIn: number;
  readonly diameterMm: number;
  readonly radiusIn: number;
  readonly radiusMm: number;
}

export const PLATE_PRESETS: Record<PlatePresetId, PlatePreset> = {
  bumper_45lb: {
    id: "bumper_45lb",
    label: '45 lb / 20 kg Standard Bumper (17.7" / 450 mm)',
    diameterIn: 17.7,
    diameterMm: 450,
    radiusIn: 8.85,
    radiusMm: 225,
  },
  bumper_35lb: {
    id: "bumper_35lb",
    label: '35 lb / 15 kg Mid-Size Plate (15.4" / 391 mm)',
    diameterIn: 15.4,
    diameterMm: roundTo(inchesToMm(15.4, 2), 1),
    radiusIn: 7.7,
    radiusMm: roundTo(inchesToMm(7.7, 2), 1),
  },
  bumper_25lb: {
    id: "bumper_25lb",
    label: '25 lb / 10 kg Compact Plate (12.6" / 320 mm)',
    diameterIn: 12.6,
    diameterMm: roundTo(inchesToMm(12.6, 2), 1),
    radiusIn: 6.3,
    radiusMm: roundTo(inchesToMm(6.3, 2), 1),
  },
};

export const PULLUP_MOUNT_MODES = ["standard", "lowered", "inverted", "raised"] as const;
export type PullupMountMode = (typeof PULLUP_MOUNT_MODES)[number];

export interface PullupMountPreset {
  readonly mode: PullupMountMode;
  readonly label: string;
  /**
   * Offset applied to rack top height to find pull-up bar height:
   * - standard (flat mount): 0" (bar sits at rack height)
   * - lowered (2 holes down): -4" (bar sits 4" below rack top, +4" headroom)
   * - inverted (multi-grip flipped downward): -6" (bar sits 6" below rack top, +6" headroom)
   * - raised (multi-grip arched upward): +6" (bar sits 6" above rack top, -6" headroom)
   */
  readonly barHeightDeltaIn: number;
  readonly barHeightDeltaMm: number;
  /**
   * Headroom offset in `H_head_clear = H_ceil_eff - (H_rack - headroomGainIn)`.
   */
  readonly headroomGainIn: number;
}

export const PULLUP_MOUNT_PRESETS: Record<PullupMountMode, PullupMountPreset> = {
  standard: {
    mode: "standard",
    label: 'Flat / Standard Top Mount (0")',
    barHeightDeltaIn: 0,
    barHeightDeltaMm: 0,
    headroomGainIn: 0,
  },
  lowered: {
    mode: "lowered",
    label: 'Lowered 2 Holes (-4" bar height, +4" headroom)',
    barHeightDeltaIn: -4,
    barHeightDeltaMm: inchesToMm(-4, 1),
    headroomGainIn: 4,
  },
  inverted: {
    mode: "inverted",
    label: 'Inverted / Flipped Downward (-6" bar height, +6" headroom)',
    barHeightDeltaIn: -6,
    barHeightDeltaMm: inchesToMm(-6, 1),
    headroomGainIn: 6,
  },
  raised: {
    mode: "raised",
    label: 'Raised / Upward Arch (+6" bar height, -6" headroom)',
    barHeightDeltaIn: 6,
    barHeightDeltaMm: inchesToMm(6, 1),
    headroomGainIn: -6,
  },
};

export const BENCH_POSITIONS = ["in", "out"] as const;
export type BenchPosition = (typeof BENCH_POSITIONS)[number];

export function listRoomPresets(): readonly RoomPreset[] {
  return ROOM_PRESET_IDS.map((id) => ROOM_PRESETS[id]);
}

export function listBarbellPresets(): readonly BarbellPreset[] {
  return BARBELL_PRESET_IDS.map((id) => BARBELL_PRESETS[id]);
}

export function listPlatePresets(): readonly PlatePreset[] {
  return PLATE_PRESET_IDS.map((id) => PLATE_PRESETS[id]);
}
