import type { AttachmentCategory, MountType, Region, UnitSystem } from "@powerrack/catalog";
import { REGIONS } from "@powerrack/catalog/locales";
import { roundTo } from "@powerrack/catalog/units";

const ATTACHMENT_CATEGORIES: readonly AttachmentCategory[] = [
  "j_cup",
  "spotter_arms",
  "safety_straps",
  "dip_attachment",
  "landmine",
  "weight_horn",
  "jammer_arms",
  "leg_roller",
];

const MOUNT_TYPES: readonly MountType[] = [
  "pin_only",
  "wrap_3_side",
  "wrap_4_side",
  "bolt_on",
  "keyhole",
  "span_crossmember",
  "proprietary",
];
import { createSpaceSimulationInput, type SpaceSimulationInput } from "../space/clearances";
import {
  BENCH_POSITIONS,
  PULLUP_MOUNT_MODES,
  ROOM_PRESET_IDS,
  type BenchPosition,
  type PullupMountMode,
  type RoomPresetId,
} from "../space/presets";

export type CompatibilityToolMode = "discover" | "diff";

export interface CompatibilityShareState {
  readonly mode: CompatibilityToolMode;
  readonly rackSeriesId?: string;
  readonly rackModelSlug?: string;
  readonly compareSeriesId?: string;
  readonly compareModelSlug?: string;
  readonly attachmentSlug?: string;
  readonly categories?: readonly AttachmentCategory[];
  readonly mountTypes?: readonly MountType[];
  readonly region?: Region;
  readonly acceptShim: boolean;
  readonly acceptAdapter: boolean;
  readonly compatibleOnly: boolean;
  readonly unitSystem: UnitSystem;
  readonly customTubeFrontMm?: number;
  readonly customTubeSideMm?: number;
  readonly customHoleDiameterMm?: number;
  readonly customHoleSpacingMm?: number;
}

export interface SpaceShareState {
  readonly presetId?: RoomPresetId;
  readonly rackSlug?: string;
  readonly unitSystem: UnitSystem;
  readonly simulation: SpaceSimulationInput;
}

export interface DecodedQueryResult<T> {
  readonly state: T;
  readonly recoveredFromInvalidParams: boolean;
  readonly warnings: readonly string[];
}

const MAX_QUERY_LENGTH = 2048;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const PULLUP_TO_SHORT: Record<PullupMountMode, string> = {
  standard: "std",
  lowered: "low",
  inverted: "inv",
  raised: "up",
};

const SHORT_TO_PULLUP: Record<string, PullupMountMode> = {
  std: "standard",
  standard: "standard",
  low: "lowered",
  lowered: "lowered",
  inv: "inverted",
  inverted: "inverted",
  up: "raised",
  raised: "raised",
};

function safeParseSearchParams(input: string | URLSearchParams, warnings: string[]): URLSearchParams {
  if (input instanceof URLSearchParams) {
    return input;
  }
  let raw = input.trim();
  if (raw.length > MAX_QUERY_LENGTH) {
    warnings.push("Query string exceeded maximum length and was truncated.");
    raw = raw.slice(0, MAX_QUERY_LENGTH);
  }
  const questionMarkIdx = raw.indexOf("?");
  if (questionMarkIdx >= 0) {
    raw = raw.slice(questionMarkIdx + 1);
  }
  const hashIdx = raw.indexOf("#");
  if (hashIdx >= 0) {
    raw = raw.slice(0, hashIdx);
  }
  if (raw === "") {
    return new URLSearchParams();
  }

  const params = new URLSearchParams();
  for (const part of raw.split("&")) {
    if (part === "") {
      continue;
    }
    const eqIdx = part.indexOf("=");
    const rawKey = eqIdx >= 0 ? part.slice(0, eqIdx) : part;
    const rawVal = eqIdx >= 0 ? part.slice(eqIdx + 1) : "";
    try {
      const key = decodeURIComponent(rawKey.replaceAll("+", " "));
      const val = decodeURIComponent(rawVal.replaceAll("+", " "));
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        warnings.push(`Ignored unsafe parameter key "${key}".`);
        continue;
      }
      params.append(key, val);
    } catch {
      warnings.push(`Ignored malformed percent-encoding in parameter "${rawKey.slice(0, 24)}".`);
    }
  }
  return params;
}

