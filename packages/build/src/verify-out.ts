import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path, { join, resolve } from "node:path";
import {
  CatalogCoreBundleSchema,
  LOCALES,
  hasDuplicateBrandPrefix,
  type CatalogCoreBundle,
  type Locale,
} from "@powerrack/catalog";
import { evaluateImageCoverageGate } from "./export-catalog.js";
import { parseSitemapIndexLocs } from "./indexnow.js";
import { getLocaleSitemapFilename } from "./sitemap.js";

export const FILE_COUNT_WARNING_THRESHOLD = 15_000;
export const FILE_COUNT_HARD_LIMIT = 19_500;
export const WORKERS_STATIC_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const DEFAULT_MAX_CRAWL_DEPTH = 4;
export const DEFAULT_MAX_AVG_TEMPLATE_SIMILARITY = 0.4;
export const DEFAULT_MAX_PAIR_TEMPLATE_SIMILARITY = 0.58;

export const DEFAULT_REQUIRED_OUT_FILES = [
  "llms.txt",
  "sitemap.xml",
  "sitemap-en.xml",
  "sitemap-de.xml",
  "sitemap-fr.xml",
  "sitemap-es.xml",
  "sitemap-ja.xml",
  "sitemap-zh.xml",
  "robots.txt",
  "_headers",
] as const;

export type StaticExportIssueCode =
  | "OUT_DIR_MISSING"
  | "FILE_COUNT_WARNING"
  | "FILE_COUNT_EXCEEDED"
  | "FILE_SIZE_EXCEEDED"
  | "PRIVATE_FILE_LEAKED"
  | "MISSING_REQUIRED_FILE"
  | "INVALID_HEADERS"
  | "INSECURE_INTERNAL_LINK"
  | "SITEMAP_INVALID_INDEX"
  | "SITEMAP_BROKEN_LOC"
  | "BROKEN_INTERNAL_LINK"
  | "ORPHAN_PAGE"
  | "MAX_CRAWL_DEPTH_EXCEEDED"
  | "NON_CANONICAL_TRAILING_SLASH"
  | "MISSING_PAGE_TITLE"
  | "MISSING_META_DESCRIPTION"
  | "DUPLICATE_PAGE_TITLE"
  | "DUPLICATE_META_DESCRIPTION"
  | "DUPLICATE_BRAND_PREFIX"
  | "HIGH_TEMPLATE_SIMILARITY"
  | "HREFLANG_INCOMPLETE"
  | "HREFLANG_SELF_MISMATCH"
  | "HREFLANG_XDEFAULT_MISMATCH"
  | "HREFLANG_TARGET_MISSING"
  | "HREFLANG_ASYMMETRIC"
  | "TOOL_PAGE_AD_DETECTED"
  | "TOOL_PAGE_COMMERCE_CHUNK_LEAK"
  | "LOCAL_PATH_LEAKED"
  | "FORBIDDEN_COPY_APP"
  | "MISSING_CATALOG_MEDIA_ASSET"
  | "IMAGE_COVERAGE_BELOW_THRESHOLD";

export interface StaticExportIssue {
  readonly code: StaticExportIssueCode;
  readonly severity: "error" | "warning";
  readonly filePath: string;
  readonly message: string;
  readonly targetUrl?: string;
}

export interface BrokenLinkEntry {
  readonly sourceFile: string;
  readonly hrefOrSrc: string;
  readonly resolvedPath: string;
}

export interface TemplateSimilarityPair {
  readonly leftRoute: string;
  readonly rightRoute: string;
  readonly jaccard: number;
}

export interface TemplateSimilarityCategorySummary {
  readonly samplePairsCount: number;
  readonly averageJaccard: number;
  readonly maxJaccard: number;
  readonly maxPair: TemplateSimilarityPair | null;
}

export interface TemplateSimilaritySummary {
  readonly racks: TemplateSimilarityCategorySummary;
  readonly attachments: TemplateSimilarityCategorySummary;
}

export interface VerifyStaticExportOptions {
  readonly siteUrl?: string;
  readonly warnFiles?: number;
  readonly maxFiles?: number;
  readonly maxFileBytes?: number;
  readonly requiredFiles?: readonly string[];
  readonly checkHreflang?: boolean;
  readonly checkCommunityCompliance?: boolean;
  readonly checkCrawlGraph?: boolean;
  readonly maxCrawlDepth?: number;
  readonly checkSeoUniqueness?: boolean;
  readonly checkTemplateSimilarity?: boolean;
  readonly maxAvgTemplateSimilarity?: number;
  readonly maxPairTemplateSimilarity?: number;
  readonly catalogCorePath?: string;
  readonly checkImageCoverage?: boolean;
}

export interface VerifyStaticExportReport {
  readonly ok: boolean;
  readonly outDir: string;
  readonly totalFiles: number;
  readonly htmlFilesCount: number;
  readonly checkedHreflangPages: number;
  readonly checkedToolPages: number;
  readonly maxFileBytesObserved: number;
  readonly checkedInternalLinks: number;
  readonly brokenLinks: readonly BrokenLinkEntry[];
  readonly orphanPagesCount: number;
  readonly maxCrawlDepthObserved: number;
  readonly nonCanonicalTrailingSlashCount: number;
  readonly duplicateTitlesCount: number;
  readonly duplicateDescriptionsCount: number;
  readonly duplicateBrandPrefixCount: number;
  readonly templateSimilaritySummary: TemplateSimilaritySummary;
  readonly errors: readonly StaticExportIssue[];
  readonly warnings: readonly StaticExportIssue[];
}

interface ScannedFile {
  readonly relativePath: string;
  readonly bytes: number;
}

type HtmlReferenceKind = "route" | "asset";

interface ExtractedHtmlReference {
  readonly kind: HtmlReferenceKind;
  readonly rawUrl: string;
}

interface ParsedPageHreflang {
  readonly filePath: string;
  readonly routePath: string;
  readonly locale: Locale;
  readonly links: ReadonlyMap<string, string>;
}

interface DetailPageMainSample {
  readonly filePath: string;
  readonly routePath: string;
  readonly locale: Locale;
  readonly category: "rack" | "attachment";
  readonly fiveGrams: ReadonlySet<string>;
}

const PRIVATE_ARTIFACT_PATTERNS = [
  /\.(sqlite3?|db)(-wal|-shm|-journal)?$/i,
  /(^|\/)\.env(\.|$)/i,
  /(^|\/)(inbox|backups?)\//i,
];

const NON_HTML_STATIC_EXT_REGEX =
  /\.(?:csv|json|txt|xml|webp|png|jpe?g|gif|avif|svg|ico|pdf|md|js|mjs|cjs|css|woff2?|ttf|otf|eot|zip|gz|mp4|webm|map)$/i;

