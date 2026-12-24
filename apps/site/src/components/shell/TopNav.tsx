"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckIcon, GlobeIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon, XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  getShellCopy,
  getTranslator,
  LOCALE_REGISTRY,
  LOCALES,
  stripLocalePrefix,
  switchLocalePath,
  type Locale,
} from "@/lib/i18n";
import { useSitePreferences, type UnitSystem } from "@/lib/unit-context";

import { BrandMark } from "./BrandMark";
import { QuickSearchModal } from "./QuickSearchModal";

export interface TopNavProps {
  readonly locale: Locale;
}

interface NavItem {
  readonly id: string;
  readonly routePath: string;
  readonly label: string;
  readonly matchPrefixes: readonly string[];
}

export function TopNav({ locale }: TopNavProps) {
  const pathname = usePathname() ?? "/";
  const normalizedRoute = stripLocalePrefix(pathname);
  const translator = getTranslator(locale);
  const copy = getShellCopy(locale);
  const { unitSystem, setUnitSystem, resolvedTheme, toggleTheme } = useSitePreferences();

  const [searchOpen, setSearchOpen] = React.useState(false);
  const [langPopoverOpen, setLangPopoverOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const navItems = React.useMemo<readonly NavItem[]>(
    () => [
      {
        id: "compatibility",
        routePath: "/compatibility/",
        label: translator.t("nav.compatibility"),
        matchPrefixes: ["/compatibility/"],
      },
      {
        id: "space-simulator",
        routePath: "/space-simulator/",
        label: translator.t("nav.spaceSimulator"),
        matchPrefixes: ["/space-simulator/"],
      },
      {
        id: "racks",
        routePath: "/racks/",
        label: translator.t("nav.racks"),
        matchPrefixes: ["/racks/"],
      },
      {
        id: "attachments",
        routePath: "/attachments/",
        label: translator.t("nav.attachments"),
        matchPrefixes: ["/attachments/"],
      },
      {
        id: "compare",
        routePath: "/compare/",
        label: translator.t("nav.compare"),
        matchPrefixes: ["/compare/", "/vs/"],
      },
      {
        id: "guides",
        routePath: "/guides/",
        label: translator.t("nav.guides"),
        matchPrefixes: ["/guides/"],
      },
    ],
    [translator],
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
    <>
      <header className="sticky top-0 z-40 h-[72px] border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-[1280px] items-center justify-between gap-1.5 px-3.5 sm:gap-2 sm:px-6">
          {/* 左侧：铸铁红站标 + 站点名 */}
          <Link
            href={translator.path("/")}
            className="flex shrink-0 items-center gap-1.5 rounded-lg py-1 transition-opacity hover:opacity-90 sm:gap-2.5"
          >
            <BrandMark className="size-7 sm:size-8" />
            <span className="font-heading text-[15px] leading-5 font-bold tracking-tight text-foreground sm:text-[22px] sm:leading-7">
              {siteName}
            </span>
          </Link>

          {/* 中间：6 项主导航（>=1024px，德/日长词自适应防溢出） */}
          <nav aria-label={copy.primaryNavAria} className="hidden min-w-0 items-center gap-0.5 lg:flex xl:gap-1">
            {navItems.map((item) => {
              const active = isRouteActive(item.matchPrefixes);
              return (
                <Link
                  key={item.id}
                  href={translator.path(item.routePath)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center rounded-full px-2 text-[13px] leading-5 whitespace-nowrap transition-colors xl:px-2.5 xl:text-[14px] xl:leading-5",
                    active
                      ? "bg-secondary font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:bg-secondary/65 hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* 右侧：胶囊快搜 + 公英制切换 + 六语切换 + 明暗主题 + 移动端抽屉按钮 */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* <640px 图标快搜按钮 */}
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="rounded-full sm:hidden"
              aria-label={copy.searchButtonLabel}
              onClick={() => setSearchOpen(true)}
            >
              <SearchIcon className="size-4" />
            </Button>

            {/* >=640px 胶囊快搜入口（/ 触发） */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={copy.searchButtonLabel}
              className="hidden h-9 items-center gap-2 rounded-full border border-input bg-card px-2.5 text-sm text-muted-foreground shadow-pill transition-colors hover:border-foreground/50 hover:text-foreground sm:inline-flex xl:px-3"
            >
              <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden max-w-24 truncate 2xl:inline">{copy.searchModalTitle}</span>
              <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-secondary px-1.5 font-mono text-[11px] font-medium text-muted-foreground">
                /
              </kbd>
            </button>

            {/* 公英制分段切换胶囊 */}
            <SegmentedControl<UnitSystem>
              value={unitSystem}
              onValueChange={setUnitSystem}
              options={unitOptions}
              ariaLabel={copy.unitGroupAria}
              size="sm"
            />

            {/* 6 语言选择器（桌面端显示） */}
            <Popover open={langPopoverOpen} onOpenChange={setLangPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="hidden h-8 gap-1 rounded-full px-2.5 text-xs font-semibold uppercase sm:inline-flex"
                  aria-label={copy.languageAria}
                >
                  <GlobeIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <span>{locale}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-48 gap-1 p-1.5">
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
                        "flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm transition-colors",
                        isCurrent
                          ? "bg-secondary font-semibold text-foreground"
                          : "text-foreground hover:bg-secondary/70",
                      )}
                    >
                      <span>{config.nativeLabel}</span>
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground uppercase">
                        {code}
                        {isCurrent && <CheckIcon className="size-3.5 text-brand" aria-hidden="true" />}
                      </span>
                    </Link>
                  );
                })}
              </PopoverContent>
            </Popover>

            {/* 明暗主题切换 */}
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="hidden rounded-full sm:inline-flex"
              aria-label={resolvedTheme === "dark" ? copy.themeToggleLight : copy.themeToggleDark}
              onClick={toggleTheme}
            >
              {resolvedTheme === "dark" ? (
                <SunIcon className="size-4" aria-hidden="true" />
              ) : (
                <MoonIcon className="size-4" aria-hidden="true" />
              )}
            </Button>

            {/* <1024px 右侧导航抽屉触发器 */}
            <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
              <DialogPrimitive.Trigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className="rounded-full lg:hidden"
                  aria-label={copy.menuOpenLabel}
                >
                  <MenuIcon className="size-4" />
                </Button>
              </DialogPrimitive.Trigger>

              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 duration-200 supports-backdrop-filter:backdrop-blur-xs data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
                <DialogPrimitive.Content
                  aria-label={copy.primaryNavAria}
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
                        href={translator.path("/countries/")}
                        onClick={() => setDrawerOpen(false)}
                        className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        {translator.t("nav.countries")}
                      </Link>
                      <Link
                        href={translator.path("/glossary/")}
                        onClick={() => setDrawerOpen(false)}
                        className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        {translator.t("nav.glossary")}
                      </Link>
                      <Link
                        href={translator.path("/data/")}
                        onClick={() => setDrawerOpen(false)}
                        className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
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
                          <span>{resolvedTheme === "dark" ? "Light" : "Dark"}</span>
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

      <QuickSearchModal locale={locale} open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