function parseSlugParam(params: URLSearchParams, key: string, warnings: string[]): string | undefined {
  const value = params.get(key);
  if (value === null || value.trim() === "") {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized.length > 120 || !SLUG_PATTERN.test(normalized)) {
    warnings.push(`Invalid slug for "${key}" ignored.`);
    return undefined;
  }
  return normalized;
}

function parseBoolParam(params: URLSearchParams, key: string, defaultValue: boolean, warnings: string[]): boolean {
  const value = params.get(key);
  if (value === null) {
    return defaultValue;
  }
  const lower = value.trim().toLowerCase();
  if (lower === "1" || lower === "true") {
    return true;
  }
  if (lower === "0" || lower === "false") {
    return false;
  }
  warnings.push(`Invalid boolean for "${key}"; reverted to default.`);
  return defaultValue;
}

function parseNumberParam(
  params: URLSearchParams,
  key: string,
  min: number,
  max: number,
  defaultValue: number,
  warnings: string[],
): number {
  const value = params.get(key);
  if (value === null || value.trim() === "") {
    return defaultValue;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    warnings.push(`Non-numeric value for "${key}"; reverted to default.`);
    return defaultValue;
  }
  if (parsed < min || parsed > max) {
    warnings.push(`Out-of-range value for "${key}" (${String(parsed)}); clamped to [${String(min)}, ${String(max)}].`);
    return Math.min(max, Math.max(min, parsed));
  }
  return roundTo(parsed, 3);
}

function parseOptionalNumberParam(
  params: URLSearchParams,
  key: string,
  min: number,
  max: number,
  warnings: string[],
): number | undefined {
  const value = params.get(key);
  if (value === null || value.trim() === "") {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    warnings.push(`Invalid value for "${key}" ignored.`);
    return undefined;
  }
  return roundTo(parsed, 3);
}

function parseUnitSystemParam(params: URLSearchParams, warnings: string[]): UnitSystem {
  const raw = params.get("u");
  if (raw === null || raw.trim() === "") {
    return "imperial";
  }
  const lower = raw.trim().toLowerCase();
  if (lower === "imp" || lower === "imperial") {
    return "imperial";
  }
  if (lower === "met" || lower === "metric") {
    return "metric";
  }
  warnings.push(`Invalid unit system "${raw}"; defaulted to imperial.`);
  return "imperial";
}

function parseEnumList<T extends string>(
  params: URLSearchParams,
  key: string,
  allowed: readonly T[],
  warnings: string[],
): T[] | undefined {
  const raw = params.get(key);
  if (raw === null || raw.trim() === "") {
    return undefined;
  }
  const allowedSet = new Set<string>(allowed);
  const valid: T[] = [];
  for (const token of raw.split(",")) {
    const trimmed = token.trim();
    if (trimmed === "") {
      continue;
    }
    if (allowedSet.has(trimmed)) {
      if (!valid.includes(trimmed as T)) {
        valid.push(trimmed as T);
      }
    } else {
      warnings.push(`Unknown "${key}" item "${trimmed.slice(0, 24)}" ignored.`);
    }
  }
  return valid.length > 0 ? valid : undefined;
}

/**
 * 将兼容模式状态编码为紧凑 URL Query String（不含前导 ?）。
 */
export function encodeCompatibilityQuery(state: CompatibilityShareState): string {
  const params = new URLSearchParams();
  if (state.mode !== "discover") {
    params.set("m", state.mode);
  }
  if (state.rackSeriesId !== undefined) {
    params.set("r", state.rackSeriesId);
  }
  if (state.rackModelSlug !== undefined) {
    params.set("rm", state.rackModelSlug);
  }
  if (state.compareSeriesId !== undefined) {
    params.set("r2", state.compareSeriesId);
  }
  if (state.compareModelSlug !== undefined) {
    params.set("rm2", state.compareModelSlug);
  }
  if (state.attachmentSlug !== undefined) {
    params.set("a", state.attachmentSlug);
  }
  if (state.categories !== undefined && state.categories.length > 0) {
    params.set("c", state.categories.join(","));
  }
  if (state.mountTypes !== undefined && state.mountTypes.length > 0) {
    params.set("mt", state.mountTypes.join(","));
  }
  if (state.region !== undefined) {
    params.set("reg", state.region);
  }
  if (!state.acceptShim) {
    params.set("sh", "0");
  }
  if (!state.acceptAdapter) {
    params.set("ad", "0");
  }
  if (state.compatibleOnly) {
    params.set("co", "1");
  }
  if (state.unitSystem === "metric") {
    params.set("u", "met");
  }
  if (state.customTubeFrontMm !== undefined && state.customTubeSideMm !== undefined) {
    params.set("ct", `${String(roundTo(state.customTubeFrontMm, 2))}x${String(roundTo(state.customTubeSideMm, 2))}`);
  }
  if (state.customHoleDiameterMm !== undefined) {
    params.set("ch", String(roundTo(state.customHoleDiameterMm, 3)));
  }
  if (state.customHoleSpacingMm !== undefined) {
    params.set("cs", String(roundTo(state.customHoleSpacingMm, 2)));
  }
  return params.toString();
}

