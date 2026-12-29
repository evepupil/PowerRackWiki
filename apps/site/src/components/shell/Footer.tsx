"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GlobeIcon } from "lucide-react";

import { cn } from "@/components/ui/cn";
import { useTranslator } from "@/lib/i18n-context";
import { getShellCopy, LOCALE_REGISTRY, LOCALES, switchLocalePath, type Locale } from "@/lib/i18n-shared";

export interface FooterProps {
  readonly locale: Locale;
}

export function Footer({ locale }: FooterProps) {
  const pathname = usePathname() ?? "/";
  const translator = useTranslator();
  const copy = getShellCopy(locale);

  const footerLinks = [
    { href: translator.path("/guides/"), label: copy.footerGuides },
    { href: translator.path("/compare/"), label: copy.footerCompare },
    { href: translator.path("/brands/"), label: copy.searchGroupBrands },
    { href: translator.path("/countries/"), label: copy.footerCountries },
    { href: translator.path("/glossary/"), label: copy.footerGlossary },
    { href: translator.path("/data/"), label: copy.footerOpenData },
    { href: translator.path("/about/"), label: copy.footerAbout },
    { href: translator.path("/contact/"), label: copy.footerContact },
    { href: translator.path("/disclosure/"), label: copy.footerDisclosure },
    { href: translator.path("/disclaimer/"), label: copy.footerDisclaimer },
    { href: translator.path("/privacy/"), label: copy.footerPrivacy },
  ] as const;

  return (
    <footer className="mt-12 border-t border-border bg-background text-sm leading-5 text-muted-foreground">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-5 py-6 sm:px-6">
        <div className="flex flex-col gap-3">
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

          <nav aria-label={copy.languageAria} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <GlobeIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            {LOCALES.map((code, idx) => {
              const config = LOCALE_REGISTRY[code];
              const isCurrent = code === locale;
              return (
                <React.Fragment key={code}>
                  {idx > 0 ? <span aria-hidden="true">·</span> : null}
                  <Link
                    href={switchLocalePath(pathname, code)}
                    hrefLang={config.hreflang}
                    aria-current={isCurrent ? "page" : undefined}
                    className={cn(
                      "whitespace-nowrap transition-colors",
                      isCurrent
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground underline-offset-2 hover:text-foreground hover:underline",
                    )}
                  >
                    {config.nativeLabel}
                  </Link>
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        <p className="border-t border-border/70 pt-3.5 text-xs leading-5 text-muted-foreground">
          <strong className="font-medium text-foreground">{copy.footerDisclosurePrefix}</strong>{" "}
          {copy.amazonAssociateDisclosure} {translator.t("footer.disclosure")} {translator.t("footer.disclaimer")}
        </p>
      </div>
    </footer>
  );
}
