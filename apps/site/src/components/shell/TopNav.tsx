"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckIcon, GlobeIcon, MenuIcon, MoonIcon, SunIcon, XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useTranslator } from "@/lib/i18n-context";
import {
  getShellCopy,
  LOCALE_REGISTRY,
  LOCALES,
  stripLocalePrefix,
  switchLocalePath,
  type Locale,
} from "@/lib/i18n-shared";
import { useSitePreferences, type UnitSystem } from "@/lib/unit-context";

import { BrandMark } from "./BrandMark";
import { SearchPill } from "./SearchPill";

export interface TopNavProps {
  readonly locale: Locale;
}

interface NavItem {
  readonly id: string;
  readonly routePath: string;
  readonly label: string;
  readonly matchPrefixes: readonly string[];
}

/**
 * Concise primary nav labels tailored for every locale so German & Japanese never wrap or overflow at 1024px–1440px.
 */
const CONCISE_NAV_LABELS: Record<
  Locale,
  {
    readonly racks: string;
    readonly attachments: string;
    readonly compatibility: string;
    readonly spaceSim: string;
    readonly compare: string;
    readonly brands: string;
    readonly lightLabel: string;
    readonly darkLabel: string;
  }
> = {
  en: {
    racks: "Racks",
    attachments: "Attachments",
    compatibility: "Compatibility",
    spaceSim: "Space Sim",
    compare: "Compare",
    brands: "Brands",
    lightLabel: "Light",
    darkLabel: "Dark",
  },
  de: {
    racks: "Racks",
    attachments: "Zubehör",
    compatibility: "Kompatibilität",
    spaceSim: "Raumplaner",
    compare: "Vergleich",
    brands: "Marken",
    lightLabel: "Hell",
    darkLabel: "Dunkel",
  },
  fr: {
    racks: "Racks",
    attachments: "Accessoires",
    compatibility: "Compatibilité",
    spaceSim: "Espace 2D",
    compare: "Comparer",
    brands: "Marques",
    lightLabel: "Clair",
    darkLabel: "Sombre",
  },
  es: {
    racks: "Racks",
    attachments: "Accesorios",
    compatibility: "Compatibilidad",
    spaceSim: "Espacio 2D",
    compare: "Comparar",
    brands: "Marcas",
    lightLabel: "Claro",
    darkLabel: "Oscuro",
  },
  ja: {
    racks: "ラック",
    attachments: "パーツ",
    compatibility: "互換性",
    spaceSim: "空間2D",
    compare: "比較",
    brands: "ブランド",
    lightLabel: "ライト",
    darkLabel: "ダーク",
  },
  zh: {
    racks: "深蹲架",
    attachments: "配件",
    compatibility: "配件兼容",
    spaceSim: "空间模拟",
    compare: "对比",
    brands: "品牌",
    lightLabel: "浅色",
    darkLabel: "深色",
  },
};

