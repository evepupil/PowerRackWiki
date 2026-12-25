import type { ReactNode } from "react";

import { getI18nMessages, getShellCopy, type Locale } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n-context";
import { SitePreferencesProvider } from "@/lib/unit-context";

import { Footer } from "./Footer";
import { TopNav } from "./TopNav";

export interface SiteShellProps {
  readonly locale: Locale;
  readonly children: ReactNode;
}

/**
 * 全站公共壳层（Server Component）：
 * 仅下发当前页面单一语种词典给 I18nProvider，彻底消除客户端公共 JS 打包全量 6 语词典与站内长文。
 */
export function SiteShell({ locale, children }: SiteShellProps) {
  const copy = getShellCopy(locale);
  const messages = getI18nMessages(locale);

  return (
    <I18nProvider locale={locale} messages={messages}>
      <SitePreferencesProvider locale={locale}>
        <div className="flex min-h-screen flex-col bg-background text-foreground">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-foreground focus:shadow-float"
          >
            {copy.skipToContent}
          </a>
          <TopNav locale={locale} />
          <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-6 sm:px-6 sm:py-8">
            {children}
          </main>
          <Footer locale={locale} />
        </div>
      </SitePreferencesProvider>
    </I18nProvider>
  );
}
