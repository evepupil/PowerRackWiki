"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getDefaultRegion,
  getDefaultUnitSystem,
  type Locale,
  type Region,
  type UnitSystem,
} from "@powerrack/catalog/locales";

import {
  formatDepthDimension,
  formatFeetInches,
  formatHeightDimension,
  formatHoleSize,
  formatHoleSpacing,
  formatLengthValue,
  formatMsrp,
  formatToleranceDeltaMm,
  formatTubeCrossSection,
  formatWeightValue,
  type LengthFormatOptions,
} from "./format";

export type { Locale, Region, UnitSystem };

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const UNIT_SYSTEM_STORAGE_KEY = "powerrackwiki:unit-system" as const;
export const REGION_STORAGE_KEY = "powerrackwiki:region" as const;
export const THEME_STORAGE_KEY = "powerrackwiki:theme" as const;

const PREF_CHANGE_EVENT = "powerrackwiki:preferences-change";

let memoryUnitSystem: UnitSystem | null = null;
let memoryRegion: Region | null = null;
let memoryTheme: ThemePreference | null = null;

function isValidUnitSystem(value: unknown): value is UnitSystem {
  return value === "imperial" || value === "metric";
}

function isValidRegion(value: unknown): value is Region {
  return value === "NA" || value === "EU" || value === "UK" || value === "JP";
}

function isValidTheme(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function readStoredUnitSystem(fallback: UnitSystem): UnitSystem {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const stored = window.localStorage.getItem(UNIT_SYSTEM_STORAGE_KEY);
    if (isValidUnitSystem(stored)) {
      return stored;
    }
  } catch {
    if (memoryUnitSystem !== null) {
      return memoryUnitSystem;
    }
  }
  return memoryUnitSystem ?? fallback;
}

function writeStoredUnitSystem(next: UnitSystem): void {
  memoryUnitSystem = next;
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(UNIT_SYSTEM_STORAGE_KEY, next);
  } catch {
    // 禁用 localStorage 时回落内存态
  }
  window.dispatchEvent(new Event(PREF_CHANGE_EVENT));
}

function readStoredRegion(fallback: Region): Region {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const stored = window.localStorage.getItem(REGION_STORAGE_KEY);
    if (isValidRegion(stored)) {
      return stored;
    }
  } catch {
    if (memoryRegion !== null) {
      return memoryRegion;
    }
  }
  return memoryRegion ?? fallback;
}

function writeStoredRegion(next: Region): void {
  memoryRegion = next;
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(REGION_STORAGE_KEY, next);
  } catch {
    // 禁用 localStorage 时回落内存态
  }
  window.dispatchEvent(new Event(PREF_CHANGE_EVENT));
}

function readStoredTheme(): ThemePreference {
  if (typeof window === "undefined") {
    return "system";
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(stored)) {
      return stored;
    }
  } catch {
    if (memoryTheme !== null) {
      return memoryTheme;
    }
  }
  return memoryTheme ?? "system";
}

function writeStoredTheme(next: ThemePreference): void {
  memoryTheme = next;
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // 禁用 localStorage 时回落内存态
  }
  window.dispatchEvent(new Event(PREF_CHANGE_EVENT));
}

function readSystemDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function subscribePreferences(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === UNIT_SYSTEM_STORAGE_KEY ||
      event.key === REGION_STORAGE_KEY ||
      event.key === THEME_STORAGE_KEY
    ) {
      onStoreChange();
    }
  };
  const mediaQuery = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  window.addEventListener("storage", handleStorage);
  window.addEventListener(PREF_CHANGE_EVENT, onStoreChange);
  mediaQuery?.addEventListener("change", onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(PREF_CHANGE_EVENT, onStoreChange);
    mediaQuery?.removeEventListener("change", onStoreChange);
  };
}

export interface SitePreferencesContextValue {
  readonly locale: Locale;
  readonly unitSystem: UnitSystem;
  readonly isImperial: boolean;
  readonly isMetric: boolean;
  readonly setUnitSystem: (next: UnitSystem) => void;
  readonly toggleUnitSystem: () => void;
  readonly region: Region;
  readonly setRegion: (next: Region) => void;
  readonly theme: ThemePreference;
  readonly resolvedTheme: ResolvedTheme;
  readonly setTheme: (next: ThemePreference) => void;
  readonly toggleTheme: () => void;
}

const SitePreferencesContext = createContext<SitePreferencesContextValue | null>(null);

export interface SitePreferencesProviderProps {
  readonly locale: Locale;
  readonly defaultUnitSystem?: UnitSystem | undefined;
  readonly defaultRegion?: Region | undefined;
  readonly children: ReactNode;
}

