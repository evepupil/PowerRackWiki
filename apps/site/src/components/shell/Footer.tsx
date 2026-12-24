import Link from "next/link";

import { getShellCopy, getTranslator, type Locale } from "@/lib/i18n";

export interface FooterProps {
  readonly locale: Locale;
}

export function Footer({ locale }: FooterProps) {
  const translator = getTranslator(locale);
  const copy = getShellCopy(locale);

  const footerLinks = [
    { href: translator.path("/about/"), label: copy.footerAbout },
    { href: translator.path("/data/"), label: copy.footerOpenData },
    { href: translator.path("/countries/"), label: copy.footerCountries },
    { href: translator.path("/glossary/"), label: copy.footerGlossary },
    { href: translator.path("/contact/"), label: copy.footerContact },
    { href: translator.path("/disclosure/"), label: copy.footerDisclosure },
    { href: translator.path("/disclaimer/"), label: copy.footerDisclaimer },
    { href: translator.path("/privacy/"), label: copy.footerPrivacy },
  ] as const;

  return (
    <footer className="mt-12 border-t border-border bg-card text-sm leading-5 text-muted-foreground">
      {/* 顶部一行克制的 FTC 联盟披露与承重安全免责提示 */}
      <div className="border-b border-border bg-secondary/45">
        <div className="mx-auto w-full max-w-[1280px] px-5 py-3.5 text-xs leading-5 sm:px-6 sm:text-sm">
          <strong className="font-semibold text-foreground">{copy.footerDisclosurePrefix}</strong>{" "}
          {translator.t("footer.disclosure")} {translator.t("footer.disclaimer")}
        </div>
      </div>

      {/* 下方 8 项合规与开放数据资源链接 */}
      <div className="mx-auto flex w-full max-w-[1280px] flex-col justify-between gap-4 px-5 py-6 sm:flex-row sm:items-center sm:px-6">
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {footerLinks.map((item) => (
            <Link key={item.href} href={item.href} className="transition-colors hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>

        <p className="shrink-0 text-xs text-muted-foreground tabular-nums">
          &copy; {new Date().getUTCFullYear()} {translator.t("site.name")}
        </p>
      </div>
    </footer>
  );
}
