import { describe, expect, it } from "vitest";
import { LOCALES } from "@powerrack/catalog";

import { getShellCopy, stripLocalePrefix, switchLocalePath } from "./i18n-shared";

describe("i18n-shared canonical trailing-slash locale switching & footer copy", () => {
  it("always produces canonical trailing-slash paths with no double slashes across all 6 locales", () => {
    const samplePathnames = [
      "/",
      "",
      "/racks/rogue-rm-4",
      "/racks/rogue-rm-4/",
      "/de",
      "/de/",
      "/de/guides/foo",
      "/de/guides/foo/",
      "/ja/vs/rogue-rm-4-vs-rep-pr-5000-4-post",
      "//zh//attachments//abmat-pivot-pad//",
    ];

    for (const pathname of samplePathnames) {
      for (const targetLocale of LOCALES) {
        const switched = switchLocalePath(pathname, targetLocale);
        expect(switched.startsWith("/")).toBe(true);
        expect(switched.endsWith("/")).toBe(true);
        expect(switched).not.toContain("//");
      }
    }

    expect(switchLocalePath("/racks/rogue-rm-4", "en")).toBe("/racks/rogue-rm-4/");
    expect(switchLocalePath("/racks/rogue-rm-4", "de")).toBe("/de/racks/rogue-rm-4/");
    expect(switchLocalePath("/de/guides/foo", "en")).toBe("/guides/foo/");
    expect(switchLocalePath("/de/guides/foo", "fr")).toBe("/fr/guides/foo/");
    expect(switchLocalePath("/", "en")).toBe("/");
    expect(switchLocalePath("/", "zh")).toBe("/zh/");
    expect(switchLocalePath("/zh", "ja")).toBe("/ja/");
    expect(switchLocalePath("/_not-found", "de")).toBe("/de/");
    expect(switchLocalePath("/_not-found/", "en")).toBe("/");
    expect(switchLocalePath("/404", "zh")).toBe("/zh/");
  });

  it("preserves query suffixes cleanly after trailing slash when stripping locale prefix", () => {
    expect(stripLocalePrefix("/de/compare?items=rogue-rm-4")).toBe("/compare/?items=rogue-rm-4");
    expect(stripLocalePrefix("/racks?eco=true-3x3")).toBe("/racks/?eco=true-3x3");
    expect(switchLocalePath("/de/compare?items=rogue-rm-4", "fr")).toBe("/fr/compare/?items=rogue-rm-4");
  });

  it("provides localized footerGuides and footerCompare labels without 'App' in all 6 locales", () => {
    for (const locale of LOCALES) {
      const copy = getShellCopy(locale);
      expect(copy.footerGuides.trim().length).toBeGreaterThan(0);
      expect(copy.footerCompare.trim().length).toBeGreaterThan(0);
      for (const value of Object.values(copy)) {
        expect(value).not.toMatch(/\bApp\b/);
      }
    }
  });
});