export function SitePreferencesProvider({
  locale,
  defaultUnitSystem,
  defaultRegion,
  children,
}: SitePreferencesProviderProps) {
  const fallbackUnit = defaultUnitSystem ?? getDefaultUnitSystem(locale);
  const fallbackRegion = defaultRegion ?? getDefaultRegion(locale);

  const unitSystem = useSyncExternalStore(
    subscribePreferences,
    useCallback(() => readStoredUnitSystem(fallbackUnit), [fallbackUnit]),
    useCallback(() => fallbackUnit, [fallbackUnit]),
  );

  const region = useSyncExternalStore(
    subscribePreferences,
    useCallback(() => readStoredRegion(fallbackRegion), [fallbackRegion]),
    useCallback(() => fallbackRegion, [fallbackRegion]),
  );

  const theme = useSyncExternalStore(
    subscribePreferences,
    readStoredTheme,
    useCallback((): ThemePreference => "system", []),
  );

  const systemDark = useSyncExternalStore(
    subscribePreferences,
    readSystemDark,
    useCallback(() => false, []),
  );

  const resolvedTheme: ResolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else if (theme === "light") {
      root.classList.add("light");
      root.classList.remove("dark");
    } else {
      root.classList.remove("dark", "light");
    }
  }, [theme]);

  const setUnitSystem = useCallback((next: UnitSystem) => {
    writeStoredUnitSystem(next);
  }, []);

  const toggleUnitSystem = useCallback(() => {
    const current = readStoredUnitSystem(fallbackUnit);
    writeStoredUnitSystem(current === "imperial" ? "metric" : "imperial");
  }, [fallbackUnit]);

  const setRegion = useCallback((next: Region) => {
    writeStoredRegion(next);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    writeStoredTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const currentTheme = readStoredTheme();
    const currentlyDark = currentTheme === "dark" || (currentTheme === "system" && readSystemDark());
    writeStoredTheme(currentlyDark ? "light" : "dark");
  }, []);

  const value = useMemo<SitePreferencesContextValue>(
    () => ({
      locale,
      unitSystem,
      isImperial: unitSystem === "imperial",
      isMetric: unitSystem === "metric",
      setUnitSystem,
      toggleUnitSystem,
      region,
      setRegion,
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
    }),
    [
      locale,
      unitSystem,
      setUnitSystem,
      toggleUnitSystem,
      region,
      setRegion,
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
    ],
  );

  return <SitePreferencesContext value={value}>{children}</SitePreferencesContext>;
}

export function useSitePreferences(): SitePreferencesContextValue {
  const ctx = useContext(SitePreferencesContext);
  if (ctx === null) {
    throw new Error("useSitePreferences must be used within a SitePreferencesProvider");
  }
  return ctx;
}

export interface UseUnitsResult {
  readonly locale: Locale;
  readonly unitSystem: UnitSystem;
  readonly isImperial: boolean;
  readonly isMetric: boolean;
  readonly setUnitSystem: (next: UnitSystem) => void;
  readonly toggleUnitSystem: () => void;
  readonly formatLength: (mm: number, options?: LengthFormatOptions) => string;
  readonly formatHeight: (mm: number, options?: { readonly compact?: boolean | undefined }) => string;
  readonly formatDepth: (mm: number) => string;
  readonly formatFeetInches: (mm: number) => string;
  readonly formatTube: (frontMm: number, sideMm: number, nominal?: string) => string;
  readonly formatHole: (mm: number) => string;
  readonly formatHoleSpacing: (mainMm: number, benchMm: number | null) => string;
  readonly formatWeight: (kg: number) => string;
  readonly formatDeltaMm: (deltaMm: number, includeUnitConversion?: boolean) => string;
  readonly formatPrice: (cents: number | null, currency: string) => string | null;
}

/**
 * 统一公英制读写与长度/重量/毫米公差格式化 Hook。
 */
export function useUnits(): UseUnitsResult {
  const { locale, unitSystem, isImperial, isMetric, setUnitSystem, toggleUnitSystem } = useSitePreferences();

  return useMemo<UseUnitsResult>(
    () => ({
      locale,
      unitSystem,
      isImperial,
      isMetric,
      setUnitSystem,
      toggleUnitSystem,
      formatLength: (mm, options) => formatLengthValue(mm, unitSystem, options),
      formatHeight: (mm, options) => formatHeightDimension(mm, unitSystem, options),
      formatDepth: (mm) => formatDepthDimension(mm, unitSystem),
      formatFeetInches: (mm) => formatFeetInches(mm),
      formatTube: (frontMm, sideMm, nominal) => formatTubeCrossSection(frontMm, sideMm, unitSystem, nominal),
      formatHole: (mm) => formatHoleSize(mm, unitSystem),
      formatHoleSpacing: (mainMm, benchMm) => formatHoleSpacing(mainMm, benchMm, unitSystem),
      formatWeight: (kg) => formatWeightValue(kg, unitSystem),
      formatDeltaMm: (deltaMm, includeUnitConversion = false) =>
        formatToleranceDeltaMm(deltaMm, includeUnitConversion ? unitSystem : undefined),
      formatPrice: (cents, currency) => formatMsrp(cents, currency, locale),
    }),
    [locale, unitSystem, isImperial, isMetric, setUnitSystem, toggleUnitSystem],
  );
}

export const useUnitSystem = useUnits;
