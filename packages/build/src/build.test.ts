import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import {
  CatalogCoreBundleSchema,
  I18nBundleSchema,
  LOCALES,
  buildCanonicalUrl,
  buildHreflangLinks,
  type Locale,
} from "@powerrack/catalog";
import {
  createSampleCatalogSeed,
  ingestCatalogSubmission,
  inspectImageBuffer,
  openCatalogDatabase,
  upsertImage,
} from "@powerrack/storage";
import {
  buildCloudflareHeadersContent,
  buildMultilingualSitemapXml,
  buildRobotsTxt,
  buildWranglerStaticAssetsConfig,
  escapeCsvCell,
  evaluateIndexNowPlan,
  exportAllStaticAssets,
  exportCatalogBundles,
  exportCatalogImages,
  parseSitemapEntries,
  runDeployPipeline,
  selectChangedSitemapUrls,
  submitIndexNowUrls,
  verifyStaticExportDir,
} from "./index.js";

const WORKSPACE_ROOT = resolve(import.meta.dirname, "../../..");
const CONTENT_DIR = join(WORKSPACE_ROOT, "content");
const SEED_PATH = join(CONTENT_DIR, "seed", "sample-catalog.json");

const tempDirs: string[] = [];

function createTempDir(prefix = "powerrack-build-test-"): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  }
});

function buildHtmlPage(options: {
  readonly siteUrl: string;
  readonly routePath: string;
  readonly locale: Locale;
  readonly bodyHtml: string;
  readonly headExtra?: string;
  readonly overrideHreflangs?: readonly { readonly hreflang: string; readonly href: string }[];
}): string {
  const links = options.overrideHreflangs ?? buildHreflangLinks(options.siteUrl, options.routePath);
  const linkTags = links
    .map((link) => `    <link rel="alternate" hreflang="${link.hreflang}" href="${link.href}" />`)
    .join("\n");

  return [
    "<!doctype html>",
    `<html lang="${options.locale}">`,
    "  <head>",
    '    <meta charset="utf-8" />',
    `    <title>PowerRackWiki ${options.routePath}</title>`,
    linkTags,
    options.headExtra ?? "",
    "  </head>",
    "  <body>",
    options.bodyHtml,
    "  </body>",
    "</html>",
    "",
  ].join("\n");
}

async function writeSyntheticSixLocaleSite(
  outDir: string,
  options?: {
    readonly siteUrl?: string;
    readonly extraRoutes?: readonly string[];
    readonly headersContent?: string;
    readonly compatibilityBodyExtra?: string;
    readonly compatibilityHeadExtra?: string;
    readonly breakHreflangOnLocale?: Locale;
    readonly injectBrokenLinkOnHome?: boolean;
  },
): Promise<void> {
  const siteUrl = options?.siteUrl ?? "https://powerrackwiki.com";
  const routes = ["/", "/compatibility/", "/space-simulator/", ...(options?.extraRoutes ?? [])];

  const writeRel = async (rel: string, content: string): Promise<void> => {
    const full = join(outDir, ...rel.split("/"));
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, content, "utf8");
  };

  const sitemapUrlBlocks: string[] = [];

  for (const routePath of routes) {
    const hreflangLinks = buildHreflangLinks(siteUrl, routePath);
    for (const locale of LOCALES) {
      const canonical = buildCanonicalUrl(siteUrl, locale, routePath);
      const urlPath = new URL(canonical).pathname;
      const htmlRel = urlPath === "/" ? "index.html" : `${urlPath.replace(/^\/|\/$/g, "")}/index.html`;

      const brokenLink =
        options?.injectBrokenLinkOnHome === true && routePath === "/" && locale === "en"
          ? '<a href="/racks/does-not-exist/">Broken Rack</a>'
          : "";

      const toolJsonLd =
        routePath === "/compatibility/" || routePath === "/space-simulator/"
          ? `<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"PowerRackWiki Tool"}</script>`
          : "";

      const overrideHreflangs =
        options?.breakHreflangOnLocale === locale
          ? hreflangLinks.filter((entry) => entry.hreflang !== "de" && entry.hreflang !== "x-default")
          : undefined;

      const bodyHtml = [
        `<main><h1>PowerRackWiki ${routePath}</h1>`,
        '<nav><a href="/">Home</a> <a href="/compatibility/">Compatibility</a> <a href="/space-simulator/">Space Simulator</a></nav>',
        brokenLink,
        routePath === "/compatibility/" ? (options?.compatibilityBodyExtra ?? "") : "",
        "</main>",
      ].join("\n");

      const html = buildHtmlPage({
        siteUrl,
        routePath,
        locale,
        bodyHtml,
        headExtra: `${toolJsonLd}\n${routePath === "/compatibility/" ? (options?.compatibilityHeadExtra ?? "") : ""}`,
        ...(overrideHreflangs !== undefined ? { overrideHreflangs } : {}),
      });

      await writeRel(htmlRel, html);

      sitemapUrlBlocks.push(
        [
          "  <url>",
          `    <loc>${canonical}</loc>`,
          "    <lastmod>2026-12-24</lastmod>",
          ...hreflangLinks.map((h) => `    <xhtml:link rel="alternate" hreflang="${h.hreflang}" href="${h.href}" />`),
          "  </url>",
        ].join("\n"),
      );
    }
  }

  await writeRel("llms.txt", "# PowerRackWiki\n");
  await writeRel("robots.txt", buildRobotsTxt(siteUrl));
  await writeRel("_headers", options?.headersContent ?? buildCloudflareHeadersContent());
  await writeRel(
    "sitemap.xml",
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
      ...sitemapUrlBlocks,
      "</urlset>",
      "",
    ].join("\n"),
  );
}