/**
 * 解码兼容模式 URL Query String；遇损坏/越界/恶意参数永不抛异常，优雅降级并上报警告。
 */
export function decodeCompatibilityQuery(input: string | URLSearchParams): DecodedQueryResult<CompatibilityShareState> {
  const warnings: string[] = [];
  const params = safeParseSearchParams(input, warnings);

  let mode: CompatibilityToolMode = "discover";
  const rawMode = params.get("m");
  if (rawMode !== null && rawMode.trim() !== "") {
    if (rawMode === "discover" || rawMode === "diff") {
      mode = rawMode;
    } else {
      warnings.push(`Unknown mode "${rawMode.slice(0, 24)}"; defaulted to discover.`);
    }
  }

  const rackSeriesId = parseSlugParam(params, "r", warnings);
  const rackModelSlug = parseSlugParam(params, "rm", warnings);
  const compareSeriesId = parseSlugParam(params, "r2", warnings);
  const compareModelSlug = parseSlugParam(params, "rm2", warnings);
  const attachmentSlug = parseSlugParam(params, "a", warnings);
  const categories = parseEnumList(params, "c", ATTACHMENT_CATEGORIES, warnings);
  const mountTypes = parseEnumList(params, "mt", MOUNT_TYPES, warnings);

  let region: Region | undefined;
  const rawRegion = params.get("reg");
  if (rawRegion !== null && rawRegion.trim() !== "") {
    const upper = rawRegion.trim().toUpperCase();
    if ((REGIONS as readonly string[]).includes(upper)) {
      region = upper as Region;
    } else {
      warnings.push(`Unknown region "${rawRegion.slice(0, 16)}" ignored.`);
    }
  }

  const acceptShim = parseBoolParam(params, "sh", true, warnings);
  const acceptAdapter = parseBoolParam(params, "ad", true, warnings);
  const compatibleOnly = parseBoolParam(params, "co", false, warnings);
  const unitSystem = parseUnitSystemParam(params, warnings);

  let customTubeFrontMm: number | undefined;
  let customTubeSideMm: number | undefined;
  const rawCustomTube = params.get("ct");
  if (rawCustomTube !== null && rawCustomTube.trim() !== "") {
    const parts = rawCustomTube.trim().toLowerCase().split("x");
    const front = parts[0] !== undefined ? Number(parts[0]) : Number.NaN;
    const side = parts[1] !== undefined ? Number(parts[1]) : Number.NaN;
    if (
      parts.length === 2 &&
      Number.isFinite(front) &&
      Number.isFinite(side) &&
      front >= 30 &&
      front <= 120 &&
      side >= 30 &&
      side <= 120
    ) {
      customTubeFrontMm = roundTo(front, 2);
      customTubeSideMm = roundTo(side, 2);
    } else {
      warnings.push(`Invalid custom tube specification "${rawCustomTube.slice(0, 24)}" ignored.`);
    }
  }

  const customHoleDiameterMm = parseOptionalNumberParam(params, "ch", 10, 35, warnings);
  const customHoleSpacingMm = parseOptionalNumberParam(params, "cs", 20, 120, warnings);

  const state: CompatibilityShareState = {
    mode,
    ...(rackSeriesId !== undefined ? { rackSeriesId } : {}),
    ...(rackModelSlug !== undefined ? { rackModelSlug } : {}),
    ...(compareSeriesId !== undefined ? { compareSeriesId } : {}),
    ...(compareModelSlug !== undefined ? { compareModelSlug } : {}),
    ...(attachmentSlug !== undefined ? { attachmentSlug } : {}),
    ...(categories !== undefined ? { categories } : {}),
    ...(mountTypes !== undefined ? { mountTypes } : {}),
    ...(region !== undefined ? { region } : {}),
    acceptShim,
    acceptAdapter,
    compatibleOnly,
    unitSystem,
    ...(customTubeFrontMm !== undefined ? { customTubeFrontMm } : {}),
    ...(customTubeSideMm !== undefined ? { customTubeSideMm } : {}),
    ...(customHoleDiameterMm !== undefined ? { customHoleDiameterMm } : {}),
    ...(customHoleSpacingMm !== undefined ? { customHoleSpacingMm } : {}),
  };

  return {
    state,
    recoveredFromInvalidParams: warnings.length > 0,
    warnings,
  };
}

