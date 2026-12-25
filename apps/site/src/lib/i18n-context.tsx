"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Locale, MessageDictionary } from "@powerrack/catalog";

import { createSiteTranslator, type SiteTranslator } from "./i18n-shared";

const I18nContext = createContext<SiteTranslator | null>(null);

export interface I18nProviderProps {
  readonly locale: Locale;
  readonly messages: MessageDictionary;
  readonly children: ReactNode;
}

/**
 * 单语客户端词典 Provider：由服务端 SiteShell 仅下发当前页面语种的词典对象，
 * 避免客户端公共 JS 静态打包全部 6 语词典与站内长文。
 */
export function I18nProvider({ locale, messages, children }: I18nProviderProps) {
  const translator = useMemo(() => createSiteTranslator(locale, messages), [locale, messages]);
  return <I18nContext value={translator}>{children}</I18nContext>;
}

/**
 * 在客户端组件中获取当前页面的单语翻译器（零跨语种打包体积）。
 */
export function useTranslator(): SiteTranslator {
  const translator = useContext(I18nContext);
  if (translator === null) {
    throw new Error("useTranslator must be used within an I18nProvider (mounted by SiteShell)");
  }
  return translator;
}