const GENERIC_SINGLE_WORD_REPEAT_REGEX =
  /(?:^|[\s([{"'—–\-|:/])([A-Za-z][A-Za-z0-9&'.-]{2,})\s+\1(?=$|[\s)\]}"':,.;—–\-|:/])/;

const GENERIC_TWO_WORD_REPEAT_REGEX =
  /(?:^|[\s([{"'—–\-|:/])([A-Za-z][A-Za-z0-9&'.-]{1,}\s+[A-Za-z][A-Za-z0-9&'.-]{1,})\s+\1(?=$|[\s)\]}"':,.;—–\-|:/])/;

const AD_SCRIPT_PATTERNS: readonly { readonly label: string; readonly regex: RegExp }[] = [
  { label: "Google AdSense / googlesyndication", regex: /googlesyndication\.com|adsbygoogle/i },
  { label: "Google DoubleClick", regex: /doubleclick\.net/i },
  { label: "Mediavine", regex: /scripts\.mediavine\.com|mediavine/i },
  { label: "Raptive / AdThrive", regex: /adthrive\.com|cafemedia\.com|raptive/i },
  { label: "Ezoic", regex: /ezoic\.net|ezojs\.com/i },
  { label: "Amazon Native Ads", regex: /amazon-adsystem\.com/i },
];

const TOOL_COMMERCE_LEAK_PATTERNS: readonly { readonly label: string; readonly regex: RegExp }[] = [
  { label: "affiliate_tag config", regex: /\baffiliate_tag\b/ },
  { label: "affiliate_param_name config", regex: /\baffiliate_param_name\b/ },
  { label: "affiliate_url_template config", regex: /\baffiliate_url_template\b/ },
  { label: 'rel="sponsored" attribute', regex: /rel\s*[:=]\s*["'][^"']*\bsponsored\b/i },
  { label: "sponsored affiliate rel constant", regex: /\bsponsored\s+no(?:follow|opener)\b/i },
  {
    label: "Amazon regional retailer mapping",
    regex: /\bamazon-(?:us|de|fr|es|uk|jp)\b|amazon\.(?:de|fr|es|co\.uk|co\.jp)\b/i,
  },
  { label: "Commercial retailer disclosure label", regex: /Check price (?:at|on Amazon)\b/i },
  {
    label: "RegionBuyCard / AlternativesCard commerce module",
    regex: /\b(?:RegionBuyCard|AlternativesCard|buildAffiliateLink|getRegionalRetailers)\b/,
  },
];

const LOCAL_PATH_LEAK_PATTERNS: readonly { readonly label: string; readonly regex: RegExp }[] = [
  { label: "Windows workspace path (C:\\code\\)", regex: /[A-Za-z]:\\(?:code|Users)\\/i },
  { label: "Windows forward-slash path (C:/code/)", regex: /[A-Za-z]:\/(?:code|Users)\//i },
  { label: "macOS user home path (/Users/...)", regex: /(?:^|[\s"'`(])\/Users\/[A-Za-z0-9._-]+\// },
  { label: "Linux user home path (/home/...)", regex: /(?:^|[\s"'`(])\/home\/[A-Za-z0-9._-]+\// },
];

const STANDALONE_APP_WORD_REGEX = /\bApp\b/i;

function createEmptySimilarityCategorySummary(): TemplateSimilarityCategorySummary {
  return {
    samplePairsCount: 0,
    averageJaccard: 0,
    maxJaccard: 0,
    maxPair: null,
  };
}

function createEmptySimilaritySummary(): TemplateSimilaritySummary {
  return {
    racks: createEmptySimilarityCategorySummary(),
    attachments: createEmptySimilarityCategorySummary(),
  };
}

function extractLocalNextScriptChunks(html: string): string[] {
  const chunks = new Set<string>();
  const scriptPattern = /<script\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
  for (const match of html.matchAll(scriptPattern)) {
    const rawSrc = decodeHtmlEntities((match[1] ?? match[2] ?? "").trim());
    const clean = rawSrc.replace(/[?#].*$/, "");
    if (clean.startsWith("/_next/static/chunks/") && clean.endsWith(".js")) {
      chunks.add(clean.replace(/^\/+/, ""));
    }
  }
  return [...chunks];
}

const NAMED_HTML_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00A0",
};

function decodeCodePointEntity(codePoint: number, originalMatch: string): string {
  if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    return originalMatch;
  }
  if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
    return originalMatch;
  }
  return String.fromCodePoint(codePoint);
}

export function decodeHtmlEntities(value: string): string {
  return value.replace(
    /&(?:#([0-9]+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z0-9]+));/g,
    (fullMatch, dec: string | undefined, hex: string | undefined, named: string | undefined) => {
      if (typeof dec === "string") {
        return decodeCodePointEntity(Number.parseInt(dec, 10), fullMatch);
      }
      if (typeof hex === "string") {
        return decodeCodePointEntity(Number.parseInt(hex, 16), fullMatch);
      }
      if (typeof named === "string") {
        return NAMED_HTML_ENTITIES[named.toLowerCase()] ?? fullMatch;
      }
      return fullMatch;
    },
  );
}

function safeDecodeUriPath(urlPath: string): string {
  try {
    return decodeURIComponent(urlPath);
  } catch {
    return urlPath;
  }
}

async function scanDirectoryFiles(rootDir: string): Promise<ScannedFile[]> {
  const collected: ScannedFile[] = [];

  const walk = async (currentDir: string, prefix: string): Promise<void> => {
    const entries = await readdir(currentDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath, rel);
      } else if (entry.isFile()) {
        const fileStat = await stat(fullPath);
        collected.push({ relativePath: rel, bytes: fileStat.size });
      }
    }
  };

  await walk(rootDir, "");
  return collected;
}

function detectOriginFromSitemap(sitemapXml: string): string | undefined {
  const firstLoc = /<loc>([^<]+)<\/loc>/i.exec(sitemapXml)?.[1];
  if (firstLoc === undefined) {
    return undefined;
  }
  try {
    return new URL(decodeHtmlEntities(firstLoc.trim())).origin;
  } catch {
    return undefined;
  }
}

function parseSrcsetUrls(decodedSrcset: string): string[] {
  const trimmed = decodedSrcset.trim();
  if (trimmed === "" || trimmed.toLowerCase().startsWith("data:")) {
    return [];
  }
  const candidates: string[] = [];
  for (const part of trimmed.split(",")) {
    const firstToken = part.trim().split(/\s+/)[0];
    if (firstToken !== undefined && firstToken.length > 0) {
      candidates.push(firstToken);
    }
  }
  return candidates;
}

function stripInlineScriptAndStyleBodies(html: string): string {
  return html
    .replace(/<script\b([^>]*)>[\s\S]*?<\/script>/gi, "<script$1></script>")
    .replace(/<style\b([^>]*)>[\s\S]*?<\/style>/gi, "<style$1></style>");
}

function stripNonRenderedHtmlBlocks(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, "");
}

function extractHtmlReferences(html: string): ExtractedHtmlReference[] {
  const sanitized = stripInlineScriptAndStyleBodies(html);
  const refs: ExtractedHtmlReference[] = [];
  const attrPattern = /\b(href|src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

  for (const match of sanitized.matchAll(attrPattern)) {
    const attrName = (match[1] ?? "").toLowerCase();
    const rawAttrValue = match[2] ?? match[3] ?? "";
    const decoded = decodeHtmlEntities(rawAttrValue).trim();

    if (attrName === "href") {
      refs.push({ kind: "route", rawUrl: decoded });
    } else if (attrName === "src") {
      refs.push({ kind: "asset", rawUrl: decoded });
    } else if (attrName === "srcset") {
      for (const candidateUrl of parseSrcsetUrls(decoded)) {
        refs.push({ kind: "asset", rawUrl: candidateUrl });
      }
    }
  }

  return refs;
}

/**
 * 仅抽取静态 HTML 中真实的 `<a ... href="...">` 属性值（先剥除 `<script>`/`<style>`/`<noscript>`/`<template>` 与注释）。
 */
export function extractAnchorHrefs(html: string): string[] {
  const stripped = stripNonRenderedHtmlBlocks(html);
  const hrefs: string[] = [];
  for (const tagMatch of stripped.matchAll(/<a\b([^>]*)>/gi)) {
    const attrs = parseTagAttributes(tagMatch[1] ?? "");
    const rawHref = attrs.get("href")?.trim();
    if (rawHref !== undefined && rawHref.length > 0) {
      hrefs.push(rawHref);
    }
  }
  return hrefs;
}

/**
 * 提取归一化后的 `<title>` 文本。
 */
export function extractPageTitle(html: string): string {
  const stripped = stripNonRenderedHtmlBlocks(html);
  const match = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(stripped);
  if (match?.[1] === undefined) {
    return "";
  }
  return decodeHtmlEntities(match[1].replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 提取归一化后的 `<meta name="description" content="...">` 文本。
 */
export function extractMetaDescription(html: string): string {
  const stripped = stripNonRenderedHtmlBlocks(html);
  for (const tagMatch of stripped.matchAll(/<meta\b([^>]*)>/gi)) {
    const attrs = parseTagAttributes(tagMatch[1] ?? "");
    if (attrs.get("name")?.trim().toLowerCase() === "description") {
      const content = attrs.get("content");
      if (content !== undefined) {
        return content.replace(/\s+/g, " ").trim();
      }
    }
  }
  return "";
}

/**
 * 提取页面所有 `<h1>` 可见文本。
 */
export function extractH1Texts(html: string): string[] {
  const stripped = stripNonRenderedHtmlBlocks(html);
  const texts: string[] = [];
  for (const match of stripped.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)) {
    const text = extractVisibleText(match[1] ?? "");
    if (text.length > 0) {
      texts.push(text);
    }
  }
  return texts;
}

/**
 * 检测文本是否包含重复拼接的品牌名前缀（优先使用目录品牌列表调用 `hasDuplicateBrandPrefix`，并叠加通用连续重复前缀检测）。
 */
export function detectDuplicateBrandPrefixText(text: string, brandNames: readonly string[]): string | null {
  for (const brandName of brandNames) {
    if (hasDuplicateBrandPrefix(text, brandName)) {
      return brandName;
    }
  }
  const singleMatch = GENERIC_SINGLE_WORD_REPEAT_REGEX.exec(text);
  if (singleMatch?.[1] !== undefined) {
    return singleMatch[1];
  }
  const twoWordMatch = GENERIC_TWO_WORD_REPEAT_REGEX.exec(text);
  if (twoWordMatch?.[1] !== undefined) {
    return twoWordMatch[1];
  }
  return null;
}

/**
 * 提取页面可见纯文本（剔除 `<script>`（含 JSON-LD）、`<style>`、`<noscript>`、`<svg>`、注释与标签）。
 */
export function extractVisibleText(html: string): string {
  const withoutNonVisible = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(withoutNonVisible).replace(/\s+/g, " ").trim();
}

/**
 * 提取 `<main>...</main>` 区域的可见纯文本（缺省回退至整页可见文本）。
 */
export function extractMainVisibleText(html: string): string {
  const mainMatch = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html);
  return extractVisibleText(mainMatch?.[1] ?? html);
}

/**
 * 对多语文本做大小写归一化与词元切分（英文/拉丁语按单词，CJK 按连续单字/词元兼容切分），构建 5-gram 集合。
 */
export function buildFiveGramSet(text: string): Set<string> {
  const normalized = text.toLowerCase();
  const tokens =
    normalized.match(
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u30FC]|[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu,
    ) ?? [];

  const grams = new Set<string>();
  if (tokens.length === 0) {
    return grams;
  }
  if (tokens.length < 5) {
    grams.add(tokens.join(" "));
    return grams;
  }
  for (let i = 0; i <= tokens.length - 5; i += 1) {
    grams.add(tokens.slice(i, i + 5).join(" "));
  }
  return grams;
}

/**
 * 计算两个集合的 Jaccard 相似度（0..1）。
 */
export function computeJaccardSimilarity(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 && b.size === 0) {
    return 0;
  }
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  let intersection = 0;
  for (const item of smaller) {
    if (larger.has(item)) {
      intersection += 1;
    }
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function htmlHasNoindexMeta(html: string): boolean {
  const withoutScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

  for (const tagMatch of withoutScripts.matchAll(/<meta\b([^>]*)>/gi)) {
    const attrsPart = tagMatch[1] ?? "";
    const attrs = parseTagAttributes(attrsPart);
    const metaName = attrs.get("name")?.trim().toLowerCase();
    if (metaName !== "robots" && metaName !== "googlebot") {
      continue;
    }
    const directives = (attrs.get("content") ?? "")
      .toLowerCase()
      .split(/[,;\s]+/)
      .filter((token) => token.length > 0);
    if (directives.includes("noindex") || directives.includes("none")) {
      return true;
    }
  }
  return false;
}

function parseTagAttributes(attrsPart: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  for (const attrMatch of attrsPart.matchAll(attrRegex)) {
    const attrName = attrMatch[1]?.toLowerCase();
    const attrVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";
    if (attrName !== undefined) {
      attrs.set(attrName, decodeHtmlEntities(attrVal));
    }
  }
  return attrs;
}

/**
 * 提取 HTML 中所有 `<link rel="alternate" hreflang="..." href="...">` 映射表。
 */
export function extractHreflangLinksFromHtml(html: string): Map<string, string> {
  const withoutScripts = stripInlineScriptAndStyleBodies(html);
  const links = new Map<string, string>();

  for (const tagMatch of withoutScripts.matchAll(/<link\b([^>]*)>/gi)) {
    const attrs = parseTagAttributes(tagMatch[1] ?? "");
    const relTokens = (attrs.get("rel") ?? "")
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 0);
    if (!relTokens.includes("alternate")) {
      continue;
    }
    const hreflang = attrs.get("hreflang")?.trim().toLowerCase();
    const href = attrs.get("href")?.trim();
    if (hreflang !== undefined && hreflang !== "" && href !== undefined && href !== "") {
      links.set(hreflang, href);
    }
  }

  return links;
}

/**
 * 校验 `_headers` 中存在针对 `*.workers.dev` 的 `X-Robots-Tag: noindex, nofollow` 规则。
 */
export function headersHasWorkersDevNoindex(headersText: string): boolean {
  const lines = headersText.split(/\r?\n/);
  let inWorkersDevBlock = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }
    const isIndented = /^\s+/.test(rawLine);
    if (!isIndented) {
      inWorkersDevBlock = /workers\.dev/i.test(trimmed);
      continue;
    }
    if (inWorkersDevBlock && /^X-Robots-Tag:\s*noindex\s*,\s*nofollow\b/i.test(trimmed)) {
      return true;
    }
  }
  return false;
}

function pageRoutePathOf(relativeHtmlPath: string): string {
  if (relativeHtmlPath === "index.html") {
    return "/";
  }
  if (relativeHtmlPath.endsWith("/index.html")) {
    return `/${relativeHtmlPath.slice(0, -"index.html".length)}`;
  }
  if (relativeHtmlPath.endsWith(".html")) {
    return `/${relativeHtmlPath.slice(0, -".html".length)}/`;
  }
  return `/${relativeHtmlPath}`;
}

function pageUrlDirectoryOf(relativeHtmlPath: string): string {
  if (relativeHtmlPath === "index.html") {
    return "/";
  }
  if (relativeHtmlPath.endsWith("/index.html")) {
    return `/${relativeHtmlPath.slice(0, -"index.html".length)}`;
  }
  const dir = path.posix.dirname(`/${relativeHtmlPath}`);
  return dir.endsWith("/") ? dir : `${dir}/`;
}

function detectPageLocale(routePath: string): Locale {
  for (const locale of LOCALES) {
    if (locale === "en") {
      continue;
    }
    if (routePath === `/${locale}/` || routePath.startsWith(`/${locale}/`)) {
      return locale;
    }
  }
  return "en";
}

function extractDetailRouteKind(
  routePath: string,
): { readonly category: "rack" | "attachment"; readonly locale: Locale } | null {
  const locale = detectPageLocale(routePath);
  const unlocalized = locale === "en" ? routePath : routePath.slice(locale.length + 1);
  if (/^\/racks\/[^/]+\/$/.test(unlocalized)) {
    return { category: "rack", locale };
  }
  if (/^\/attachments\/[^/]+\/$/.test(unlocalized)) {
    return { category: "attachment", locale };
  }
  return null;
}

function isCoreToolRoute(routePath: string): boolean {
  const normalized = routePath.endsWith("/") ? routePath : `${routePath}/`;
  if (normalized === "/compatibility/" || normalized === "/space-simulator/") {
    return true;
  }
  for (const locale of LOCALES) {
    if (locale === "en") {
      continue;
    }
    if (normalized === `/${locale}/compatibility/` || normalized === `/${locale}/space-simulator/`) {
      return true;
    }
  }
  return false;
}

function isSystemErrorPage(relativeHtmlPath: string): boolean {
  return (
    relativeHtmlPath === "404.html" ||
    relativeHtmlPath === "404/index.html" ||
    relativeHtmlPath.startsWith("_not-found") ||
    relativeHtmlPath.endsWith("/404.html")
  );
}

type ParsedInternalUrlResult =
  | { readonly status: "skip" }
  | { readonly status: "insecure_same_site"; readonly resolvedPath: string }
  | { readonly status: "internal"; readonly resolvedPath: string };

function classifyHtmlUrl(
  decodedUrl: string,
  htmlPageUrlDir: string,
  originUrl: URL | undefined,
): ParsedInternalUrlResult {
  if (decodedUrl === "") {
    return { status: "skip" };
  }
  const lower = decodedUrl.toLowerCase();
  if (
    decodedUrl.startsWith("#") ||
    decodedUrl.startsWith("//") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:") ||
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("blob:")
  ) {
    return { status: "skip" };
  }

  let candidate = decodedUrl;
  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    let parsedTarget: URL;
    try {
      parsedTarget = new URL(decodedUrl);
    } catch {
      return { status: "skip" };
    }

    if (originUrl?.host.toLowerCase() !== parsedTarget.host.toLowerCase()) {
      return { status: "skip" };
    }

    const targetPath = parsedTarget.pathname || "/";
    if (originUrl.protocol === "https:" && parsedTarget.protocol === "http:") {
      return { status: "insecure_same_site", resolvedPath: targetPath };
    }

    candidate = targetPath;
  }

  const withoutQueryOrHash = candidate.replace(/[?#].*$/, "");
  if (withoutQueryOrHash === "") {
    return { status: "skip" };
  }

  const resolvedPath = withoutQueryOrHash.startsWith("/")
    ? path.posix.normalize(withoutQueryOrHash)
    : path.posix.resolve(htmlPageUrlDir, withoutQueryOrHash);

  const preserveTrailingSlash = withoutQueryOrHash.endsWith("/") && !resolvedPath.endsWith("/");
  const finalPath = preserveTrailingSlash ? `${resolvedPath}/` : resolvedPath;

  if (finalPath.startsWith("/cdn-cgi/")) {
    return { status: "skip" };
  }

  return { status: "internal", resolvedPath: finalPath };
}

function normalizeHrefToRoutePath(href: string, originUrl: URL | undefined): string | null {
  try {
    if (href.startsWith("https://") || href.startsWith("http://")) {
      const parsed = new URL(href);
      if (originUrl !== undefined && parsed.host.toLowerCase() !== originUrl.host.toLowerCase()) {
        return null;
      }
      const pathname = parsed.pathname || "/";
      return pathname.endsWith("/") ? pathname : `${pathname}/`;
    }
    if (href.startsWith("/")) {
      const clean = href.replace(/[?#].*$/, "");
      return clean.endsWith("/") ? clean : `${clean}/`;
    }
    return null;
  } catch {
    return null;
  }
}

function resolvesToRouteOrFile(urlPath: string, filesSet: ReadonlySet<string>): boolean {
  const decoded = safeDecodeUriPath(urlPath).replace(/^\/+/, "");
  if (decoded === "") {
    return filesSet.has("index.html");
  }
  if (decoded.endsWith("/")) {
    const trimmed = decoded.replace(/\/+$/, "");
    return filesSet.has(`${trimmed}/index.html`) || filesSet.has(`${trimmed}.html`);
  }
  return filesSet.has(decoded) || filesSet.has(`${decoded}/index.html`) || filesSet.has(`${decoded}.html`);
}

function resolvesToExactAssetFile(urlPath: string, filesSet: ReadonlySet<string>): boolean {
  const decoded = safeDecodeUriPath(urlPath).replace(/^\/+/, "");
  if (decoded === "" || decoded.endsWith("/")) {
    return false;
  }
  return filesSet.has(decoded);
}

function resolvesToExportedHtmlPage(urlPath: string, filesSet: ReadonlySet<string>): boolean {
  const decoded = safeDecodeUriPath(urlPath).replace(/^\/+/, "");
  if (decoded === "") {
    return filesSet.has("index.html");
  }
  if (decoded.endsWith("/")) {
    const trimmed = decoded.replace(/\/+$/, "");
    return filesSet.has(`${trimmed}/index.html`) || filesSet.has(`${trimmed}.html`);
  }
  if (decoded.endsWith(".html")) {
    return filesSet.has(decoded);
  }
  return filesSet.has(`${decoded}/index.html`) || filesSet.has(`${decoded}.html`);
}

function resolveCanonicalRouteForCrawlTarget(urlPath: string, allHtmlRoutes: ReadonlySet<string>): string | null {
  const decoded = safeDecodeUriPath(urlPath);
  if (decoded === "/" || decoded === "/index.html") {
    return allHtmlRoutes.has("/") ? "/" : null;
  }
  if (decoded.endsWith("/index.html")) {
    const route = decoded.slice(0, -"index.html".length);
    return allHtmlRoutes.has(route) ? route : null;
  }
  if (decoded.endsWith(".html")) {
    const route = `${decoded.slice(0, -".html".length)}/`;
    return allHtmlRoutes.has(route) ? route : null;
  }
  const normalized = decoded.endsWith("/") ? decoded : `${decoded}/`;
  return allHtmlRoutes.has(normalized) ? normalized : null;
}

function sampleAdjacentPairIndices(totalPairs: number, maxPairs: number): number[] {
  if (totalPairs <= 0) {
    return [];
  }
  if (totalPairs <= maxPairs) {
    return Array.from({ length: totalPairs }, (_, i) => i);
  }
  const indices: number[] = [];
  const seen = new Set<number>();
  for (let k = 0; k < maxPairs; k += 1) {
    const idx = Math.floor((k * (totalPairs - 1)) / (maxPairs - 1));
    if (!seen.has(idx)) {
      seen.add(idx);
      indices.push(idx);
    }
  }
  return indices;
}

function evaluateCategoryTemplateSimilarity(
  samples: readonly DetailPageMainSample[],
  categoryLabel: string,
  maxAvg: number,
  maxPairThreshold: number,
  errors: StaticExportIssue[],
): TemplateSimilarityCategorySummary {
  const byLocale = new Map<Locale, DetailPageMainSample[]>();
  for (const sample of samples) {
    const list = byLocale.get(sample.locale);
    if (list !== undefined) {
      list.push(sample);
    } else {
      byLocale.set(sample.locale, [sample]);
    }
  }

  let samplePairsCount = 0;
  let totalJaccard = 0;
  let maxJaccard = 0;
  let maxPair: TemplateSimilarityPair | null = null;

  for (const locale of LOCALES) {
    const localeSamples = byLocale.get(locale);
    if (localeSamples === undefined || localeSamples.length < 2) {
      continue;
    }
    localeSamples.sort((a, b) => a.routePath.localeCompare(b.routePath));
    const pairBudget = locale === "en" ? 20 : 8;
    const indices = sampleAdjacentPairIndices(localeSamples.length - 1, pairBudget);

    for (const idx of indices) {
      const left = localeSamples[idx];
      const right = localeSamples[idx + 1];
      if (left === undefined || right === undefined) {
        continue;
      }
      const jaccard = computeJaccardSimilarity(left.fiveGrams, right.fiveGrams);
      samplePairsCount += 1;
      totalJaccard += jaccard;
      if (maxPair === null || jaccard > maxJaccard) {
        maxJaccard = jaccard;
        maxPair = { leftRoute: left.routePath, rightRoute: right.routePath, jaccard };
      }

      if (jaccard >= maxPairThreshold) {
        errors.push({
          code: "HIGH_TEMPLATE_SIMILARITY",
          severity: "error",
          filePath: left.filePath,
          targetUrl: right.routePath,
          message: `High 5-gram Jaccard similarity (${jaccard.toFixed(3)} >= ${maxPairThreshold.toFixed(2)}) between adjacent ${categoryLabel} detail pages ${left.routePath} and ${right.routePath}`,
        });
      }
    }
  }

  const averageJaccard = samplePairsCount > 0 ? totalJaccard / samplePairsCount : 0;
  if (samplePairsCount > 0 && averageJaccard >= maxAvg) {
    errors.push({
      code: "HIGH_TEMPLATE_SIMILARITY",
      severity: "error",
      filePath: maxPair?.leftRoute ?? categoryLabel,
      message: `Average adjacent ${categoryLabel} detail page 5-gram Jaccard similarity is ${averageJaccard.toFixed(3)} across ${String(samplePairsCount)} sampled pair(s), exceeding limit < ${maxAvg.toFixed(2)}`,
    });
  }

  return {
    samplePairsCount,
    averageJaccard,
    maxJaccard,
    maxPair,
  };
}

/**
 * 扫描构建输出目录 `apps/site/out/` 执行全套发布硬门禁：
 * 1. 文件总数预算（告警线 15,000 / 硬阻断线 19,500）与单文件大小上限（< 25 MiB）
 * 2. 私密文件防泄露与必需产物（llms.txt, sitemap.xml, 6 份 sitemap-{locale}.xml, robots.txt, _headers）
 * 3. `_headers` 中 `*.workers.dev` `X-Robots-Tag: noindex, nofollow` 校验
 * 4. 分片 `<sitemapindex>` 与全部 6 个 `sitemap-{locale}.xml` `<loc>` 真实性校验
 * 5. 站内 `<a href>` / 静态资源零死链、规范尾斜杠校验与静态 `<a href>` BFS 爬虫图（0 孤岛、最大深度 ≤ 4）
 * 6. 全站可索引页 `<title>` / `<meta name="description">` 全局唯一性 + 双重品牌名前缀拦截
 * 7. 单品详情页 `<main>` 5-gram Jaccard 模板相似度门禁（均值 < 0.40，任意抽样对 < 0.58）
 * 8. 六语言 `hreflang` 双向对称性与 `x-default` 校验
 * 9. 社区合规扫描：核心工具页零广告脚本、零商业/联盟 chunk 泄漏且可见文本不含独立单词 `App`
 * 10. 目录媒体资产完整性与真实图片覆盖率硬门禁
 */
export async function verifyStaticExportDir(
  outDir: string,
  options?: VerifyStaticExportOptions,
): Promise<VerifyStaticExportReport> {
  const resolvedOutDir = resolve(outDir);
  const warnFiles = options?.warnFiles ?? FILE_COUNT_WARNING_THRESHOLD;
  const maxFiles = options?.maxFiles ?? FILE_COUNT_HARD_LIMIT;
  const maxFileBytes = options?.maxFileBytes ?? WORKERS_STATIC_MAX_FILE_BYTES;
  const requiredFiles = options?.requiredFiles ?? DEFAULT_REQUIRED_OUT_FILES;
  const checkHreflang = options?.checkHreflang ?? true;
  const checkCommunityCompliance = options?.checkCommunityCompliance ?? true;
  const checkCrawlGraph = options?.checkCrawlGraph ?? true;
  const maxCrawlDepth = options?.maxCrawlDepth ?? DEFAULT_MAX_CRAWL_DEPTH;
  const checkSeoUniqueness = options?.checkSeoUniqueness ?? true;
  const checkTemplateSimilarity = options?.checkTemplateSimilarity ?? true;
  const maxAvgTemplateSimilarity = options?.maxAvgTemplateSimilarity ?? DEFAULT_MAX_AVG_TEMPLATE_SIMILARITY;
  const maxPairTemplateSimilarity = options?.maxPairTemplateSimilarity ?? DEFAULT_MAX_PAIR_TEMPLATE_SIMILARITY;

  if (!existsSync(resolvedOutDir)) {
    return {
      ok: false,
      outDir: resolvedOutDir,
      totalFiles: 0,
      htmlFilesCount: 0,
      checkedHreflangPages: 0,
      checkedToolPages: 0,
      maxFileBytesObserved: 0,
      checkedInternalLinks: 0,
      brokenLinks: [],
      orphanPagesCount: 0,
      maxCrawlDepthObserved: 0,
      nonCanonicalTrailingSlashCount: 0,
      duplicateTitlesCount: 0,
      duplicateDescriptionsCount: 0,
      duplicateBrandPrefixCount: 0,
      templateSimilaritySummary: createEmptySimilaritySummary(),
      errors: [
        {
          code: "OUT_DIR_MISSING",
          severity: "error",
          filePath: resolvedOutDir,
          message: `Static export directory does not exist: ${resolvedOutDir}`,
        },
      ],
      warnings: [],
    };
  }

  const files = await scanDirectoryFiles(resolvedOutDir);
  const filesSet = new Set(files.map((f) => f.relativePath));
  const errors: StaticExportIssue[] = [];
  const warnings: StaticExportIssue[] = [];
  const brokenLinks: BrokenLinkEntry[] = [];
  let checkedInternalLinks = 0;

  let catalogBundle: CatalogCoreBundle | undefined;
  if (options?.catalogCorePath !== undefined && existsSync(options.catalogCorePath)) {
    const rawCore = JSON.parse(await readFile(options.catalogCorePath, "utf8")) as unknown;
    catalogBundle = CatalogCoreBundleSchema.parse(rawCore);
  }
  const knownBrandNames = catalogBundle?.brands.map((brand) => brand.name) ?? [];

  // 1. File count budget check
  if (files.length >= maxFiles) {
    errors.push({
      code: "FILE_COUNT_EXCEEDED",
      severity: "error",
      filePath: "",
      message: `Export contains ${String(files.length)} files, reaching or exceeding hard budget limit (${String(maxFiles)})`,
    });
  } else if (files.length >= warnFiles) {
    warnings.push({
      code: "FILE_COUNT_WARNING",
      severity: "warning",
      filePath: "",
      message: `Export contains ${String(files.length)} files, reaching warning threshold (${String(warnFiles)} / hard limit ${String(maxFiles)})`,
    });
  }

  // 2. Single file size & private artifact checks
  let maxFileBytesObserved = 0;
  for (const file of files) {
    if (file.bytes > maxFileBytesObserved) {
      maxFileBytesObserved = file.bytes;
    }
    if (file.bytes >= maxFileBytes) {
      const mib = (file.bytes / (1024 * 1024)).toFixed(2);
      errors.push({
        code: "FILE_SIZE_EXCEEDED",
        severity: "error",
        filePath: file.relativePath,
        message: `File size ${mib} MiB reaches or exceeds Cloudflare Workers 25 MiB single-file limit`,
      });
    }
    if (PRIVATE_ARTIFACT_PATTERNS.some((pattern) => pattern.test(file.relativePath))) {
      errors.push({
        code: "PRIVATE_FILE_LEAKED",
        severity: "error",
        filePath: file.relativePath,
        message: `Private local file must not be included in public static export: ${file.relativePath}`,
      });
    }
  }

  // 3. Required artifacts & _headers check
  for (const requiredFile of requiredFiles) {
    if (!filesSet.has(requiredFile)) {
      errors.push({
        code: "MISSING_REQUIRED_FILE",
        severity: "error",
        filePath: requiredFile,
        message: `Required export artifact is missing: ${requiredFile}`,
      });
    }
  }

  if (filesSet.has("_headers")) {
    const headersText = await readFile(join(resolvedOutDir, "_headers"), "utf8");
    if (!headersHasWorkersDevNoindex(headersText)) {
      errors.push({
        code: "INVALID_HEADERS",
        severity: "error",
        filePath: "_headers",
        message: "_headers must configure `X-Robots-Tag: noindex, nofollow` for `*.workers.dev` preview domains",
      });
    }
  }

  // 4. Sharded sitemap index (<sitemapindex>) & 6 locale child sitemap <loc> validation
  let sitemapText: string | undefined;
  if (filesSet.has("sitemap.xml")) {
    sitemapText = await readFile(join(resolvedOutDir, "sitemap.xml"), "utf8");
  }

  const rawOrigin =
    options?.siteUrl !== undefined
      ? options.siteUrl.trim().replace(/\/+$/, "")
      : sitemapText !== undefined
        ? detectOriginFromSitemap(sitemapText)
        : undefined;

  let originUrl: URL | undefined;
  if (rawOrigin !== undefined) {
    try {
      originUrl = new URL(rawOrigin);
    } catch {
      originUrl = undefined;
    }
  }

  if (sitemapText !== undefined) {
    if (!sitemapText.includes("<sitemapindex")) {
      errors.push({
        code: "SITEMAP_INVALID_INDEX",
        severity: "error",
        filePath: "sitemap.xml",
        message:
          "sitemap.xml must be a valid <sitemapindex> referencing all 6 locale sitemaps (sitemap-en.xml .. sitemap-zh.xml)",
      });
    } else {
      const childLocs = parseSitemapIndexLocs(sitemapText);
      const referencedChildFiles = new Set<string>();
      const validatedChildFiles = new Set<string>();

      for (const rawChildLoc of childLocs) {
        checkedInternalLinks += 1;

        let parsedChildLoc: URL | undefined;
        try {
          parsedChildLoc = new URL(rawChildLoc);
        } catch {
          parsedChildLoc = undefined;
        }

        if (parsedChildLoc === undefined) {
          brokenLinks.push({ sourceFile: "sitemap.xml", hrefOrSrc: rawChildLoc, resolvedPath: rawChildLoc });
          errors.push({
            code: "SITEMAP_BROKEN_LOC",
            severity: "error",
            filePath: "sitemap.xml",
            targetUrl: rawChildLoc,
            message: `Invalid child sitemap <loc> URL "${rawChildLoc}" in sitemap.xml`,
          });
          continue;
        }

        if (parsedChildLoc.protocol === "http:") {
          const locPath = parsedChildLoc.pathname || "/";
          brokenLinks.push({ sourceFile: "sitemap.xml", hrefOrSrc: rawChildLoc, resolvedPath: locPath });
          errors.push({
            code: "INSECURE_INTERNAL_LINK",
            severity: "error",
            filePath: "sitemap.xml",
            targetUrl: rawChildLoc,
            message: `Insecure http:// child sitemap <loc> "${rawChildLoc}" in sitemap.xml`,
          });
          continue;
        }

        if (originUrl !== undefined && parsedChildLoc.host.toLowerCase() !== originUrl.host.toLowerCase()) {
          const locPath = parsedChildLoc.pathname || "/";
          brokenLinks.push({ sourceFile: "sitemap.xml", hrefOrSrc: rawChildLoc, resolvedPath: locPath });
          errors.push({
            code: "SITEMAP_BROKEN_LOC",
            severity: "error",
            filePath: "sitemap.xml",
            targetUrl: rawChildLoc,
            message: `Child sitemap <loc> "${rawChildLoc}" does not match site host "${originUrl.host}"`,
          });
          continue;
        }

        const childRelPath = safeDecodeUriPath(parsedChildLoc.pathname).replace(/^\/+/, "");
        referencedChildFiles.add(childRelPath);

        if (childRelPath === "" || !filesSet.has(childRelPath)) {
          brokenLinks.push({
            sourceFile: "sitemap.xml",
            hrefOrSrc: rawChildLoc,
            resolvedPath: parsedChildLoc.pathname || "/",
          });
          errors.push({
            code: "SITEMAP_BROKEN_LOC",
            severity: "error",
            filePath: "sitemap.xml",
            targetUrl: parsedChildLoc.pathname || "/",
            message: `Child sitemap "${rawChildLoc}" referenced by sitemap.xml does not exist in export directory`,
          });
          continue;
        }

        if (validatedChildFiles.has(childRelPath)) {
          continue;
        }
        validatedChildFiles.add(childRelPath);

        const childXml = await readFile(join(resolvedOutDir, ...childRelPath.split("/")), "utf8");
        if (!childXml.includes("<urlset")) {
          errors.push({
            code: "SITEMAP_BROKEN_LOC",
            severity: "error",
            filePath: childRelPath,
            message: `Child sitemap "${childRelPath}" does not contain a valid <urlset> document`,
          });
          continue;
        }

        for (const urlBlockMatch of childXml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)) {
          const urlBlock = urlBlockMatch[1] ?? "";
          const rawLocMatch = /<loc>([^<]*)<\/loc>/i.exec(urlBlock);
          if (rawLocMatch === null) {
            continue;
          }
          const rawLoc = decodeHtmlEntities((rawLocMatch[1] ?? "").trim());
          checkedInternalLinks += 1;

          let parsedLoc: URL | undefined;
          try {
            parsedLoc = new URL(rawLoc);
          } catch {
            parsedLoc = undefined;
          }

          if (parsedLoc === undefined) {
            brokenLinks.push({ sourceFile: childRelPath, hrefOrSrc: rawLoc, resolvedPath: rawLoc });
            errors.push({
              code: "SITEMAP_BROKEN_LOC",
              severity: "error",
              filePath: childRelPath,
              targetUrl: rawLoc,
              message: `Invalid <loc> URL "${rawLoc}" in ${childRelPath}`,
            });
            continue;
          }

          if (parsedLoc.protocol === "http:") {
            const locPath = parsedLoc.pathname || "/";
            brokenLinks.push({ sourceFile: childRelPath, hrefOrSrc: rawLoc, resolvedPath: locPath });
            errors.push({
              code: "INSECURE_INTERNAL_LINK",
              severity: "error",
              filePath: childRelPath,
              targetUrl: rawLoc,
              message: `Insecure http:// <loc> "${rawLoc}" in ${childRelPath}`,
            });
            continue;
          }

          if (originUrl !== undefined && parsedLoc.host.toLowerCase() !== originUrl.host.toLowerCase()) {
            const locPath = parsedLoc.pathname || "/";
            brokenLinks.push({ sourceFile: childRelPath, hrefOrSrc: rawLoc, resolvedPath: locPath });
            errors.push({
              code: "SITEMAP_BROKEN_LOC",
              severity: "error",
              filePath: childRelPath,
              targetUrl: rawLoc,
              message: `Sitemap <loc> "${rawLoc}" in ${childRelPath} does not match site host "${originUrl.host}"`,
            });
            continue;
          }

          const locPathname = parsedLoc.pathname || "/";
          if (!resolvesToExportedHtmlPage(locPathname, filesSet)) {
            brokenLinks.push({ sourceFile: childRelPath, hrefOrSrc: rawLoc, resolvedPath: locPathname });
            errors.push({
              code: "SITEMAP_BROKEN_LOC",
              severity: "error",
              filePath: childRelPath,
              targetUrl: locPathname,
              message: `Sitemap <loc> "${rawLoc}" in ${childRelPath} points to missing exported HTML page (${locPathname})`,
            });
          }
        }
      }

      for (const locale of LOCALES) {
        const expectedShardFile = getLocaleSitemapFilename(locale);
        if (!referencedChildFiles.has(expectedShardFile)) {
          errors.push({
            code: "SITEMAP_INVALID_INDEX",
            severity: "error",
            filePath: "sitemap.xml",
            targetUrl: `/${expectedShardFile}`,
            message: `sitemap.xml is missing required <sitemap> reference for locale "${locale}" (${expectedShardFile})`,
          });
        }
      }
    }
  }

  // 5. Scan HTML pages: internal links, crawl graph, trailing-slash canonicality, SEO uniqueness, similarity, hreflang, community compliance
  const htmlFiles = files.filter((f) => f.relativePath.endsWith(".html"));
  const allHtmlRoutes = new Set<string>(htmlFiles.map((f) => pageRoutePathOf(f.relativePath)));
  const indexableFileByRoute = new Map<string, string>();
  const indexablePagesByRoute = new Map<string, ParsedPageHreflang>();
  const outboundLinksByRoute = new Map<string, Set<string>>();
  const pagesByTitle = new Map<string, { readonly routePath: string; readonly filePath: string }[]>();
  const pagesByDescription = new Map<string, { readonly routePath: string; readonly filePath: string }[]>();
  const rackMainSamples: DetailPageMainSample[] = [];
  const attachmentMainSamples: DetailPageMainSample[] = [];

  const checkedToolChunkFindings = new Map<
    string,
    readonly { readonly code: "TOOL_PAGE_AD_DETECTED" | "TOOL_PAGE_COMMERCE_CHUNK_LEAK"; readonly label: string }[]
  >();
  let checkedToolPages = 0;
  let nonCanonicalTrailingSlashCount = 0;
  let duplicateBrandPrefixCount = 0;

  for (const htmlFile of htmlFiles) {
    const htmlContent = await readFile(join(resolvedOutDir, ...htmlFile.relativePath.split("/")), "utf8");
    const pageUrlDir = pageUrlDirectoryOf(htmlFile.relativePath);
    const routePath = pageRoutePathOf(htmlFile.relativePath);
    const references = extractHtmlReferences(htmlContent);

    for (const ref of references) {
      const classified = classifyHtmlUrl(ref.rawUrl, pageUrlDir, originUrl);
      if (classified.status === "skip") {
        continue;
      }
      checkedInternalLinks += 1;

      if (classified.status === "insecure_same_site") {
        brokenLinks.push({
          sourceFile: htmlFile.relativePath,
          hrefOrSrc: ref.rawUrl,
          resolvedPath: classified.resolvedPath,
        });
        errors.push({
          code: "INSECURE_INTERNAL_LINK",
          severity: "error",
          filePath: htmlFile.relativePath,
          targetUrl: ref.rawUrl,
          message: `Same-site insecure http:// link "${ref.rawUrl}" in ${htmlFile.relativePath}`,
        });
        continue;
      }

      const exists =
        ref.kind === "asset"
          ? resolvesToExactAssetFile(classified.resolvedPath, filesSet)
          : resolvesToRouteOrFile(classified.resolvedPath, filesSet);

      if (!exists) {
        brokenLinks.push({
          sourceFile: htmlFile.relativePath,
          hrefOrSrc: ref.rawUrl,
          resolvedPath: classified.resolvedPath,
        });
        errors.push({
          code: "BROKEN_INTERNAL_LINK",
          severity: "error",
          filePath: htmlFile.relativePath,
          targetUrl: classified.resolvedPath,
          message: `Broken internal ${ref.kind} reference "${ref.rawUrl}" (resolved to "${classified.resolvedPath}") in ${htmlFile.relativePath}`,
        });
      }
    }

    // Extract static <a href> links for BFS crawl graph & trailing-slash canonicality check
    if (checkCrawlGraph) {
      const anchorHrefs = extractAnchorHrefs(htmlContent);
      let outbound = outboundLinksByRoute.get(routePath);
      if (outbound === undefined) {
        outbound = new Set<string>();
        outboundLinksByRoute.set(routePath, outbound);
      }

      for (const rawHref of anchorHrefs) {
        const classified = classifyHtmlUrl(rawHref, pageUrlDir, originUrl);
        if (classified.status !== "internal") {
          continue;
        }
        const resolvedUrlPath = classified.resolvedPath;
        if (NON_HTML_STATIC_EXT_REGEX.test(resolvedUrlPath)) {
          continue;
        }

        if (!resolvedUrlPath.endsWith("/")) {
          nonCanonicalTrailingSlashCount += 1;
          errors.push({
            code: "NON_CANONICAL_TRAILING_SLASH",
            severity: "error",
            filePath: htmlFile.relativePath,
            targetUrl: rawHref,
            message: `Internal HTML anchor href "${rawHref}" (resolved to "${resolvedUrlPath}") in ${htmlFile.relativePath} must end with a trailing slash "/"`,
          });
        }

        const targetRoute = resolveCanonicalRouteForCrawlTarget(resolvedUrlPath, allHtmlRoutes);
        if (targetRoute !== null) {
          outbound.add(targetRoute);
        }
      }
    }

    const isIndexable = !isSystemErrorPage(htmlFile.relativePath) && !htmlHasNoindexMeta(htmlContent);

    if (isIndexable) {
      indexableFileByRoute.set(routePath, htmlFile.relativePath);

      if (checkHreflang) {
        const hreflangMap = extractHreflangLinksFromHtml(htmlContent);
        const locale = detectPageLocale(routePath);
        indexablePagesByRoute.set(routePath, {
          filePath: htmlFile.relativePath,
          routePath,
          locale,
          links: hreflangMap,
        });
      }

      if (checkSeoUniqueness) {
        const pageTitle = extractPageTitle(htmlContent);
        if (pageTitle === "") {
          errors.push({
            code: "MISSING_PAGE_TITLE",
            severity: "error",
            filePath: htmlFile.relativePath,
            targetUrl: routePath,
            message: `Indexable page ${routePath} is missing a non-empty <title> element`,
          });
        } else {
          const list = pagesByTitle.get(pageTitle);
          if (list !== undefined) {
            list.push({ routePath, filePath: htmlFile.relativePath });
          } else {
            pagesByTitle.set(pageTitle, [{ routePath, filePath: htmlFile.relativePath }]);
          }

          const duplicateInTitle = detectDuplicateBrandPrefixText(pageTitle, knownBrandNames);
          if (duplicateInTitle !== null) {
            duplicateBrandPrefixCount += 1;
            errors.push({
              code: "DUPLICATE_BRAND_PREFIX",
              severity: "error",
              filePath: htmlFile.relativePath,
              targetUrl: routePath,
              message: `Page ${routePath} <title> contains duplicated brand prefix "${duplicateInTitle}": "${pageTitle}"`,
            });
          }
        }

        const metaDescription = extractMetaDescription(htmlContent);
        if (metaDescription === "") {
          errors.push({
            code: "MISSING_META_DESCRIPTION",
            severity: "error",
            filePath: htmlFile.relativePath,
            targetUrl: routePath,
            message: `Indexable page ${routePath} is missing a non-empty <meta name="description"> tag`,
          });
        } else {
          const list = pagesByDescription.get(metaDescription);
          if (list !== undefined) {
            list.push({ routePath, filePath: htmlFile.relativePath });
          } else {
            pagesByDescription.set(metaDescription, [{ routePath, filePath: htmlFile.relativePath }]);
          }
        }

        const h1Texts = extractH1Texts(htmlContent);
        for (const h1Text of h1Texts) {
          const duplicateInH1 = detectDuplicateBrandPrefixText(h1Text, knownBrandNames);
          if (duplicateInH1 !== null) {
            duplicateBrandPrefixCount += 1;
            errors.push({
              code: "DUPLICATE_BRAND_PREFIX",
              severity: "error",
              filePath: htmlFile.relativePath,
              targetUrl: routePath,
              message: `Page ${routePath} <h1> contains duplicated brand prefix "${duplicateInH1}": "${h1Text}"`,
            });
          }
        }
      }

      if (checkTemplateSimilarity) {
        const detailKind = extractDetailRouteKind(routePath);
        if (detailKind !== null) {
          const mainText = extractMainVisibleText(htmlContent);
          const sample: DetailPageMainSample = {
            filePath: htmlFile.relativePath,
            routePath,
            locale: detailKind.locale,
            category: detailKind.category,
            fiveGrams: buildFiveGramSet(mainText),
          };
          if (detailKind.category === "rack") {
            rackMainSamples.push(sample);
          } else {
            attachmentMainSamples.push(sample);
          }
        }
      }
    }

    if (checkCommunityCompliance && isCoreToolRoute(routePath)) {
      checkedToolPages += 1;
      for (const adPattern of AD_SCRIPT_PATTERNS) {
        if (adPattern.regex.test(htmlContent)) {
          errors.push({
            code: "TOOL_PAGE_AD_DETECTED",
            severity: "error",
            filePath: htmlFile.relativePath,
            message: `Core tool page ${routePath} contains prohibited ad script signature (${adPattern.label})`,
          });
        }
      }

      for (const leakPattern of TOOL_COMMERCE_LEAK_PATTERNS) {
        if (leakPattern.regex.test(htmlContent)) {
          errors.push({
            code: "TOOL_PAGE_COMMERCE_CHUNK_LEAK",
            severity: "error",
            filePath: htmlFile.relativePath,
            message: `Core tool page ${routePath} HTML contains prohibited commerce/affiliate signature (${leakPattern.label})`,
          });
        }
      }

      const chunkPaths = extractLocalNextScriptChunks(htmlContent);
      for (const chunkRelPath of chunkPaths) {
        if (!filesSet.has(chunkRelPath)) {
          continue;
        }
        let findings = checkedToolChunkFindings.get(chunkRelPath);
        if (findings === undefined) {
          const chunkSource = await readFile(join(resolvedOutDir, ...chunkRelPath.split("/")), "utf8");
          const chunkHits: {
            readonly code: "TOOL_PAGE_AD_DETECTED" | "TOOL_PAGE_COMMERCE_CHUNK_LEAK";
            readonly label: string;
          }[] = [];
          for (const adPattern of AD_SCRIPT_PATTERNS) {
            if (adPattern.regex.test(chunkSource)) {
              chunkHits.push({ code: "TOOL_PAGE_AD_DETECTED", label: adPattern.label });
            }
          }
          for (const leakPattern of TOOL_COMMERCE_LEAK_PATTERNS) {
            if (leakPattern.regex.test(chunkSource)) {
              chunkHits.push({ code: "TOOL_PAGE_COMMERCE_CHUNK_LEAK", label: leakPattern.label });
            }
          }
          findings = chunkHits;
          checkedToolChunkFindings.set(chunkRelPath, findings);
        }

        for (const hit of findings) {
          errors.push({
            code: hit.code,
            severity: "error",
            filePath: `${htmlFile.relativePath} -> ${chunkRelPath}`,
            message: `Core tool page ${routePath} loads JS chunk ${chunkRelPath} containing prohibited signature (${hit.label})`,
          });
        }
      }

      const visibleText = extractVisibleText(htmlContent);
      if (STANDALONE_APP_WORD_REGEX.test(visibleText)) {
        errors.push({
          code: "FORBIDDEN_COPY_APP",
          severity: "error",
          filePath: htmlFile.relativePath,
          message: `Core tool page ${routePath} visible text contains forbidden standalone word "App"`,
        });
      }
    }
  }

  // 5a. Static <a href> BFS crawl graph gate: 0 orphans & max click depth <= maxCrawlDepth
  let orphanPagesCount = 0;
  let maxCrawlDepthObserved = 0;
  if (checkCrawlGraph && indexableFileByRoute.size > 0) {
    const depthByRoute = new Map<string, number>();
    if (allHtmlRoutes.has("/")) {
      depthByRoute.set("/", 0);
      const queue: string[] = ["/"];
      let head = 0;
      while (head < queue.length) {
        const current = queue[head];
        head += 1;
        if (current === undefined) {
          continue;
        }
        const currentDepth = depthByRoute.get(current) ?? 0;
        const neighbors = outboundLinksByRoute.get(current);
        if (neighbors === undefined) {
          continue;
        }
        for (const next of neighbors) {
          if (!depthByRoute.has(next)) {
            depthByRoute.set(next, currentDepth + 1);
            queue.push(next);
          }
        }
      }
    }

    for (const [routePath, filePath] of indexableFileByRoute.entries()) {
      const depth = depthByRoute.get(routePath);
      if (depth === undefined) {
        orphanPagesCount += 1;
        errors.push({
          code: "ORPHAN_PAGE",
          severity: "error",
          filePath,
          targetUrl: routePath,
          message: `Indexable page ${routePath} is unreachable from "/" via static <a href> links (orphan page)`,
        });
        continue;
      }

      if (depth > maxCrawlDepthObserved) {
        maxCrawlDepthObserved = depth;
      }
      if (depth > maxCrawlDepth) {
        errors.push({
          code: "MAX_CRAWL_DEPTH_EXCEEDED",
          severity: "error",
          filePath,
          targetUrl: routePath,
          message: `Indexable page ${routePath} has click depth ${String(depth)} from "/", exceeding maximum allowed depth ${String(maxCrawlDepth)}`,
        });
      }
    }
  }

  // 5b. Global <title> & <meta name="description"> uniqueness check
  let duplicateTitlesCount = 0;
  let duplicateDescriptionsCount = 0;
  if (checkSeoUniqueness) {
    for (const [title, pages] of pagesByTitle.entries()) {
      if (pages.length > 1) {
        duplicateTitlesCount += 1;
        const firstPage = pages[0];
        const routeList = pages.map((p) => p.routePath).join(", ");
        errors.push({
          code: "DUPLICATE_PAGE_TITLE",
          severity: "error",
          filePath: firstPage?.filePath ?? "",
          ...(firstPage !== undefined ? { targetUrl: firstPage.routePath } : {}),
          message: `Duplicate <title> "${title}" shared by ${String(pages.length)} indexable pages: ${routeList}`,
        });
      }
    }

    for (const [description, pages] of pagesByDescription.entries()) {
      if (pages.length > 1) {
        duplicateDescriptionsCount += 1;
        const firstPage = pages[0];
        const routeList = pages.map((p) => p.routePath).join(", ");
        errors.push({
          code: "DUPLICATE_META_DESCRIPTION",
          severity: "error",
          filePath: firstPage?.filePath ?? "",
          ...(firstPage !== undefined ? { targetUrl: firstPage.routePath } : {}),
          message: `Duplicate <meta name="description"> "${description}" shared by ${String(pages.length)} indexable pages: ${routeList}`,
        });
      }
    }
  }

  // 5c. Detail page <main> 5-gram Jaccard similarity gate
  const templateSimilaritySummary: TemplateSimilaritySummary = checkTemplateSimilarity
    ? {
        racks: evaluateCategoryTemplateSimilarity(
          rackMainSamples,
          "rack",
          maxAvgTemplateSimilarity,
          maxPairTemplateSimilarity,
          errors,
        ),
        attachments: evaluateCategoryTemplateSimilarity(
          attachmentMainSamples,
          "attachment",
          maxAvgTemplateSimilarity,
          maxPairTemplateSimilarity,
          errors,
        ),
      }
    : createEmptySimilaritySummary();

  // 5d. Scan text/code export artifacts for leaked local machine absolute paths
  const TEXT_EXPORT_EXT_REGEX = /\.(?:html|json|md|csv|txt|xml|js)$/i;
  for (const file of files) {
    if (!TEXT_EXPORT_EXT_REGEX.test(file.relativePath)) {
      continue;
    }
    const content = await readFile(join(resolvedOutDir, ...file.relativePath.split("/")), "utf8");
    for (const pathPattern of LOCAL_PATH_LEAK_PATTERNS) {
      if (pathPattern.regex.test(content)) {
        errors.push({
          code: "LOCAL_PATH_LEAKED",
          severity: "error",
          filePath: file.relativePath,
          message: `Exported file ${file.relativePath} leaks local filesystem path (${pathPattern.label})`,
        });
        break;
      }
    }
  }

  // 6. Verify 6-language hreflang completeness, x-default, and bidirectional symmetry
  if (checkHreflang) {
    const requiredHreflangs: readonly string[] = [...LOCALES, "x-default"];
    for (const page of indexablePagesByRoute.values()) {
      const missingHreflangs = requiredHreflangs.filter((code) => !page.links.has(code));
      if (missingHreflangs.length > 0) {
        errors.push({
          code: "HREFLANG_INCOMPLETE",
          severity: "error",
          filePath: page.filePath,
          message: `Page ${page.routePath} is missing required hreflang link(s): ${missingHreflangs.join(", ")}`,
        });
        continue;
      }

      const selfHref = page.links.get(page.locale);
      const selfRoute = selfHref !== undefined ? normalizeHrefToRoutePath(selfHref, originUrl) : null;
      if (selfRoute !== page.routePath) {
        errors.push({
          code: "HREFLANG_SELF_MISMATCH",
          severity: "error",
          filePath: page.filePath,
          message: `Page ${page.routePath} self hreflang="${page.locale}" points to "${selfHref ?? ""}" instead of "${page.routePath}"`,
        });
      }

      const enHref = page.links.get("en");
      const xDefaultHref = page.links.get("x-default");
      if (xDefaultHref !== enHref) {
        errors.push({
          code: "HREFLANG_XDEFAULT_MISMATCH",
          severity: "error",
          filePath: page.filePath,
          message: `Page ${page.routePath} hreflang="x-default" (${xDefaultHref ?? ""}) does not match hreflang="en" (${enHref ?? ""})`,
        });
      }

      for (const targetLocale of LOCALES) {
        const targetHref = page.links.get(targetLocale);
        if (targetHref === undefined) {
          continue;
        }
        const targetRoute = normalizeHrefToRoutePath(targetHref, originUrl);
        if (targetRoute === null) {
          errors.push({
            code: "HREFLANG_TARGET_MISSING",
            severity: "error",
            filePath: page.filePath,
            targetUrl: targetHref,
            message: `Page ${page.routePath} hreflang="${targetLocale}" has invalid or cross-origin URL "${targetHref}"`,
          });
          continue;
        }

        const targetPage = indexablePagesByRoute.get(targetRoute);
        if (targetPage === undefined) {
          errors.push({
            code: "HREFLANG_TARGET_MISSING",
            severity: "error",
            filePath: page.filePath,
            targetUrl: targetRoute,
            message: `Page ${page.routePath} hreflang="${targetLocale}" points to missing indexable page "${targetRoute}"`,
          });
          continue;
        }

        const backHref = targetPage.links.get(page.locale);
        const backRoute = backHref !== undefined ? normalizeHrefToRoutePath(backHref, originUrl) : null;
        if (backRoute !== page.routePath) {
          errors.push({
            code: "HREFLANG_ASYMMETRIC",
            severity: "error",
            filePath: page.filePath,
            targetUrl: targetRoute,
            message: `Asymmetric hreflang: ${page.routePath} (${page.locale}) links to ${targetRoute} (${targetLocale}), but ${targetRoute} does not link back to ${page.routePath}`,
          });
        }

        const targetXDefault = targetPage.links.get("x-default");
        if (targetXDefault !== xDefaultHref) {
          errors.push({
            code: "HREFLANG_ASYMMETRIC",
            severity: "error",
            filePath: page.filePath,
            targetUrl: targetRoute,
            message: `Inconsistent x-default between ${page.routePath} (${xDefaultHref ?? ""}) and ${targetRoute} (${targetXDefault ?? ""})`,
          });
        }
      }
    }
  }

  // 7. Verify referenced catalog-images/*.webp & brand-marks/*.webp exist in out/, plus optional real-image coverage gate
  if (catalogBundle !== undefined && options?.catalogCorePath !== undefined) {
    const checkAssetRef = (assetPath: string | null | undefined, ownerLabel: string): void => {
      if (assetPath === null || assetPath === undefined) {
        return;
      }
      const normalized = safeDecodeUriPath(assetPath).replace(/^\/+/, "");
      if (
        (normalized.startsWith("catalog-images/") || normalized.startsWith("brand-marks/")) &&
        normalized.toLowerCase().endsWith(".webp") &&
        !filesSet.has(normalized)
      ) {
        errors.push({
          code: "MISSING_CATALOG_MEDIA_ASSET",
          severity: "error",
          filePath: normalized,
          targetUrl: assetPath,
          message: `Catalog media asset "${assetPath}" referenced by ${ownerLabel} is missing from static export directory`,
        });
      }
    };

    for (const brand of catalogBundle.brands) {
      checkAssetRef(brand.logo_mark?.src, `brand:${brand.slug}.logo_mark`);
      checkAssetRef(brand.icon_mark?.src, `brand:${brand.slug}.icon_mark`);
    }
    for (const model of catalogBundle.rack_models) {
      checkAssetRef(model.image_public_path, `rack:${model.slug}.image_public_path`);
      checkAssetRef(model.image_meta?.src, `rack:${model.slug}.image_meta.src`);
      checkAssetRef(model.image_meta?.thumb_src, `rack:${model.slug}.image_meta.thumb_src`);
    }
    for (const attachment of catalogBundle.attachments) {
      checkAssetRef(attachment.image_public_path, `attachment:${attachment.slug}.image_public_path`);
      checkAssetRef(attachment.image_meta?.src, `attachment:${attachment.slug}.image_meta.src`);
      checkAssetRef(attachment.image_meta?.thumb_src, `attachment:${attachment.slug}.image_meta.thumb_src`);
    }

    if (options.checkImageCoverage ?? true) {
      const coverage = evaluateImageCoverageGate(catalogBundle);
      for (const coverageError of coverage.errors) {
        errors.push({
          code: "IMAGE_COVERAGE_BELOW_THRESHOLD",
          severity: "error",
          filePath: options.catalogCorePath,
          message: coverageError,
        });
      }
    }
  }

  return {
    ok: errors.length === 0,
    outDir: resolvedOutDir,
    totalFiles: files.length,
    htmlFilesCount: htmlFiles.length,
    checkedHreflangPages: indexablePagesByRoute.size,
    checkedToolPages,
    maxFileBytesObserved,
    checkedInternalLinks,
    brokenLinks,
    orphanPagesCount,
    maxCrawlDepthObserved,
    nonCanonicalTrailingSlashCount,
    duplicateTitlesCount,
    duplicateDescriptionsCount,
    duplicateBrandPrefixCount,
    templateSimilaritySummary,
    errors,
    warnings,
  };
}
