import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { BrandsSourcesConfigSchema, parseRawLengthToMm, type BrandSourceEntry } from "@powerrack/catalog";
import { CONTENT_DIR, DEFAULT_INBOX_DIR, getStringFlag, type ParsedCliArgs } from "../paths.js";

export interface ShopifyRawVariant {
  readonly id: number;
  readonly title: string;
  readonly option1: string | null;
  readonly option2: string | null;
  readonly option3: string | null;
  readonly sku: string | null;
  readonly price: string;
  readonly available?: boolean;
}

export interface ShopifyRawProduct {
  readonly id: number;
  readonly title: string;
  readonly handle: string;
  readonly product_type: string;
  readonly vendor: string;
  readonly tags: readonly string[];
  readonly variants: readonly ShopifyRawVariant[];
  readonly images?: readonly { readonly src: string }[];
}

export interface FoldedDraftVariant {
  readonly key: string;
  readonly height_nominal: string;
  readonly height_mm: number | null;
  readonly depth_nominal: string;
  readonly depth_mm: number | null;
  readonly colors: readonly string[];
  readonly min_price_cents: number | null;
  readonly sample_skus: readonly string[];
  readonly raw_variant_count: number;
}

export interface FoldedProductDraft {
  readonly handle: string;
  readonly title: string;
  readonly product_type: string;
  readonly product_url: string;
  readonly raw_variant_count: number;
  readonly folded_variants: readonly FoldedDraftVariant[];
}

export interface BrandFetchReport {
  readonly brand_slug: string;
  readonly domain: string;
  readonly status: "fetched" | "skipped_http" | "skipped_network";
  readonly http_status?: number;
  readonly pages_fetched: number;
  readonly total_products: number;
  readonly matched_products: number;
  readonly output_dir?: string;
  readonly message: string;
}