export function TopNav({ locale }: TopNavProps) {
  const pathname = usePathname() ?? "/";
  const normalizedRoute = stripLocalePrefix(pathname);
  const translator = useTranslator();
  const copy = getShellCopy(locale);
  const shortNav = CONCISE_NAV_LABELS[locale];
  const { unitSystem, setUnitSystem, resolvedTheme, toggleTheme } = useSitePreferences();

  const [langPopoverOpen, setLangPopoverOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const navItems = React.useMemo<readonly NavItem[]>(
    () => [
      {
        id: "racks",
        routePath: "/racks/",
        label: shortNav.racks,
        matchPrefixes: ["/racks/"],
      },
      {
        id: "attachments",
        routePath: "/attachments/",
        label: shortNav.attachments,
        matchPrefixes: ["/attachments/"],
      },
      {
        id: "compatibility",
        routePath: "/compatibility/",
        label: shortNav.compatibility,
        matchPrefixes: ["/compatibility/"],
      },
      {
        id: "space-simulator",
        routePath: "/space-simulator/",
        label: shortNav.spaceSim,
        matchPrefixes: ["/space-simulator/"],
      },
      {
        id: "compare",
        routePath: "/compare/",
        label: shortNav.compare,
        matchPrefixes: ["/compare/", "/vs/"],
      },
    ],
    [shortNav],
  );

  const unitOptions = React.useMemo(
    () => [
      { value: "imperial" as const, label: translator.t("units.imperial") },
      { value: "metric" as const, label: translator.t("units.metric") },
    ],
    [translator],
  );

  const isRouteActive = (prefixes: readonly string[]): boolean =>
    prefixes.some((prefix) => normalizedRoute === prefix || normalizedRoute.startsWith(prefix));

  const siteName = translator.t("site.name");

  return (
    <header className="sticky top-0 z-40 h-[72px] border-b border-border bg-background/95 backdrop-blur-md md:h-20">
      <div className="mx-auto flex h-full w-full max-w-[1280px] items-center justify-between gap-2.5 px-4 sm:px-6 lg:gap-3 xl:gap-4">
        {/* Left: BrandMark + PowerRackWiki */}
        <Link
          href={translator.path("/")}
          aria-label={siteName}
          className="flex shrink-0 items-center gap-2 rounded-lg py-1 transition-opacity hover:opacity-90"
        >
          <BrandMark className="size-8" />
          <span className="hidden font-heading text-lg leading-6 font-bold tracking-tight text-foreground md:inline xl:text-[21px]">
            {siteName}
          </span>
        </Link>

        {/* Primary Nav (>=1024px, concise labels so DE/JA never wrap or overflow) */}
        <nav aria-label={copy.primaryNavAria} className="hidden shrink-0 items-center gap-0.5 lg:flex xl:gap-1">
          {navItems.map((item) => {
            const active = isRouteActive(item.matchPrefixes);
            return (
              <Link
                key={item.id}
                href={translator.path(item.routePath)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center rounded-full px-2 text-[13px] leading-5 whitespace-nowrap transition-colors xl:px-2.5 xl:text-sm",
                  active
                    ? "bg-secondary font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:bg-secondary/75 hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Centered wide Airbnb-style SearchPill */}
        <div className="min-w-0 flex-1 md:max-w-[440px] lg:max-w-[260px] xl:max-w-[440px]">
          <SearchPill locale={locale} />
        </div>

        {/* Right: Unit Toggle + Circular Globe Language Menu + Circular Theme Toggle + Menu Drawer */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="hidden md:block">
            <SegmentedControl<UnitSystem>
              value={unitSystem}
              onValueChange={setUnitSystem}
              options={unitOptions}
              ariaLabel={copy.unitGroupAria}
              size="sm"
            />
          </div>

          {/* Circular Globe Language Selector */}
          <Popover open={langPopoverOpen} onOpenChange={setLangPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={copy.languageAria}
                className="hidden size-9 place-items-center rounded-full border border-input bg-card text-foreground transition-colors hover:bg-muted md:grid"
              >
                <GlobeIcon className="size-4" aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" sideOffset={10} className="w-52 gap-0.5 rounded-2xl p-1.5 shadow-float">
              {LOCALES.map((code) => {
                const config = LOCALE_REGISTRY[code];
                const isCurrent = code === locale;
                return (
                  <Link
                    key={code}
                    href={switchLocalePath(pathname, code)}
                    hrefLang={config.hreflang}
                    onClick={() => setLangPopoverOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors",
                      isCurrent ? "bg-secondary font-semibold text-foreground" : "text-foreground hover:bg-muted",
                    )}
                  >
                    <span>{config.nativeLabel}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground uppercase">
                      {code}
                      {isCurrent ? <CheckIcon className="size-3.5 text-brand" aria-hidden="true" /> : null}
                    </span>
                  </Link>
                );
              })}
            </PopoverContent>
          </Popover>

          {/* Circular Theme Toggle */}
          <button
            type="button"
            aria-label={resolvedTheme === "dark" ? copy.themeToggleLight : copy.themeToggleDark}
            onClick={toggleTheme}
            className="hidden size-9 place-items-center rounded-full border border-input bg-card text-foreground transition-colors hover:bg-muted md:grid"
          >
            {resolvedTheme === "dark" ? (
              <SunIcon className="size-4" aria-hidden="true" />
            ) : (
              <MoonIcon className="size-4" aria-hidden="true" />
            )}
          </button>

          {/* Circular Menu Drawer Trigger (gives access to Brands, Countries, Guides, Glossary, Open Data + mobile nav) */}
          <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
            <DialogPrimitive.Trigger asChild>
              <button
                type="button"
                aria-label={copy.menuOpenLabel}
                className="grid size-9 shrink-0 place-items-center rounded-full border border-input bg-card text-foreground transition-colors hover:bg-muted"
              >
                <MenuIcon className="size-4" aria-hidden="true" />
              </button>
            </DialogPrimitive.Trigger>

            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 duration-200 supports-backdrop-filter:backdrop-blur-xs data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
              <DialogPrimitive.Content
                aria-label={copy.primaryNavAria}
                aria-describedby={undefined}
                className="fixed inset-y-0 right-0 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col border-l border-border bg-card text-foreground shadow-float duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right"
              >
                <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-border px-5">
                  <DialogPrimitive.Title className="flex items-center gap-2.5 font-heading text-lg font-bold text-foreground">
                    <BrandMark className="size-7" />
                    {siteName}
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Close asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={copy.menuCloseLabel}>
                      <XIcon className="size-4" />
                    </Button>
                  </DialogPrimitive.Close>
                </div>

                <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
                  <div className="flex flex-col gap-1">
                    <div className="px-2.5 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      {copy.drawerToolsHeading}
                    </div>
                    {navItems.map((item) => {
                      const active = isRouteActive(item.matchPrefixes);
                      return (
                        <Link
                          key={item.id}
                          href={translator.path(item.routePath)}
                          onClick={() => setDrawerOpen(false)}
                          className={cn(
                            "rounded-lg px-3 py-2 text-[15px] leading-[22px] transition-colors",
                            active
                              ? "bg-secondary font-semibold text-foreground"
                              : "font-medium text-foreground/85 hover:bg-secondary",
                          )}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-1 border-t border-border pt-4">
                    <div className="px-2.5 pb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      {copy.drawerReferenceHeading}
                    </div>
                    <Link
                      href={translator.path("/brands/")}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-lg px-3 py-2 text-sm text-foreground/85 transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {shortNav.brands}
                    </Link>
                    <Link
                      href={translator.path("/countries/")}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-lg px-3 py-2 text-sm text-foreground/85 transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {translator.t("nav.countries")}
                    </Link>
                    <Link
                      href={translator.path("/guides/")}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-lg px-3 py-2 text-sm text-foreground/85 transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {translator.t("nav.guides")}
                    </Link>
                    <Link
                      href={translator.path("/glossary/")}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-lg px-3 py-2 text-sm text-foreground/85 transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {translator.t("nav.glossary")}
                    </Link>
                    <Link
                      href={translator.path("/data/")}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-lg px-3 py-2 text-sm text-foreground/85 transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {translator.t("nav.openData")}
                    </Link>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-border pt-4">
                    <div className="px-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      {copy.drawerPreferencesHeading}
                    </div>

                    <div className="flex items-center justify-between gap-2 px-1">
                      <SegmentedControl<UnitSystem>
                        value={unitSystem}
                        onValueChange={setUnitSystem}
                        options={unitOptions}
                        ariaLabel={copy.unitGroupAria}
                        size="sm"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        aria-label={resolvedTheme === "dark" ? copy.themeToggleLight : copy.themeToggleDark}
                        onClick={toggleTheme}
                      >
                        {resolvedTheme === "dark" ? (
                          <SunIcon className="size-3.5" aria-hidden="true" />
                        ) : (
                          <MoonIcon className="size-3.5" aria-hidden="true" />
                        )}
                        <span>{resolvedTheme === "dark" ? shortNav.lightLabel : shortNav.darkLabel}</span>
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 px-1">
                      {LOCALES.map((code) => {
                        const config = LOCALE_REGISTRY[code];
                        const isCurrent = code === locale;
                        return (
                          <Link
                            key={code}
                            href={switchLocalePath(pathname, code)}
                            hrefLang={config.hreflang}
                            onClick={() => setDrawerOpen(false)}
                            className={cn(
                              "flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors",
                              isCurrent
                                ? "border-foreground bg-secondary font-semibold text-foreground"
                                : "border-border bg-card text-muted-foreground hover:border-foreground/50 hover:text-foreground",
                            )}
                          >
                            <span className="truncate">{config.nativeLabel}</span>
                            <span className="uppercase">{code}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
        </div>
      </div>
    </header>
  );
}