/**
 * 将 2D 车库空间模拟参数编码为紧凑 URL Query String（不含前导 ?）。
 */
export function encodeSpaceQuery(state: SpaceShareState): string {
  const params = new URLSearchParams();
  const sim = state.simulation;

  if (state.presetId !== undefined) {
    params.set("p", state.presetId);
  }
  if (state.rackSlug !== undefined) {
    params.set("rk", state.rackSlug);
  }
  if (state.unitSystem === "metric") {
    params.set("u", "met");
  }

  params.set("rw", String(roundTo(sim.roomWidthIn, 2)));
  params.set("rd", String(roundTo(sim.roomDepthIn, 2)));
  params.set("rh", String(roundTo(sim.roomHeightIn, 2)));
  params.set("mt", String(roundTo(sim.matThicknessIn, 2)));
  if (sim.ceilingObstructionIn > 0) {
    params.set("obs", String(roundTo(sim.ceilingObstructionIn, 2)));
  }
  if (sim.floorSlopeInPerFt > 0) {
    params.set("sl", String(roundTo(sim.floorSlopeInPerFt, 3)));
  }
  params.set("uh", String(roundTo(sim.userHeightIn, 2)));
  if (Math.abs(sim.armReachRatio - 1.2) > 0.001) {
    params.set("ar", String(roundTo(sim.armReachRatio, 3)));
  }
  params.set("bl", String(roundTo(sim.barbellLengthIn, 2)));
  if (Math.abs(sim.barbellInnerCollarIn - 51.57) > 0.01) {
    params.set("bs", String(roundTo(sim.barbellInnerCollarIn, 2)));
  }
  params.set("pd", String(roundTo(sim.plateDiameterIn, 2)));
  params.set("rkh", String(roundTo(sim.rackHeightIn, 2)));
  params.set("rkd", String(roundTo(sim.rackDepthIn, 2)));
  params.set("rkw", String(roundTo(sim.rackOuterWidthIn, 2)));
  if (sim.cableRearDepthIn > 0) {
    params.set("cr", String(roundTo(sim.cableRearDepthIn, 2)));
  }
  if (Math.abs(sim.assemblyMarginIn - 3) > 0.01) {
    params.set("am", String(roundTo(sim.assemblyMarginIn, 2)));
  }
  if (sim.pullupMount !== "standard") {
    params.set("pu", PULLUP_TO_SHORT[sim.pullupMount]);
  }
  if (sim.benchPosition !== "in") {
    params.set("bp", sim.benchPosition);
  }
  if (sim.inclineAngleDeg > 0) {
    params.set("ia", String(roundTo(sim.inclineAngleDeg, 1)));
  }
  if (Math.abs(sim.rackOffsetXIn) > 0.01) {
    params.set("ox", String(roundTo(sim.rackOffsetXIn, 2)));
  }
  if (Math.abs(sim.rackBackWallGapIn - 18) > 0.01) {
    params.set("bg", String(roundTo(sim.rackBackWallGapIn, 2)));
  }

  return params.toString();
}

/**
 * 解码 2D 车库空间模拟 URL Query String；任何畸形、越界或非法参数均安全回退而不抛异常。
 */