describe("L4 packages/build static export, open data, sitemap, verify-out & indexnow", () => {
  it("exports validated seed catalog-core, 6 i18n bundles, site-content, GEO/open data, and 6-locale sitemap", async () => {
    const dir = createTempDir();
    const outDataDir = join(dir, "data");
    const outPublicDir = join(dir, "public");

    const result = await exportAllStaticAssets({
      projectRoot: WORKSPACE_ROOT,
      contentDir: CONTENT_DIR,
      seedPath: SEED_PATH,
      outDataDir,
      outPublicDir,
      useSeed: true,
      generatedAt: "2026-12-24T03:00:00.000Z",
    });

    // 1. catalog-core.json schema & derived data
    const coreRaw = JSON.parse(await readFile(join(outDataDir, "catalog-core.json"), "utf8")) as unknown;
    const core = CatalogCoreBundleSchema.parse(coreRaw);
    expect(core.brands.length).toBe(4);
    expect(core.rack_models.length).toBe(6);
    expect(core.attachments.length).toBe(8);
    expect(Object.keys(core.derived.model_percentiles)).toHaveLength(core.rack_models.length);

    // 2. 6 i18n bundles & site-content.json
    for (const locale of LOCALES) {
      const i18nRaw = JSON.parse(await readFile(join(outDataDir, `i18n-${locale}.json`), "utf8")) as unknown;
      const parsed = I18nBundleSchema.parse(i18nRaw);
      expect(parsed.locale).toBe(locale);
      expect(Object.keys(parsed.messages).length).toBeGreaterThan(20);
    }

    const siteContentRaw = JSON.parse(await readFile(join(outDataDir, "site-content.json"), "utf8")) as {
      site: { siteName: string };
      retailers: unknown[];
      curated_vs: unknown[];
      guides: unknown[];
      glossary: unknown[];
    };
    expect(siteContentRaw.site.siteName).toBe("PowerRackWiki");
    expect(siteContentRaw.retailers.length).toBeGreaterThan(0);
    expect(siteContentRaw.curated_vs.length).toBeGreaterThan(0);
    expect(siteContentRaw.guides.length).toBeGreaterThan(0);
    expect(siteContentRaw.glossary.length).toBeGreaterThan(0);

    // 3. Images gracefully 0 when --seed
    expect(result.images.totalImages).toBe(0);
    expect(result.images.exportedCount).toBe(0);

    // 4. GEO & Open Data assets
    const llmsTxt = await readFile(join(outPublicDir, "llms.txt"), "utf8");
    const llmsFullTxt = await readFile(join(outPublicDir, "llms-full.txt"), "utf8");
    expect(llmsTxt).toContain("76.2 x 76.2 mm");
    expect(llmsTxt).toContain("50.8 mm");
    expect(/\bApp\b/i.test(llmsTxt)).toBe(false);
    expect(/\bApp\b/i.test(llmsFullTxt)).toBe(false);
    expect(existsSync(join(outPublicDir, "md", "racks", "rogue-rm-4.md"))).toBe(true);
    expect(existsSync(join(outPublicDir, "md", "attachments", "rogue-monster-sandwich-j-cup.md"))).toBe(true);
    expect(existsSync(join(outPublicDir, "data", "racks.csv"))).toBe(true);
    expect(existsSync(join(outPublicDir, "data", "attachments.csv"))).toBe(true);
    expect(existsSync(join(outPublicDir, "data", "compatibility-overrides.csv"))).toBe(true);
    expect(existsSync(join(outPublicDir, "data", "sources.csv"))).toBe(true);
    expect(existsSync(join(outPublicDir, "data", "power-rack-specs.json"))).toBe(true);
    expect(existsSync(join(outPublicDir, "data", "schema.json"))).toBe(true);

    const robotsTxt = await readFile(join(outPublicDir, "robots.txt"), "utf8");
    expect(robotsTxt).toContain("User-agent: GPTBot");
    expect(robotsTxt).toContain("User-agent: ClaudeBot");
    expect(robotsTxt).toContain("User-agent: PerplexityBot");
    expect(robotsTxt).toContain("Sitemap: https://powerrackwiki.com/sitemap.xml");

    const headersTxt = await readFile(join(outPublicDir, "_headers"), "utf8");
    expect(headersTxt).toContain("workers.dev");
    expect(headersTxt).toContain("X-Robots-Tag: noindex, nofollow");

    // 5. 6-language sitemap with xhtml:link and x-default
    const sitemapXml = await readFile(join(outPublicDir, "sitemap.xml"), "utf8");
    expect(sitemapXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(sitemapXml).toContain('hreflang="x-default"');
    expect(sitemapXml).toContain("https://powerrackwiki.com/de/racks/rogue-rm-4/");
    expect(sitemapXml).toContain("https://powerrackwiki.com/ja/compatibility/");
    expect(result.sitemap.urls.length).toBe(result.sitemap.routeSpecs.length * LOCALES.length);
  });

  it("exports compressed WebP main & thumb images from SQLite and skips unchanged hashes on re-run", async () => {
    const dir = createTempDir();
    const dbPath = join(dir, "test.sqlite");
    const outImagesDir = join(dir, "catalog-images");

    const db = openCatalogDatabase(dbPath);
    try {
      ingestCatalogSubmission(db, createSampleCatalogSeed());
      const pngBuffer = await sharp({
        create: {
          width: 600,
          height: 400,
          channels: 3,
          background: { r: 185, g: 28, b: 28 },
        },
      })
        .png()
        .toBuffer();

      const inspected = await inspectImageBuffer(pngBuffer);
      upsertImage(db, inspected);
    } finally {
      db.close();
    }

    const firstRun = await exportCatalogImages({ dbPath, outImagesDir });
    expect(firstRun.totalImages).toBe(1);
    expect(firstRun.exportedCount).toBe(1);
    expect(firstRun.skippedCount).toBe(0);
    const entry = firstRun.entries[0];
    expect(entry).toBeDefined();
    if (entry !== undefined) {
      expect(existsSync(join(outImagesDir, entry.mainFile))).toBe(true);
      expect(existsSync(join(outImagesDir, entry.thumbFile))).toBe(true);
      const thumbBytes = await readFile(join(outImagesDir, entry.thumbFile));
      const thumbMeta = await sharp(thumbBytes).metadata();
      expect(thumbMeta.format).toBe("webp");
      expect(thumbMeta.width).toBeLessThanOrEqual(400);
    }

    // Second run should skip existing SHA-256 outputs
    const secondRun = await exportCatalogImages({ dbPath, outImagesDir });
    expect(secondRun.totalImages).toBe(1);
    expect(secondRun.exportedCount).toBe(0);
    expect(secondRun.skippedCount).toBe(1);
  });

  it("escapes CSV formula injection cells while preserving numeric values", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("+SUM(A1)")).toBe("'+SUM(A1)");
    expect(escapeCsvCell(-12.5)).toBe("-12.5");
    expect(escapeCsvCell('3"x3", 11-gauge')).toBe('"3""x3"", 11-gauge"');
  });

  it("passes verify-out on valid 6-language static export (ignoring WebApplication in JSON-LD)", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir);

    const report = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.checkedHreflangPages).toBe(18); // 3 routes * 6 locales
    expect(report.checkedToolPages).toBe(12); // 2 tool routes * 6 locales
  });

  it("blocks verify-out when an internal broken link is injected", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir, { injectBrokenLinkOnHome: true });

    const report = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => e.code === "BROKEN_INTERNAL_LINK")).toBe(true);
    expect(report.brokenLinks.some((b) => b.resolvedPath === "/racks/does-not-exist/")).toBe(true);
  });

  it("blocks verify-out when 6-language hreflang symmetry or x-default is broken", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir, { breakHreflangOnLocale: "fr" });

    const report = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => e.code === "HREFLANG_INCOMPLETE")).toBe(true);
    expect(report.errors.some((e) => e.code === "HREFLANG_ASYMMETRIC")).toBe(true);
  });

  it("enforces file count budget warning and hard block thresholds", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir);

    const warnReport = await verifyStaticExportDir(outDir, {
      siteUrl: "https://powerrackwiki.com",
      warnFiles: 10,
      maxFiles: 100,
    });
    expect(warnReport.ok).toBe(true);
    expect(warnReport.warnings.some((w) => w.code === "FILE_COUNT_WARNING")).toBe(true);

    const blockReport = await verifyStaticExportDir(outDir, {
      siteUrl: "https://powerrackwiki.com",
      warnFiles: 5,
      maxFiles: 10,
    });
    expect(blockReport.ok).toBe(false);
    expect(blockReport.errors.some((e) => e.code === "FILE_COUNT_EXCEEDED")).toBe(true);
  });

  it("blocks verify-out when _headers lacks workers.dev noindex or tool page has ads / forbidden word App", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir, {
      headersContent: "/*\n  X-Content-Type-Options: nosniff\n",
      compatibilityHeadExtra: '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>',
      compatibilityBodyExtra: "<p>Try our Power Rack App today!</p>",
    });

    const report = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => e.code === "INVALID_HEADERS")).toBe(true);
    expect(report.errors.some((e) => e.code === "TOOL_PAGE_AD_DETECTED")).toBe(true);
    expect(report.errors.some((e) => e.code === "FORBIDDEN_COPY_APP")).toBe(true);
  });

  it("diffs sitemap entries incrementally and blocks suspected fake bulk lastmod updates", async () => {
    const prevXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      "  <url><loc>https://powerrackwiki.com/</loc><lastmod>2026-12-01</lastmod></url>",
      "  <url><loc>https://powerrackwiki.com/racks/</loc><lastmod>2026-12-01</lastmod></url>",
      "  <url><loc>https://powerrackwiki.com/racks/rogue-rm-4/</loc><lastmod>2026-12-01</lastmod></url>",
      "  <url><loc>https://powerrackwiki.com/racks/rep-pr-5000-4-post/</loc><lastmod>2026-12-01</lastmod></url>",
      "  <url><loc>https://powerrackwiki.com/compatibility/</loc><lastmod>2026-12-01</lastmod></url>",
      "</urlset>",
    ].join("\n");

    const previous = parseSitemapEntries(prevXml);
    expect(previous).toHaveLength(5);

    // Genuine incremental update (1 updated + 1 added, 4 unchanged)
    const genuineCurrent = [
      ...previous.slice(0, 4),
      { url: "https://powerrackwiki.com/compatibility/", lastmod: "2026-12-24" },
      { url: "https://powerrackwiki.com/racks/atx-prx-810/", lastmod: "2026-12-24" },
    ];
    const diff = selectChangedSitemapUrls(previous, genuineCurrent);
    expect(diff.added).toEqual(["https://powerrackwiki.com/racks/atx-prx-810/"]);
    expect(diff.updated).toEqual(["https://powerrackwiki.com/compatibility/"]);
    expect(diff.unchangedCount).toBe(4);

    const genuinePlan = evaluateIndexNowPlan(previous, genuineCurrent);
    expect(genuinePlan.suspectedFakeBulkUpdate).toBe(false);
    expect(genuinePlan.urlsToSubmit).toHaveLength(2);

    // Fake bulk update: all 5 existing URLs bumped uniformly to today with 0 added URLs
    const fakeBulkCurrent = previous.map((entry) => ({ url: entry.url, lastmod: "2026-12-24" }));
    const blockedPlan = evaluateIndexNowPlan(previous, fakeBulkCurrent);
    expect(blockedPlan.suspectedFakeBulkUpdate).toBe(true);
    expect(blockedPlan.blockedReason).toBeDefined();
    expect(blockedPlan.urlsToSubmit).toEqual([]);

    // Dry-run IndexNow never triggers network calls
    let networkCalled = false;
    const dryRunRes = await submitIndexNowUrls({
      siteUrl: "https://powerrackwiki.com",
      indexNowKey: "powerrack-indexnow-test-key",
      urls: genuinePlan.urlsToSubmit,
      dryRun: true,
      fetchImpl: () => {
        networkCalled = true;
        return Promise.resolve(new Response("OK", { status: 200 }));
      },
    });
    expect(networkCalled).toBe(false);
    expect(dryRunRes.dryRun).toBe(true);
    expect(dryRunRes.urlCount).toBe(2);
  });

  it("orchestrates deploy dry-run pipeline cleanly without invoking wrangler deploy", async () => {
    const dir = createTempDir();
    const outDataDir = join(dir, "data");
    const outPublicDir = join(dir, "public");
    const outSiteDir = join(dir, "out");
    let buildInvoked = false;
    let wranglerInvoked = false;

    const result = await runDeployPipeline({
      projectRoot: WORKSPACE_ROOT,
      contentDir: CONTENT_DIR,
      seedPath: SEED_PATH,
      outDataDir,
      outPublicDir,
      outSiteDir,
      useSeed: true,
      dryRun: true,
      runBuild: async () => {
        buildInvoked = true;
        await writeSyntheticSixLocaleSite(outSiteDir);
      },
      runWranglerDeploy: () => {
        wranglerInvoked = true;
      },
      log: () => {
        // Silence logs during test
      },
    });

    expect(buildInvoked).toBe(true);
    expect(wranglerInvoked).toBe(false);
    expect(result.ok).toBe(true);
    expect(result.dryRun).toBe(true);
    expect(result.deployed).toBe(false);

    const wranglerCfg = buildWranglerStaticAssetsConfig({ workerName: "powerrack-wiki" });
    expect(wranglerCfg.assets.directory).toBe("./apps/site/out");
    expect(wranglerCfg.assets.html_handling).toBe("auto-trailing-slash");

    // Verify sitemap builder directly with exported bundle
    const catalogOnly = await exportCatalogBundles({
      projectRoot: WORKSPACE_ROOT,
      contentDir: CONTENT_DIR,
      seedPath: SEED_PATH,
      outDataDir,
      useSeed: true,
    });
    const sitemap = buildMultilingualSitemapXml({
      bundle: catalogOnly.bundle,
      siteContent: catalogOnly.siteContent,
    });
    expect(sitemap.routeSpecs.some((r) => r.routePath === "/countries/us/")).toBe(true);
    expect(sitemap.routeSpecs.some((r) => r.routePath === "/vs/rogue-rm-4-vs-rep-pr-5000-4-post/")).toBe(true);
  });
});