const DEFAULT_USER_AGENT = "PowerRackWiki-DataBot/0.1 (+https://powerrackwiki.com; low-rate catalog check)";
const DIMENSION_TOKEN_REGEX = /(\d+(?:\.\d+)?)\s*(?:"|in(?:ch|ches)?|cm|mm|ft|')/i;

function extractDimensionToken(text: string): { readonly label: string; readonly mm: number | null } | null {
  const match = DIMENSION_TOKEN_REGEX.exec(text);
  if (match === null) {
    return null;
  }
  const token = match[0].trim();
  return {
    label: token,
    mm: parseRawLengthToMm(token),
  };
}

function parsePriceToCents(rawPrice: string): number | null {
  const parsed = Number.parseFloat(rawPrice);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.round(parsed * 100);
}

/**
 * 变体归并铁律：把 42 色/表面工艺 SKU 折叠按 `height × depth` 归并到少量变体条目下，颜色保留为数组。
 */
export function foldShopifyVariants(variants: readonly ShopifyRawVariant[]): FoldedDraftVariant[] {
  const grouped = new Map<
    string,
    {
      height_nominal: string;
      height_mm: number | null;
      depth_nominal: string;
      depth_mm: number | null;
      colors: Set<string>;
      min_price_cents: number | null;
      skus: Set<string>;
      raw_count: number;
    }
  >();

  for (const variant of variants) {
    const optionValues = [variant.option1, variant.option2, variant.option3].filter(
      (value): value is string => value !== null && value.trim().length > 0 && value !== "Default Title",
    );

    const dimensions: { readonly label: string; readonly mm: number | null }[] = [];
    const colorCandidates: string[] = [];

    for (const option of optionValues) {
      const dim = extractDimensionToken(option);
      if (dim !== null) {
        dimensions.push(dim);
      } else {
        colorCandidates.push(option.trim());
      }
    }

    const heightDim = dimensions[0] ?? { label: "standard", mm: null };
    const depthDim = dimensions[1] ?? { label: "standard", mm: null };
    const groupKey = `${heightDim.label}::${depthDim.label}`;

    let bucket = grouped.get(groupKey);
    if (bucket === undefined) {
      bucket = {
        height_nominal: heightDim.label,
        height_mm: heightDim.mm,
        depth_nominal: depthDim.label,
        depth_mm: depthDim.mm,
        colors: new Set<string>(),
        min_price_cents: null,
        skus: new Set<string>(),
        raw_count: 0,
      };
      grouped.set(groupKey, bucket);
    }

    bucket.raw_count += 1;
    if (colorCandidates.length === 0) {
      bucket.colors.add("Standard");
    } else {
      bucket.colors.add(colorCandidates.join(" / "));
    }
    if (variant.sku !== null && variant.sku.trim().length > 0) {
      bucket.skus.add(variant.sku.trim());
    }
    const priceCents = parsePriceToCents(variant.price);
    if (priceCents !== null && (bucket.min_price_cents === null || priceCents < bucket.min_price_cents)) {
      bucket.min_price_cents = priceCents;
    }
  }

  return [...grouped.entries()].map(([key, bucket]) => ({
    key,
    height_nominal: bucket.height_nominal,
    height_mm: bucket.height_mm,
    depth_nominal: bucket.depth_nominal,
    depth_mm: bucket.depth_mm,
    colors: [...bucket.colors].sort(),
    min_price_cents: bucket.min_price_cents,
    sample_skus: [...bucket.skus].slice(0, 5),
    raw_variant_count: bucket.raw_count,
  }));
}

function productMatchesKeywords(product: ShopifyRawProduct, keywords?: readonly string[]): boolean {
  if (keywords === undefined || keywords.length === 0) {
    return true;
  }
  const haystack = `${product.title} ${product.product_type} ${product.tags.join(" ")}`.toLowerCase();
  return keywords.some((keyword) => haystack.includes(keyword.toLowerCase()));
}

export interface FetchBrandOptions {
  readonly inboxDir: string;
  readonly maxPages: number;
  readonly timeoutMs: number;
  readonly delayMs: number;
  readonly fetchImpl?: typeof fetch;
}

/**
 * 针对单个白名单 Shopify 品牌低频只读拉取 `/products.json`，遇到 403/429 优雅跳过，绝不做反爬对抗。
 */
export async function fetchShopifyBrand(
  brand: BrandSourceEntry,
  options: FetchBrandOptions,
): Promise<BrandFetchReport> {
  const domain = brand.shopify_domain;
  if (domain === undefined) {
    return {
      brand_slug: brand.slug,
      domain: brand.website_url,
      status: "skipped_http",
      pages_fetched: 0,
      total_products: 0,
      matched_products: 0,
      message: "Brand has no shopify_domain configured (manual_verified track).",
    };
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const brandDir = resolve(options.inboxDir, brand.slug);
  const evidenceDir = resolve(brandDir, "evidence");
  const allProducts: ShopifyRawProduct[] = [];
  let pagesFetched = 0;

  for (let page = 1; page <= options.maxPages; page += 1) {
    const url = `https://${domain}/products.json?limit=250&page=${String(page)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, options.timeoutMs);

    try {
      const response = await fetchFn(url, {
        method: "GET",
        headers: {
          "User-Agent": DEFAULT_USER_AGENT,
          Accept: "application/json",
        },
        signal: controller.signal,
      });

      if (response.status === 403 || response.status === 429 || response.status >= 500) {
        return {
          brand_slug: brand.slug,
          domain,
          status: "skipped_http",
          http_status: response.status,
          pages_fetched: pagesFetched,
          total_products: allProducts.length,
          matched_products: 0,
          message: `Gracefully skipped ${domain} on HTTP ${String(response.status)} (no anti-bot bypass).`,
        };
      }

      if (!response.ok) {
        return {
          brand_slug: brand.slug,
          domain,
          status: "skipped_http",
          http_status: response.status,
          pages_fetched: pagesFetched,
          total_products: allProducts.length,
          matched_products: 0,
          message: `Skipped ${domain} on unexpected HTTP ${String(response.status)}.`,
        };
      }

      const rawText = await response.text();
      const parsed = JSON.parse(rawText) as { readonly products?: readonly ShopifyRawProduct[] };
      const pageProducts = parsed.products ?? [];

      if (pageProducts.length === 0) {
        break;
      }

      await mkdir(evidenceDir, { recursive: true });
      await writeFile(resolve(evidenceDir, `products-page-${String(page)}.json`), rawText, "utf8");
      pagesFetched += 1;
      allProducts.push(...pageProducts);

      if (pageProducts.length < 250) {
        break;
      }

      if (options.delayMs > 0) {
        await new Promise((done) => {
          setTimeout(done, options.delayMs);
        });
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return {
        brand_slug: brand.slug,
        domain,
        status: "skipped_network",
        pages_fetched: pagesFetched,
        total_products: allProducts.length,
        matched_products: 0,
        message: `Gracefully skipped ${domain} after network/timeout error: ${reason}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  const matched = allProducts.filter((product) => productMatchesKeywords(product, brand.product_keywords));
  const drafts: FoldedProductDraft[] = matched.map((product) => ({
    handle: product.handle,
    title: product.title,
    product_type: product.product_type,
    product_url: `https://${domain}/products/${product.handle}`,
    raw_variant_count: product.variants.length,
    folded_variants: foldShopifyVariants(product.variants),
  }));

  await mkdir(evidenceDir, { recursive: true });
  const fetchedAt = new Date().toISOString();
  await writeFile(
    resolve(evidenceDir, "fetch-meta.json"),
    `${JSON.stringify({ brand_slug: brand.slug, domain, fetched_at: fetchedAt, pages_fetched: pagesFetched, total_products: allProducts.length, matched_products: matched.length }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(
    resolve(brandDir, "draft-catalog.json"),
    `${JSON.stringify({ brand_slug: brand.slug, domain, fetched_at: fetchedAt, note: "Auto-extracted draft for human/LLM verification; do not ingest unreviewed.", products: drafts }, null, 2)}\n`,
    "utf8",
  );

  return {
    brand_slug: brand.slug,
    domain,
    status: "fetched",
    pages_fetched: pagesFetched,
    total_products: allProducts.length,
    matched_products: matched.length,
    output_dir: brandDir,
    message: `Fetched ${String(allProducts.length)} products (${String(matched.length)} matched) across ${String(pagesFetched)} page(s).`,
  };
}

export async function runShopifyFetchCommand(args: ParsedCliArgs): Promise<void> {
  const brandFilter = getStringFlag(args, "brand");
  const maxPages = Number(getStringFlag(args, "max-pages") ?? "5");
  const timeoutMs = Number(getStringFlag(args, "timeout-ms") ?? "15000");
  const delayMs = Number(getStringFlag(args, "delay-ms") ?? "800");
  const inboxDir = resolve(getStringFlag(args, "inbox") ?? DEFAULT_INBOX_DIR);

  const rawSources = await readFile(resolve(CONTENT_DIR, "brands-sources.json"), "utf8");
  const sources = BrandsSourcesConfigSchema.parse(JSON.parse(rawSources));

  const targets = sources.filter((entry) => {
    if (entry.ingest_mode === "manual_verified" || entry.shopify_domain === undefined) {
      return false;
    }
    return brandFilter === undefined ? true : entry.slug === brandFilter;
  });

  if (targets.length === 0) {
    console.log(
      brandFilter !== undefined
        ? `No whitelisted Shopify brand found matching --brand=${brandFilter}.`
        : "No whitelisted Shopify brands configured.",
    );
    return;
  }

  console.log(`Starting polite Shopify JSON fetch for ${String(targets.length)} brand(s)...`);
  for (const target of targets) {
    const report = await fetchShopifyBrand(target, {
      inboxDir,
      maxPages: Number.isFinite(maxPages) && maxPages > 0 ? maxPages : 5,
      timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 15_000,
      delayMs: Number.isFinite(delayMs) && delayMs >= 0 ? delayMs : 800,
    });
    console.log(`- [${report.status}] ${report.brand_slug} (${report.domain}): ${report.message}`);
  }
}