export function decodeSpaceQuery(input: string | URLSearchParams): DecodedQueryResult<SpaceShareState> {
  const warnings: string[] = [];
  const params = safeParseSearchParams(input, warnings);

  let presetId: RoomPresetId | undefined;
  const rawPreset = params.get("p");
  if (rawPreset !== null && rawPreset.trim() !== "") {
    if ((ROOM_PRESET_IDS as readonly string[]).includes(rawPreset.trim())) {
      presetId = rawPreset.trim() as RoomPresetId;
    } else {
      warnings.push(`Unknown room preset "${rawPreset.slice(0, 24)}"; defaulted to single_car_garage.`);
    }
  }

  const defaults = createSpaceSimulationInput(undefined, presetId ?? "single_car_garage");
  const rackSlug = parseSlugParam(params, "rk", warnings);
  const unitSystem = parseUnitSystemParam(params, warnings);

  let pullupMount: PullupMountMode = defaults.pullupMount;
  const rawPullup = params.get("pu");
  if (rawPullup !== null && rawPullup.trim() !== "") {
    const mapped = SHORT_TO_PULLUP[rawPullup.trim().toLowerCase()];
    if (mapped !== undefined && (PULLUP_MOUNT_MODES as readonly string[]).includes(mapped)) {
      pullupMount = mapped;
    } else {
      warnings.push(`Unknown pullup mount "${rawPullup.slice(0, 16)}"; defaulted to standard.`);
    }
  }

  let benchPosition: BenchPosition = defaults.benchPosition;
  const rawBench = params.get("bp");
  if (rawBench !== null && rawBench.trim() !== "") {
    const lower = rawBench.trim().toLowerCase();
    if ((BENCH_POSITIONS as readonly string[]).includes(lower)) {
      benchPosition = lower as BenchPosition;
    } else {
      warnings.push(`Unknown bench position "${rawBench.slice(0, 16)}"; defaulted to in.`);
    }
  }

  const simulation: SpaceSimulationInput = {
    roomWidthIn: parseNumberParam(params, "rw", 60, 600, defaults.roomWidthIn, warnings),
    roomDepthIn: parseNumberParam(params, "rd", 60, 600, defaults.roomDepthIn, warnings),
    roomHeightIn: parseNumberParam(params, "rh", 70, 240, defaults.roomHeightIn, warnings),
    matThicknessIn: parseNumberParam(params, "mt", 0, 6, defaults.matThicknessIn, warnings),
    ceilingObstructionIn: parseNumberParam(params, "obs", 0, 48, defaults.ceilingObstructionIn, warnings),
    floorSlopeInPerFt: parseNumberParam(params, "sl", 0, 1, defaults.floorSlopeInPerFt, warnings),
    userHeightIn: parseNumberParam(params, "uh", 48, 90, defaults.userHeightIn, warnings),
    armReachRatio: parseNumberParam(params, "ar", 1.0, 1.4, defaults.armReachRatio, warnings),
    barbellLengthIn: parseNumberParam(params, "bl", 48, 108, defaults.barbellLengthIn, warnings),
    barbellInnerCollarIn: parseNumberParam(params, "bs", 36, 64, defaults.barbellInnerCollarIn, warnings),
    plateDiameterIn: parseNumberParam(params, "pd", 8, 22, defaults.plateDiameterIn, warnings),
    rackHeightIn: parseNumberParam(params, "rkh", 60, 130, defaults.rackHeightIn, warnings),
    rackDepthIn: parseNumberParam(params, "rkd", 12, 110, defaults.rackDepthIn, warnings),
    rackOuterWidthIn: parseNumberParam(params, "rkw", 36, 60, defaults.rackOuterWidthIn, warnings),
    cableRearDepthIn: parseNumberParam(params, "cr", 0, 48, defaults.cableRearDepthIn, warnings),
    assemblyMarginIn: parseNumberParam(params, "am", 0, 12, defaults.assemblyMarginIn, warnings),
    pullupMount,
    benchPosition,
    inclineAngleDeg: parseNumberParam(params, "ia", 0, 85, defaults.inclineAngleDeg, warnings),
    rackOffsetXIn: parseNumberParam(params, "ox", -120, 120, defaults.rackOffsetXIn, warnings),
    rackBackWallGapIn: parseNumberParam(params, "bg", 0, 120, defaults.rackBackWallGapIn, warnings),
  };

  const state: SpaceShareState = {
    ...(presetId !== undefined ? { presetId } : {}),
    ...(rackSlug !== undefined ? { rackSlug } : {}),
    unitSystem,
    simulation,
  };

  return {
    state,
    recoveredFromInvalidParams: warnings.length > 0,
    warnings,
  };
}
