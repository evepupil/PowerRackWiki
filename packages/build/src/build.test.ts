import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import {
  BrandMarkMetaSchema,
  CatalogCoreBundleSchema,
  I18nBundleSchema,
  LOCALES,
  ProductImageMetaSchema,
  buildCanonicalUrl,
  buildHreflangLinks,
  type Locale,
} from "@powerrack/catalog";
import {
  createSampleCatalogSeed,
  ingestCatalogSubmission,
  inspectBrandMarkBuffer,
  inspectImageBuffer,
  openCatalogDatabase,
  updateAttachmentImage,
  updateRackModelImage,
  upsertBrandMark,
  upsertImage,
} from "@powerrack/storage";
import {
  MAIN_IMAGE_MAX_PX,
  buildCloudflareHeadersContent,
  buildFiveGramSet,
  buildMultilingualSitemapXml,
  buildRobotsTxt,
  buildWranglerStaticAssetsConfig,
  computeJaccardSimilarity,
  deriveDefaultIndexNowKey,
  escapeCsvCell,
  evaluateImageCoverageGate,
  evaluateIndexNowPlan,
  exportAllStaticAssets,
  exportBrandMarks,
  exportCatalogBundles,
  exportCatalogImages,
  fetchSitemapEntries,
  getLocaleSitemapFilename,
  markTone,
  parseSitemapEntries,
  parseSitemapIndexLocs,
  readLocalSitemapEntries,
  resolveIndexNowKey,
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
  readonly title?: string;
  readonly description?: string;
  readonly headExtra?: string;
  readonly overrideHreflangs?: readonly { readonly hreflang: string; readonly href: string }[];
}): string {
  const links = options.overrideHreflangs ?? buildHreflangLinks(options.siteUrl, options.routePath);
  const linkTags = links
    .map((link) => `    <link rel="alternate" hreflang="${link.hreflang}" href="${link.href}" />`)
    .join("\n");
  const title = options.title ?? `PowerRackWiki [${options.locale}] ${options.routePath}`;
  const description =
    options.description ?? `Verified structural power rack specs for ${options.routePath} (${options.locale} edition).`;

  return [
    "<!doctype html>",
    `<html lang="${options.locale}">`,
    "  <head>",
    '    <meta charset="utf-8" />',
    `    <title>${title}</title>`,
    `    <meta name="description" content="${description}" />`,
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

  const shardBlocksByLocale = new Map<Locale, string[]>(LOCALES.map((locale) => [locale, []]));

  for (const routePath of routes) {
    const hreflangLinks = buildHreflangLinks(siteUrl, routePath);
    for (const locale of LOCALES) {
      const canonical = buildCanonicalUrl(siteUrl, locale, routePath);
      const urlPath = new URL(canonical).pathname;
      const htmlRel = urlPath === "/" ? "index.html" : `${urlPath.replace(/^\/|\/$/g, "")}/index.html`;
      const localePrefix = locale === "en" ? "" : `/${locale}`;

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

      const localeSwitcherLinks = LOCALES.map((targetLocale) => {
        const targetHref = targetLocale === "en" ? "/" : `/${targetLocale}/`;
        return `<a href="${targetHref}">${targetLocale}</a>`;
      }).join(" ");

      const routeNavLinks = routes
        .map((navRoute) => {
          const navHref = navRoute === "/" ? `${localePrefix}/` : `${localePrefix}${navRoute}`;
          return `<a href="${navHref}">${navRoute}</a>`;
        })
        .join(" ");

      const bodyHtml = [
        `<header><nav>${localeSwitcherLinks}</nav></header>`,
        `<main><h1>PowerRackWiki ${locale} ${routePath}</h1>`,
        `<nav>${routeNavLinks}</nav>`,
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

      shardBlocksByLocale
        .get(locale)
        ?.push(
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

  const indexBlocks: string[] = [];
  for (const locale of LOCALES) {
    const filename = getLocaleSitemapFilename(locale);
    const blocks = shardBlocksByLocale.get(locale) ?? [];
    await writeRel(
      filename,
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        ...blocks,
        "</urlset>",
        "",
      ].join("\n"),
    );
    indexBlocks.push(
      [
        "  <sitemap>",
        `    <loc>${siteUrl}/${filename}</loc>`,
        "    <lastmod>2026-12-24</lastmod>",
        "  </sitemap>",
      ].join("\n"),
    );
  }

  await writeRel(
    "sitemap.xml",
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...indexBlocks,
      "</sitemapindex>",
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
    expect(existsSync(join(outPublicDir, "data", "search-index.json"))).toBe(true);
    expect(existsSync(join(outDataDir, "retailers.json"))).toBe(true);
    expect(existsSync(join(outDataDir, "content-de.json"))).toBe(true);

    const searchIndexRaw = JSON.parse(await readFile(join(outPublicDir, "data", "search-index.json"), "utf8")) as {
      brands: unknown[];
      racks: unknown[];
      attachments: unknown[];
    };
    expect(searchIndexRaw.brands.length).toBe(4);
    expect(searchIndexRaw.racks.length).toBe(6);
    expect(searchIndexRaw.attachments.length).toBe(8);

    const robotsTxt = await readFile(join(outPublicDir, "robots.txt"), "utf8");
    expect(robotsTxt).toContain("User-agent: GPTBot");
    expect(robotsTxt).toContain("User-agent: ClaudeBot");
    expect(robotsTxt).toContain("User-agent: PerplexityBot");
    expect(robotsTxt).toContain("Sitemap: https://powerrackwiki.com/sitemap.xml");

    const headersTxt = await readFile(join(outPublicDir, "_headers"), "utf8");
    expect(headersTxt).toContain("workers.dev");
    expect(headersTxt).toContain("X-Robots-Tag: noindex, nofollow");
    expect(headersTxt).toContain("/brand-marks/*");

    // 4b. Deterministic 32-hex IndexNow verification file always written with exact key content
    const expectedIndexNowKey = deriveDefaultIndexNowKey("https://powerrackwiki.com");
    expect(expectedIndexNowKey).toMatch(/^[0-9a-f]{32}$/);
    expect(resolveIndexNowKey("https://powerrackwiki.com")).toBe(expectedIndexNowKey);
    expect(result.openData.indexNowKeyFile).toBe(`${expectedIndexNowKey}.txt`);
    expect(await readFile(join(outPublicDir, `${expectedIndexNowKey}.txt`), "utf8")).toBe(expectedIndexNowKey);

    // 5. Sharded 6-language sitemap index + per-locale urlset shards with xhtml:link and x-default
    const sitemapIndexXml = await readFile(join(outPublicDir, "sitemap.xml"), "utf8");
    expect(sitemapIndexXml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(result.sitemap.xml).toBe(result.sitemap.indexXml);
    expect(result.sitemap.writtenFiles).toEqual([
      "sitemap.xml",
      "sitemap-en.xml",
      "sitemap-de.xml",
      "sitemap-fr.xml",
      "sitemap-es.xml",
      "sitemap-ja.xml",
      "sitemap-zh.xml",
    ]);

    const indexLocs = parseSitemapIndexLocs(sitemapIndexXml);
    expect(indexLocs).toEqual(LOCALES.map((locale) => `https://powerrackwiki.com/sitemap-${locale}.xml`));

    for (const locale of LOCALES) {
      const shardFilename = getLocaleSitemapFilename(locale);
      const shardPath = join(outPublicDir, shardFilename);
      expect(existsSync(shardPath)).toBe(true);
      const shardXml = await readFile(shardPath, "utf8");
      expect(shardXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
      expect(shardXml).toContain('hreflang="x-default"');
      const shardEntries = parseSitemapEntries(shardXml);
      expect(shardEntries).toHaveLength(result.sitemap.routeSpecs.length);
      expect(result.sitemap.localeSitemaps[locale].filename).toBe(shardFilename);
      expect(result.sitemap.localeSitemaps[locale].entries).toHaveLength(result.sitemap.routeSpecs.length);
      expect(result.sitemap.localeSitemaps[locale].lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }

    const deShardXml = await readFile(join(outPublicDir, "sitemap-de.xml"), "utf8");
    const jaShardXml = await readFile(join(outPublicDir, "sitemap-ja.xml"), "utf8");
    expect(deShardXml).toContain("<loc>https://powerrackwiki.com/de/racks/rogue-rm-4/</loc>");
    expect(jaShardXml).toContain("<loc>https://powerrackwiki.com/ja/compatibility/</loc>");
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

  it("blocks verify-out when a tool page JS chunk leaks affiliate/commerce data or any artifact leaks local paths", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir, {
      compatibilityHeadExtra: '<script src="/_next/static/chunks/compat-chunk.js"></script>',
    });
    await mkdir(join(outDir, "_next", "static", "chunks"), { recursive: true });
    await writeFile(
      join(outDir, "_next", "static", "chunks", "compat-chunk.js"),
      'const cfg = { affiliate_tag: "prw-20", host: "amazon.de" };',
      "utf8",
    );
    await writeFile(join(outDir, "llms.txt"), "# PowerRackWiki\nDebug: C:\\code\\PowerRackWiki\\secret.ts\n", "utf8");

    const report = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => e.code === "TOOL_PAGE_COMMERCE_CHUNK_LEAK")).toBe(true);
    expect(report.errors.some((e) => e.code === "LOCAL_PATH_LEAKED")).toBe(true);
  });

  it("injects build-time affiliate tags via env overrides cleanly without mutating source files", async () => {
    const dir = createTempDir();
    const outDataDir = join(dir, "data");
    const res = await exportCatalogBundles({
      projectRoot: WORKSPACE_ROOT,
      contentDir: CONTENT_DIR,
      seedPath: SEED_PATH,
      outDataDir,
      useSeed: true,
      affiliateEnv: {
        POWERRACK_AFFILIATE_TAGS_JSON: '{"rogue-us":"prw-env-na"}',
        AFFILIATE_TAG_AMAZON_ES: "prw-es-21",
      },
    });
    expect(res.siteContent.retailers.find((r) => r.id === "rogue-us")?.affiliate_tag).toBe("prw-env-na");
    expect(res.siteContent.retailers.find((r) => r.id === "amazon-es")?.affiliate_tag).toBe("prw-es-21");
    expect(res.writtenFiles).toContain("retailers.json");
    expect(res.writtenFiles).toContain("content-de.json");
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
    expect(wranglerCfg.routes).toEqual([{ pattern: "powerrackwiki.com", custom_domain: true }]);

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

  it("extracts opaque background hex & transparent trim metadata, respects 960px max, and computes markTone", async () => {
    const dir = createTempDir();
    const dbPath = join(dir, "media.sqlite");
    const outImagesDir = join(dir, "catalog-images");
    const outBrandMarksDir = join(dir, "brand-marks");

    // 1. Opaque 1200x800 image with #f2f4f6 studio background
    const opaquePng = await sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 3,
        background: { r: 0xf2, g: 0xf4, b: 0xf6 },
      },
    })
      .png()
      .toBuffer();

    // 2. Transparent 400x400 image with a centered 120x80 red product box
    const redBox = await sharp({
      create: { width: 120, height: 80, channels: 4, background: { r: 185, g: 28, b: 28, alpha: 1 } },
    })
      .png()
      .toBuffer();
    const transparentPng = await sharp({
      create: { width: 400, height: 400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: redBox, left: 140, top: 160 }])
      .png()
      .toBuffer();

    // 3. Dark SVG logo & light (white) PNG icon
    const darkSvgLogo = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80"><rect x="20" y="15" width="260" height="50" fill="#181818"/></svg>',
      "utf8",
    );
    const whiteSquare = await sharp({
      create: { width: 80, height: 80, channels: 4, background: { r: 250, g: 250, b: 250, alpha: 1 } },
    })
      .png()
      .toBuffer();
    const lightPngIcon = await sharp({
      create: { width: 120, height: 120, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: whiteSquare, left: 20, top: 20 }])
      .png()
      .toBuffer();

    const inspectedOpaque = await inspectImageBuffer(opaquePng);
    const inspectedTransparent = await inspectImageBuffer(transparentPng);
    const inspectedLogo = await inspectBrandMarkBuffer(darkSvgLogo, "logo.svg");
    const inspectedIcon = await inspectBrandMarkBuffer(lightPngIcon, "icon.png");

    const db = openCatalogDatabase(dbPath);
    try {
      ingestCatalogSubmission(db, createSampleCatalogSeed());
      upsertImage(db, inspectedOpaque);
      upsertImage(db, inspectedTransparent);
      upsertBrandMark(db, { brandSlug: "rogue-fitness", role: "logo", ...inspectedLogo });
      upsertBrandMark(db, { brandSlug: "rogue-fitness", role: "icon", ...inspectedIcon });
    } finally {
      db.close();
    }

    expect(MAIN_IMAGE_MAX_PX).toBe(960);

    const imgRes = await exportCatalogImages({ dbPath, outImagesDir });
    expect(imgRes.totalImages).toBe(2);
    const opaqueMeta = imgRes.metaBySha256.get(inspectedOpaque.sha256);
    expect(opaqueMeta).toBeDefined();
    expect(opaqueMeta?.opaque).toBe(true);
    expect(opaqueMeta?.background).toBe("#f2f4f6");
    expect(opaqueMeta?.width).toBe(960);
    expect(opaqueMeta?.height).toBe(640);

    const transMeta = imgRes.metaBySha256.get(inspectedTransparent.sha256);
    expect(transMeta).toBeDefined();
    expect(transMeta?.opaque).toBe(false);
    expect(transMeta?.background).toBeNull();
    expect(transMeta?.width).toBe(120);
    expect(transMeta?.height).toBe(80);

    // Cached second run still populates metaBySha256 completely
    const cachedRes = await exportCatalogImages({ dbPath, outImagesDir });
    expect(cachedRes.skippedCount).toBe(2);
    expect(cachedRes.metaBySha256.get(inspectedOpaque.sha256)?.background).toBe("#f2f4f6");
    expect(cachedRes.metaBySha256.get(inspectedTransparent.sha256)?.opaque).toBe(false);

    // Brand marks export + markTone dark/light detection
    const marksRes = await exportBrandMarks({ dbPath, outBrandMarksDir });
    expect(marksRes.totalMarks).toBe(2);
    const rogueMarks = marksRes.marksByBrand.get("rogue-fitness");
    expect(rogueMarks?.logo).toBeDefined();
    expect(rogueMarks?.icon).toBeDefined();
    expect(BrandMarkMetaSchema.parse(rogueMarks?.logo).tone).toBe("dark");
    expect(BrandMarkMetaSchema.parse(rogueMarks?.icon).tone).toBe("light");
    expect(rogueMarks?.icon?.width).toBe(256);
    expect(rogueMarks?.icon?.height).toBe(256);
    expect(existsSync(join(outBrandMarksDir, "rogue-fitness-logo.webp"))).toBe(true);
    expect(existsSync(join(outBrandMarksDir, "rogue-fitness-icon.webp"))).toBe(true);

    // Direct markTone unit assertions (transparent pixels ignored; white-text + dark-accent transparent logos detected as light)
    expect(markTone(new Uint8Array([0, 0, 0, 0, 255, 255, 255, 255]))).toBe("light");
    expect(markTone(new Uint8Array([255, 255, 255, 0, 20, 20, 20, 255]))).toBe("dark");
    expect(markTone(new Uint8Array([255, 255, 255, 0]))).toBe("dark");

    // Multi-color transparent logo: 50% transparent canvas, 70% white text + 30% dark emblem (mean < 0.8, still light!)
    const whiteTextDarkAccent = new Uint8Array(20 * 4);
    for (let i = 0; i < 10; i += 1) {
      whiteTextDarkAccent.set([0, 0, 0, 0], i * 4); // 50% transparent background
    }
    for (let i = 10; i < 17; i += 1) {
      whiteTextDarkAccent.set([255, 255, 255, 255], i * 4); // 70% of opaque is pure white
    }
    for (let i = 17; i < 20; i += 1) {
      whiteTextDarkAccent.set([20, 20, 20, 255], i * 4); // 30% of opaque is dark accent
    }
    expect(markTone(whiteTextDarkAccent)).toBe("light");

    // Multi-color transparent icon: 60% transparent canvas, 60% white + 40% crimson accent -> light
    const whiteRedIcon = new Uint8Array(25 * 4);
    for (let i = 0; i < 15; i += 1) {
      whiteRedIcon.set([0, 0, 0, 0], i * 4);
    }
    for (let i = 15; i < 21; i += 1) {
      whiteRedIcon.set([255, 255, 255, 255], i * 4);
    }
    for (let i = 21; i < 25; i += 1) {
      whiteRedIcon.set([185, 28, 28, 255], i * 4);
    }
    expect(markTone(whiteRedIcon)).toBe("light");

    // Solid opaque square dark badge with white lettering (0% transparent, 25% white) -> dark
    const solidSquareBadge = new Uint8Array(20 * 4);
    for (let i = 0; i < 15; i += 1) {
      solidSquareBadge.set([10, 10, 10, 255], i * 4);
    }
    for (let i = 15; i < 20; i += 1) {
      solidSquareBadge.set([255, 255, 255, 255], i * 4);
    }
    expect(markTone(solidSquareBadge)).toBe("dark");

    // Dark-ringed circular badge on transparent canvas (20% transparent, 40% white interior / 60% black ring) -> dark
    const darkRingBadge = new Uint8Array(20 * 4);
    for (let i = 0; i < 4; i += 1) {
      darkRingBadge.set([0, 0, 0, 0], i * 4);
    }
    for (let i = 4; i < 14; i += 1) {
      darkRingBadge.set([15, 15, 15, 255], i * 4);
    }
    for (let i = 14; i < 20; i += 1) {
      darkRingBadge.set([255, 255, 255, 255], i * 4);
    }
    expect(markTone(darkRingBadge)).toBe("dark");
  });

  it("enforces hard real-image coverage gate on non-seed exports and verifies media assets in verify-out", async () => {
    const dir = createTempDir();
    const dbPath = join(dir, "coverage.sqlite");
    const outDataDir = join(dir, "data");
    const outPublicDir = join(dir, "public");
    const outSiteDir = join(dir, "out");

    const seed = createSampleCatalogSeed();
    const studioPng = await sharp({
      create: { width: 400, height: 400, channels: 3, background: { r: 245, g: 245, b: 245 } },
    })
      .png()
      .toBuffer();
    const inspectedImg = await inspectImageBuffer(studioPng);
    const svgMark = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#222"/></svg>',
      "utf8",
    );
    const inspectedMark = await inspectBrandMarkBuffer(svgMark, "logo.svg");

    // 1. Ingest seed WITHOUT images/marks -> non-seed export MUST fail coverage gate
    const db = openCatalogDatabase(dbPath);
    try {
      ingestCatalogSubmission(db, seed);
    } finally {
      db.close();
    }

    await expect(
      exportAllStaticAssets({
        projectRoot: WORKSPACE_ROOT,
        contentDir: CONTENT_DIR,
        dbPath,
        outDataDir,
        outPublicDir,
        useSeed: false,
      }),
    ).rejects.toThrow(/Real-image coverage gate failed/);

    // 2. Populate all racks, attachments, and brand marks -> export MUST succeed with full image_meta
    const db2 = openCatalogDatabase(dbPath);
    try {
      upsertImage(db2, inspectedImg);
      for (const brand of seed.brands) {
        upsertBrandMark(db2, { brandSlug: brand.slug, role: "logo", ...inspectedMark });
      }
      for (const model of seed.rack_models) {
        updateRackModelImage(db2, {
          slug: model.slug,
          imageSha256: inspectedImg.sha256,
          imagePublicPath: `/catalog-images/${inspectedImg.sha256}.webp`,
          imageAlt: `${model.brand_slug} ${model.name}`,
        });
      }
      for (const att of seed.attachments) {
        updateAttachmentImage(db2, {
          slug: att.slug,
          imageSha256: inspectedImg.sha256,
          imagePublicPath: `/catalog-images/${inspectedImg.sha256}.webp`,
          imageAlt: `${att.brand_slug} ${att.name}`,
        });
      }
    } finally {
      db2.close();
    }

    const exported = await exportAllStaticAssets({
      projectRoot: WORKSPACE_ROOT,
      contentDir: CONTENT_DIR,
      dbPath,
      outDataDir,
      outPublicDir,
      useSeed: false,
      generatedAt: "2026-12-24T04:00:00.000Z",
    });

    expect(exported.catalog.imageCoverage.ok).toBe(true);
    expect(exported.catalog.imageCoverage.currentRackCoverage).toBe(1);
    expect(exported.catalog.imageCoverage.currentAttachmentCoverage).toBe(1);
    expect(exported.brandMarks.exportedCount).toBe(seed.brands.length);

    const firstRack = exported.catalog.bundle.rack_models[0];
    expect(firstRack?.image_meta).toBeDefined();
    expect(ProductImageMetaSchema.parse(firstRack?.image_meta).background).toBe("#f5f5f5");
    expect(exported.catalog.bundle.brands.every((b) => b.logo_mark?.src.startsWith("/brand-marks/"))).toBe(true);

    // 3. Removing 1 Shopify rack image triggers Shopify 100% gate listing exact missing slug
    const brokenBundle = {
      ...exported.catalog.bundle,
      rack_models: exported.catalog.bundle.rack_models.map((m) =>
        m.brand_slug === "rep-fitness" ? { ...m, image_meta: null } : m,
      ),
    };
    const brokenGate = evaluateImageCoverageGate(brokenBundle);
    expect(brokenGate.ok).toBe(false);
    expect(brokenGate.missingShopifyRackSlugs["rep-fitness"]?.length).toBeGreaterThan(0);

    // 4. verify-out detects missing referenced catalog-images/*.webp & brand-marks/*.webp
    await writeSyntheticSixLocaleSite(outSiteDir);
    const catalogCorePath = join(outDataDir, "catalog-core.json");
    const missingMediaReport = await verifyStaticExportDir(outSiteDir, {
      siteUrl: "https://powerrackwiki.com",
      catalogCorePath,
    });
    expect(missingMediaReport.ok).toBe(false);
    expect(missingMediaReport.errors.some((e) => e.code === "MISSING_CATALOG_MEDIA_ASSET")).toBe(true);

    // Copy exported media into outSiteDir -> verify-out passes!
    await mkdir(join(outSiteDir, "catalog-images"), { recursive: true });
    await mkdir(join(outSiteDir, "brand-marks"), { recursive: true });
    const mainFile = `${inspectedImg.sha256}.webp`;
    const thumbFile = `${inspectedImg.sha256}-thumb.webp`;
    await writeFile(
      join(outSiteDir, "catalog-images", mainFile),
      await readFile(join(outPublicDir, "catalog-images", mainFile)),
    );
    await writeFile(
      join(outSiteDir, "catalog-images", thumbFile),
      await readFile(join(outPublicDir, "catalog-images", thumbFile)),
    );
    for (const brand of seed.brands) {
      const markFile = `${brand.slug}-logo.webp`;
      await writeFile(
        join(outSiteDir, "brand-marks", markFile),
        await readFile(join(outPublicDir, "brand-marks", markFile)),
      );
    }

    const okMediaReport = await verifyStaticExportDir(outSiteDir, {
      siteUrl: "https://powerrackwiki.com",
      catalogCorePath,
    });
    expect(okMediaReport.ok).toBe(true);
    expect(okMediaReport.errors).toEqual([]);
  });

  it("deduplicates brand prefix in exported image_alt via formatBrandProductName (eliminates AbMat AbMat)", async () => {
    const dir = createTempDir();
    const dbPath = join(dir, "abmat.sqlite");
    const outDataDir = join(dir, "data");
    const outImagesDir = join(dir, "catalog-images");

    const seed = createSampleCatalogSeed();
    const firstAtt = seed.attachments[0];
    const firstBrand = seed.brands[0];
    expect(firstAtt).toBeDefined();
    expect(firstBrand).toBeDefined();
    if (firstAtt === undefined || firstBrand === undefined) {
      return;
    }
    const customSeed = {
      ...seed,
      brands: [
        ...seed.brands,
        {
          ...firstBrand,
          slug: "abmat",
          name: "AbMat",
          ingest_mode: "manual_verified" as const,
        },
      ],
      attachments: [
        ...seed.attachments,
        {
          ...firstAtt,
          slug: "abmat-pivot-pad",
          brand_slug: "abmat",
          name: "AbMat Pivot Pad",
          image_alt: null,
        },
      ],
    };

    const pngBuffer = await sharp({
      create: { width: 320, height: 320, channels: 3, background: { r: 240, g: 240, b: 240 } },
    })
      .png()
      .toBuffer();
    const inspectedImg = await inspectImageBuffer(pngBuffer);

    const db = openCatalogDatabase(dbPath);
    try {
      ingestCatalogSubmission(db, customSeed);
      upsertImage(db, inspectedImg);
      updateAttachmentImage(db, {
        slug: "abmat-pivot-pad",
        imageSha256: inspectedImg.sha256,
        imagePublicPath: `/catalog-images/${inspectedImg.sha256}.webp`,
        imageAlt: null,
      });
    } finally {
      db.close();
    }

    const images = await exportCatalogImages({ dbPath, outImagesDir });
    const exported = await exportCatalogBundles({
      projectRoot: WORKSPACE_ROOT,
      contentDir: CONTENT_DIR,
      dbPath,
      outDataDir,
      useSeed: false,
      enforceImageCoverage: false,
      imageMetaBySha256: images.metaBySha256,
    });

    const abmatAtt = exported.bundle.attachments.find((a) => a.slug === "abmat-pivot-pad");
    expect(abmatAtt?.image_alt).toBe("AbMat Pivot Pad");
    expect(abmatAtt?.image_meta?.alt).toBe("AbMat Pivot Pad");
  });

  it("expands <sitemapindex> in fetchSitemapEntries, readLocalSitemapEntries, and skipExport deploy pipeline", async () => {
    const dir = createTempDir();
    const outSiteDir = join(dir, "out");
    await writeSyntheticSixLocaleSite(outSiteDir);

    // 1. Local <sitemapindex> expansion reads all 6 shards (3 routes * 6 locales = 18 entries)
    const localEntries = await readLocalSitemapEntries(join(outSiteDir, "sitemap.xml"));
    expect(localEntries).toHaveLength(18);
    expect(localEntries.some((e) => e.url === "https://powerrackwiki.com/de/compatibility/")).toBe(true);
    expect(localEntries.some((e) => e.url === "https://powerrackwiki.com/zh/space-simulator/")).toBe(true);

    // 2. Remote fetchSitemapEntries expands <sitemapindex> concurrently across child shards
    const liveShardEn = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      "  <url><loc>https://powerrackwiki.com/</loc><lastmod>2026-12-01</lastmod></url>",
      "</urlset>",
    ].join("\n");
    const liveShardDe = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      "  <url><loc>https://powerrackwiki.com/de/</loc><lastmod>2026-12-24</lastmod></url>",
      "</urlset>",
    ].join("\n");
    const liveIndex = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      "  <sitemap><loc>https://powerrackwiki.com/sitemap-en.xml</loc><lastmod>2026-12-01</lastmod></sitemap>",
      "  <sitemap><loc>https://powerrackwiki.com/sitemap-de.xml</loc><lastmod>2026-12-24</lastmod></sitemap>",
      "</sitemapindex>",
    ].join("\n");

    const mockFetch: typeof fetch = (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url === "https://powerrackwiki.com/sitemap.xml") {
        return Promise.resolve(new Response(liveIndex, { status: 200 }));
      }
      if (url === "https://powerrackwiki.com/sitemap-en.xml") {
        return Promise.resolve(new Response(liveShardEn, { status: 200 }));
      }
      if (url === "https://powerrackwiki.com/sitemap-de.xml") {
        return Promise.resolve(new Response(liveShardDe, { status: 200 }));
      }
      return Promise.resolve(new Response("Not Found", { status: 404 }));
    };

    const remoteEntries = await fetchSitemapEntries("https://powerrackwiki.com/sitemap.xml", {
      fetchImpl: mockFetch,
    });
    expect(remoteEntries).toEqual([
      { url: "https://powerrackwiki.com/", lastmod: "2026-12-01" },
      { url: "https://powerrackwiki.com/de/", lastmod: "2026-12-24" },
    ]);

    // 3. skipExport deploy dry-run expands local <sitemapindex> and diffs against remote <sitemapindex>
    const deployRes = await runDeployPipeline({
      projectRoot: WORKSPACE_ROOT,
      contentDir: CONTENT_DIR,
      outSiteDir,
      skipExport: true,
      skipBuild: true,
      dryRun: true,
      indexNowKey: "powerrack-indexnow-test-key",
      fetchImpl: mockFetch,
      log: () => {
        // Silence logs during test
      },
    });

    expect(deployRes.ok).toBe(true);
    expect(deployRes.indexNowPlan?.updated).toEqual(["https://powerrackwiki.com/"]);
    expect(deployRes.indexNowPlan?.added.length).toBe(16);
    expect(deployRes.indexNowPlan?.unchangedCount).toBe(1);
    expect(deployRes.indexNowResult?.dryRun).toBe(true);
  });

  it("blocks verify-out when sitemap.xml is not a <sitemapindex>, misses a locale shard, or a shard has a broken <loc>", async () => {
    // Case A: flat <urlset> instead of <sitemapindex>
    const outDirFlat = createTempDir();
    await writeSyntheticSixLocaleSite(outDirFlat);
    await writeFile(
      join(outDirFlat, "sitemap.xml"),
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://powerrackwiki.com/</loc></url></urlset>',
      "utf8",
    );
    const flatReport = await verifyStaticExportDir(outDirFlat, { siteUrl: "https://powerrackwiki.com" });
    expect(flatReport.ok).toBe(false);
    expect(flatReport.errors.some((e) => e.code === "SITEMAP_INVALID_INDEX")).toBe(true);

    // Case B: <sitemapindex> missing sitemap-zh.xml reference & broken loc inside sitemap-de.xml
    const outDirBrokenShard = createTempDir();
    await writeSyntheticSixLocaleSite(outDirBrokenShard);
    const indexXml = await readFile(join(outDirBrokenShard, "sitemap.xml"), "utf8");
    await writeFile(
      join(outDirBrokenShard, "sitemap.xml"),
      indexXml.replace(/<sitemap>(?:(?!<\/sitemap>)[\s\S])*?sitemap-zh\.xml[\s\S]*?<\/sitemap>/, ""),
      "utf8",
    );
    const deXml = await readFile(join(outDirBrokenShard, "sitemap-de.xml"), "utf8");
    await writeFile(
      join(outDirBrokenShard, "sitemap-de.xml"),
      deXml.replace("</urlset>", "  <url><loc>https://powerrackwiki.com/de/racks/missing-rack/</loc></url>\n</urlset>"),
      "utf8",
    );
    const brokenShardReport = await verifyStaticExportDir(outDirBrokenShard, { siteUrl: "https://powerrackwiki.com" });
    expect(brokenShardReport.ok).toBe(false);
    expect(brokenShardReport.errors.some((e) => e.code === "SITEMAP_INVALID_INDEX")).toBe(true);
    expect(
      brokenShardReport.errors.some((e) => e.code === "SITEMAP_BROKEN_LOC" && e.filePath === "sitemap-de.xml"),
    ).toBe(true);
  });

  it("enforces static <a href> BFS crawl graph (0 orphans, depth <= 4) and canonical trailing slash links", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir);

    // Add 404.html & noindex page -> should NOT be flagged as orphans
    await writeFile(
      join(outDir, "404.html"),
      '<!doctype html><html><head><title>404 Not Found</title></head><body><main><h1>404</h1><a href="/">Home</a></main></body></html>',
      "utf8",
    );
    await mkdir(join(outDir, "preview-draft"), { recursive: true });
    await writeFile(
      join(outDir, "preview-draft", "index.html"),
      '<!doctype html><html><head><title>Draft</title><meta name="robots" content="noindex, nofollow" /></head><body><main><h1>Draft</h1></main></body></html>',
      "utf8",
    );

    const cleanReport = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(cleanReport.ok).toBe(true);
    expect(cleanReport.orphanPagesCount).toBe(0);
    expect(cleanReport.maxCrawlDepthObserved).toBeLessThanOrEqual(4);
    expect(cleanReport.nonCanonicalTrailingSlashCount).toBe(0);

    // 1. Inject an orphan indexable page (unlinked from anywhere)
    await mkdir(join(outDir, "orphan-page"), { recursive: true });
    await writeFile(
      join(outDir, "orphan-page", "index.html"),
      buildHtmlPage({
        siteUrl: "https://powerrackwiki.com",
        routePath: "/orphan-page/",
        locale: "en",
        bodyHtml: "<main><h1>Orphan Page</h1></main>",
      }),
      "utf8",
    );

    const orphanReport = await verifyStaticExportDir(outDir, {
      siteUrl: "https://powerrackwiki.com",
      checkHreflang: false,
    });
    expect(orphanReport.ok).toBe(false);
    expect(orphanReport.orphanPagesCount).toBe(1);
    expect(orphanReport.errors.some((e) => e.code === "ORPHAN_PAGE" && e.targetUrl === "/orphan-page/")).toBe(true);

    // 2. Build a 5-hop chain from / -> /d1/ -> /d2/ -> /d3/ -> /d4/ -> /d5/ (depth 5 > maxCrawlDepth 4)
    const outDirDepth = createTempDir();
    await writeSyntheticSixLocaleSite(outDirDepth);
    const homeHtml = await readFile(join(outDirDepth, "index.html"), "utf8");
    // Also inject static resource link (allowed without slash) + script string containing non-slash href (must be ignored)
    await writeFile(join(outDirDepth, "data-sample.csv"), "a,b\n1,2\n", "utf8");
    await writeFile(
      join(outDirDepth, "index.html"),
      homeHtml.replace(
        "</main>",
        '<a href="/d1/">D1</a> <a href="/data-sample.csv">CSV</a><script>const x = "<a href=\\"/no-slash-in-script\\">x</a>";</script></main>',
      ),
      "utf8",
    );

    const chain = ["d1", "d2", "d3", "d4", "d5"] as const;
    for (let i = 0; i < chain.length; i += 1) {
      const slug = chain[i];
      if (slug === undefined) {
        continue;
      }
      const next = chain[i + 1];
      await mkdir(join(outDirDepth, slug), { recursive: true });
      await writeFile(
        join(outDirDepth, slug, "index.html"),
        buildHtmlPage({
          siteUrl: "https://powerrackwiki.com",
          routePath: `/${slug}/`,
          locale: "en",
          bodyHtml: `<main><h1>Depth ${String(i + 1)}</h1>${next !== undefined ? `<a href="/${next}/">Next</a>` : ""}</main>`,
        }),
        "utf8",
      );
    }

    const depthReport = await verifyStaticExportDir(outDirDepth, {
      siteUrl: "https://powerrackwiki.com",
      checkHreflang: false,
    });
    expect(depthReport.ok).toBe(false);
    expect(depthReport.orphanPagesCount).toBe(0);
    expect(depthReport.maxCrawlDepthObserved).toBe(5);
    expect(depthReport.nonCanonicalTrailingSlashCount).toBe(0);
    expect(depthReport.errors.some((e) => e.code === "MAX_CRAWL_DEPTH_EXCEEDED" && e.targetUrl === "/d5/")).toBe(true);

    // 3. Inject non-canonical trailing-slash links (/compatibility and /d1/index.html)
    const outDirSlash = createTempDir();
    await writeSyntheticSixLocaleSite(outDirSlash);
    const homeSlashHtml = await readFile(join(outDirSlash, "index.html"), "utf8");
    await writeFile(
      join(outDirSlash, "index.html"),
      homeSlashHtml.replace(
        "</main>",
        '<a href="/compatibility">No Slash</a> <a href="/space-simulator/index.html">Dot Html</a></main>',
      ),
      "utf8",
    );
    const slashReport = await verifyStaticExportDir(outDirSlash, { siteUrl: "https://powerrackwiki.com" });
    expect(slashReport.ok).toBe(false);
    expect(slashReport.nonCanonicalTrailingSlashCount).toBe(2);
    expect(slashReport.errors.filter((e) => e.code === "NON_CANONICAL_TRAILING_SLASH")).toHaveLength(2);
  });

  it("enforces global <title> and <meta name='description'> uniqueness and blocks duplicate brand prefixes", async () => {
    const outDir = createTempDir();
    await writeSyntheticSixLocaleSite(outDir, {
      extraRoutes: ["/vs/rep-pr-5000-vs-titan-titan-series/"],
    });

    // Verify legitimate "Titan TITAN Series" does NOT trigger false positive DUPLICATE_BRAND_PREFIX
    const vsPath = join(outDir, "vs", "rep-pr-5000-vs-titan-titan-series", "index.html");
    const vsHtml = await readFile(vsPath, "utf8");
    await writeFile(
      vsPath,
      vsHtml
        .replace(/<title>[\s\S]*?<\/title>/, "<title>REP PR-5000 vs Titan TITAN Series | PowerRackWiki</title>")
        .replace(/<h1>[\s\S]*?<\/h1>/, "<h1>REP PR-5000 vs Titan TITAN Series</h1>"),
      "utf8",
    );

    const okVsReport = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(okVsReport.ok).toBe(true);
    expect(okVsReport.duplicateBrandPrefixCount).toBe(0);

    // Now inject duplicate <title>, duplicate <meta name="description">, and "AbMat AbMat Pivot Pad"
    const enCompatPath = join(outDir, "compatibility", "index.html");
    const enSpacePath = join(outDir, "space-simulator", "index.html");
    const enCompatHtml = await readFile(enCompatPath, "utf8");
    const enSpaceHtml = await readFile(enSpacePath, "utf8");

    const sharedTitle = "Shared Duplicate Page Title | PowerRackWiki";
    const sharedDesc = "Exact same duplicate meta description across two pages.";

    await writeFile(
      enCompatPath,
      enCompatHtml
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${sharedTitle}</title>`)
        .replace(
          /<meta name="description" content="[^"]*"\s*\/>/,
          `<meta name="description" content="${sharedDesc}" />`,
        ),
      "utf8",
    );
    await writeFile(
      enSpacePath,
      enSpaceHtml
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${sharedTitle}</title>`)
        .replace(
          /<meta name="description" content="[^"]*"\s*\/>/,
          `<meta name="description" content="${sharedDesc}" />`,
        )
        .replace(/<h1>[\s\S]*?<\/h1>/, "<h1>AbMat AbMat Pivot Pad Review</h1>"),
      "utf8",
    );

    const dupReport = await verifyStaticExportDir(outDir, { siteUrl: "https://powerrackwiki.com" });
    expect(dupReport.ok).toBe(false);
    expect(dupReport.duplicateTitlesCount).toBe(1);
    expect(dupReport.duplicateDescriptionsCount).toBe(1);
    expect(dupReport.duplicateBrandPrefixCount).toBe(1);
    expect(dupReport.errors.some((e) => e.code === "DUPLICATE_PAGE_TITLE")).toBe(true);
    expect(dupReport.errors.some((e) => e.code === "DUPLICATE_META_DESCRIPTION")).toBe(true);
    expect(dupReport.errors.some((e) => e.code === "DUPLICATE_BRAND_PREFIX")).toBe(true);
  });

  it("enforces <main> 5-gram Jaccard template similarity gate on rack and attachment detail pages (including CJK)", async () => {
    // Sanity check CJK 5-gram Jaccard helper directly
    const zhA = buildFiveGramSet("深蹲架立柱规格七十六毫米孔径二十五毫米十一号钢材高强度商用框架");
    const zhB = buildFiveGramSet("深蹲架立柱规格七十六毫米孔径二十五毫米十一号钢材高强度商用框架");
    const zhC = buildFiveGramSet("折叠式靠墙深蹲架节省车库空间适配十六毫米小孔配件与轻量化训练");
    expect(computeJaccardSimilarity(zhA, zhB)).toBe(1);
    expect(computeJaccardSimilarity(zhA, zhC)).toBeLessThan(0.1);

    // 1. Distinct rack & attachment detail pages -> PASS
    const outDirDistinct = createTempDir();
    await writeSyntheticSixLocaleSite(outDirDistinct, {
      extraRoutes: ["/racks/alpha-rack/", "/racks/beta-rack/", "/attachments/alpha-jcup/", "/attachments/beta-roller/"],
    });

    const distinctBodyByRoute: Readonly<Record<string, string>> = {
      "/racks/alpha-rack/":
        "Alpha 3x3 heavy commercial power rack fabricated in Columbus Ohio with laser cut Westside hole spacing and 1000 lb verified static capacity.",
      "/racks/beta-rack/":
        "Beta compact folding garage squat stand built with 60x60 mm metric steel uprights, quick-release hinge pins, and low 2050 mm basement ceiling clearance.",
      "/attachments/alpha-jcup/":
        "Sandwich style UHMW barbell cup engineered for 25.4 mm hardware with protective nylon liner guarding knurling against aggressive chrome sleeve abrasion.",
      "/attachments/beta-roller/":
        "Single-leg split squat pad featuring dense high-rebound foam cylinder, quick magnetic hitch pin lock, and horizontal knurled adjustment handle.",
    };

    for (const [routePath, copy] of Object.entries(distinctBodyByRoute)) {
      for (const locale of LOCALES) {
        const canonical = buildCanonicalUrl("https://powerrackwiki.com", locale, routePath);
        const rel = `${new URL(canonical).pathname.replace(/^\/|\/$/g, "")}/index.html`;
        const full = join(outDirDistinct, ...rel.split("/"));
        const existing = await readFile(full, "utf8");
        await writeFile(
          full,
          existing.replace("</main>", `<p>${locale} unique technical profile: ${copy}</p></main>`),
          "utf8",
        );
      }
    }

    const distinctReport = await verifyStaticExportDir(outDirDistinct, { siteUrl: "https://powerrackwiki.com" });
    expect(distinctReport.ok).toBe(true);
    expect(distinctReport.templateSimilaritySummary.racks.samplePairsCount).toBe(6);
    expect(distinctReport.templateSimilaritySummary.attachments.samplePairsCount).toBe(6);
    expect(distinctReport.templateSimilaritySummary.racks.averageJaccard).toBeLessThan(0.4);
    expect(distinctReport.templateSimilaritySummary.attachments.averageJaccard).toBeLessThan(0.4);

    // 2. Near-identical boilerplate across adjacent rack detail pages -> FAIL with HIGH_TEMPLATE_SIMILARITY
    const outDirClone = createTempDir();
    await writeSyntheticSixLocaleSite(outDirClone, {
      extraRoutes: ["/racks/clone-one/", "/racks/clone-two/"],
    });

    const boilerplate =
      "This power rack features heavy duty steel uprights with standard hole spacing and durable black powder coat finish designed for home gym strength training sessions including squats bench presses and pull ups every single week.";
    for (const routePath of ["/racks/clone-one/", "/racks/clone-two/"]) {
      const full = join(outDirClone, ...routePath.replace(/^\/|\/$/g, "").split("/"), "index.html");
      const existing = await readFile(full, "utf8");
      await writeFile(full, existing.replace("</main>", `<p>${boilerplate}</p></main>`), "utf8");
    }

    const cloneReport = await verifyStaticExportDir(outDirClone, { siteUrl: "https://powerrackwiki.com" });
    expect(cloneReport.ok).toBe(false);
    expect(cloneReport.errors.some((e) => e.code === "HIGH_TEMPLATE_SIMILARITY")).toBe(true);
    expect(cloneReport.templateSimilaritySummary.racks.maxJaccard).toBeGreaterThanOrEqual(0.58);
  });
});
