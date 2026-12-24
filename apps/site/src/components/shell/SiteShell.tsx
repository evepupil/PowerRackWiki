import type { ReactNode } from "react";

import { getShellCopy, type Locale } from "@/lib/i18n";
import { SitePreferencesProvider } from "@/lib/unit-context";

import { Footer } from "./Footer";
import { TopNav } from "./TopNav";

export interface SiteShellProps {
  readonly locale: Locale;
  readonly children: ReactNode;
}

/**
 * 全站公共壳层：组合 SitePreferencesProvider + 无障碍跳链 + 80px 吸顶顶栏 + 1280px 主容器 + 简洁页脚。
 */
export function SiteShell({ locale, children }: SiteShellProps) {
  const copy = getShellCopy(locale);

  return (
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
  );
}
