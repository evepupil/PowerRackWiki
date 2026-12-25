"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckIcon, GlobeIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslator } from "@/lib/i18n-context";
import { getShellCopy, LOCALE_REGISTRY, LOCALES, switchLocalePath, type Locale } from "@/lib/i18n-shared";

export interface FooterProps {
  readonly locale: Locale;
}

export function Footer({ locale }: FooterProps) {
  const pathname = usePathname() ?? "/";
  const translator = useTranslator();
  const copy = getShellCopy(locale);
  const [langOpen, setLangOpen] = React.useState(false);

  const footerLinks = [
    { href: translator.path("/about/"), label: copy.footerAbout },
    { href: translator.path("/data/"), label: copy.footerOpenData },
    { href: translator.path("/brands/"), label: copy.searchGroupBrands },
    { href: translator.path("/countries/"), label: copy.footerCountries },
    { href: translator.path("/glossary/"), label: copy.footerGlossary },
    { href: translator.path("/contact/"), label: copy.footerContact },
    { href: translator.path("/disclosure/"), label: copy.footerDisclosure },
    { href: translator.path("/disclaimer/"), label: copy.footerDisclaimer },
    { href: translator.path("/privacy/"), label: copy.footerPrivacy },
  ] as const;

  const currentConfig = LOCALE_REGISTRY[locale];

  return (
    <footer className="mt-12 border-t border-border bg-background text-sm leading-5 text-muted-foreground">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-5 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
            {footerLinks.map((item, idx) => (
              <React.Fragment key={item.href}>
                {idx > 0 ? <span aria-hidden="true">·</span> : null}
                <Link href={item.href} className="underline underline-offset-2 transition-colors hover:text-foreground">
                  {item.label}
                </Link>
              </React.Fragment>
            ))}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              &copy; {new Date().getUTCFullYear()} {translator.t("site.name")}
            </span>
          </div>

          <Popover open={langOpen} onOpenChange={setLangOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={copy.languageAria}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted md:self-auto"
              >
                <GlobeIcon className="size-4" aria-hidden="true" />
                <span>{currentConfig.nativeLabel}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              side="top"
              sideOffset={10}
              className="w-52 gap-0.5 rounded-2xl p-1.5 shadow-float"
            >
              {LOCALES.map((code) => {
                const config = LOCALE_REGISTRY[code];
                const isCurrent = code === locale;
                return (
                  <Link
                    key={code}
                    href={switchLocalePath(pathname, code)}
                    hrefLang={config.hreflang}
                    onClick={() => setLangOpen(false)}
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
        </div>

        <p className="border-t border-border/70 pt-3.5 text-xs leading-5 text-muted-foreground">
          <strong className="font-medium text-foreground">{copy.footerDisclosurePrefix}</strong>{" "}
          {copy.amazonAssociateDisclosure} {translator.t("footer.disclosure")} {translator.t("footer.disclaimer")}
        </p>
      </div>
    </footer>
  );
}
