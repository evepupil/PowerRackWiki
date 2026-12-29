import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALES } from "@powerrack/catalog";
import { parseSitemapIndexLocs } from "@powerrack/build";
import { runExportCommand } from "./commands/export.js";
import { fetchShopifyBrand, foldShopifyVariants } from "./commands/shopify-fetch.js";
import { validateContentConfigs } from "./commands/check.js";
import { CONTENT_DIR, parseCliArgs } from "./paths.js";

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "powerrack-cli-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("apps/cli content validation and shopify-fetch utilities", () => {
  it("validates all initial content/ configs and 6-language i18n dictionaries", async () => {
    const result = await validateContentConfigs(CONTENT_DIR);
    expect(result.errors).toEqual([]);
  });

  it("folds multi-color Shopify SKU explosions into height x depth variants", () => {
    const folded = foldShopifyVariants([
      {
        id: 1,
        title: '90" / 30" / Matte Black',
        option1: '90"',
        option2: '30"',
        option3: "Matte Black",
        sku: "PRX-90-30-BLK",
        price: "1199.00",
      },
      {
        id: 2,
        title: '90" / 30" / Rogue Red',
        option1: '90"',
        option2: '30"',
        option3: "Rogue Red",
        sku: "PRX-90-30-RED",
        price: "1249.00",
      },
      {
        id: 3,
        title: '80" / 24" / Blue',
        option1: '80"',
        option2: '24"',
        option3: "Blue",
        sku: "PRX-80-24-BLU",
        price: "1099.00",
      },
    ]);

    expect(folded).toHaveLength(2);
    const tall = folded.find((item) => item.height_nominal === '90"');
    expect(tall?.colors).toEqual(["Matte Black", "Rogue Red"]);
    expect(tall?.raw_variant_count).toBe(2);
    expect(tall?.min_price_cents).toBe(119900);
    expect(tall?.height_mm).toBe(2286);
  });

  it("gracefully skips HTTP 403/429 responses without retrying or throwing", async () => {
    const dir = createTempDir();
    const report = await fetchShopifyBrand(
      {
        slug: "test-brand",
        name: "Test Brand",
        country_code: "US",
        regions: ["NA"],
        default_unit_system: "imperial",
        ingest_mode: "shopify_json",
        website_url: "https://example.com",
        shopify_domain: "example.com",
        has_affiliate: false,
      },
      {
        inboxDir: dir,
        maxPages: 2,
        timeoutMs: 2000,
        delayMs: 0,
        fetchImpl: () => Promise.resolve(new Response("Forbidden", { status: 403 })),
      },
    );

    expect(report.status).toBe("skipped_http");
    expect(report.http_status).toBe(403);
  });

  it("exports sharded sitemap.xml index and all 6 sitemap-{locale}.xml files via export command", async () => {
    const dir = createTempDir();
    const outDataDir = join(dir, "data");
    const outPublicDir = join(dir, "public");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {
      // Silence CLI export logs during test
    });

    try {
      await runExportCommand(
        parseCliArgs(["export", "--seed", "--out-data", outDataDir, "--out-public", outPublicDir]),
      );
    } finally {
      logSpy.mockRestore();
    }

    const sitemapIndexXml = await readFile(join(outPublicDir, "sitemap.xml"), "utf8");
    expect(sitemapIndexXml).toContain("<sitemapindex");
    expect(parseSitemapIndexLocs(sitemapIndexXml)).toEqual(
      LOCALES.map((locale) => `https://powerrackwiki.com/sitemap-${locale}.xml`),
    );

    for (const locale of LOCALES) {
      expect(existsSync(join(outPublicDir, `sitemap-${locale}.xml`))).toBe(true);
    }
  });
});
