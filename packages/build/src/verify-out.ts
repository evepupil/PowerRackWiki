import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path, { join, resolve } from "node:path";
import { CatalogCoreBundleSchema, LOCALES, type Locale } from "@powerrack/catalog";
import { evaluateImageCoverageGate } from "./export-catalog.js";

export const FILE_COUNT_WARNING_THRESHOLD = 15_000;
export const FILE_COUNT_HARD_LIMIT = 19_500;
export const WORKERS_STATIC_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const DEFAULT_REQUIRED_OUT_FILES = ["llms.txt", "sitemap.xml", "robots.txt", "_headers"] as const;

export type StaticExportIssueCode =
  | "OUT_DIR_MISSING"
  | "FILE_COUNT_WARNING"
  | "FILE_COUNT_EXCEEDED"
  | "FILE_SIZE_EXCEEDED"
  | "PRIVATE_FILE_LEAKED"
  | "MISSING_REQUIRED_FILE"
  | "INVALID_HEADERS"
  | "INSECURE_INTERNAL_LINK"
  | "SITEMAP_BROKEN_LOC"
  | "BROKEN_INTERNAL_LINK"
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

export interface VerifyStaticExportOptions {
  readonly siteUrl?: string;
  readonly warnFiles?: number;
  readonly maxFiles?: number;
  readonly maxFileBytes?: number;
  readonly requiredFiles?: readonly string[];
  readonly checkHreflang?: boolean;
  readonly checkCommunityCompliance?: boolean;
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

const PRIVATE_ARTIFACT_PATTERNS = [
  /\.(sqlite3?|db)(-wal|-shm|-journal)?$/i,
  /(^|\/)\.env(\.|$)/i,
  /(^|\/)(inbox|backups?)\//i,
];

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
  const firstLoc = /<loc>([^<]+)<\/loc>/.exec(sitemapXml)?.[1];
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

/**
 * 扫描构建输出目录 `apps/site/out/` 执行全套发布门禁：
 * 1. 文件总数预算（告警线 15,000 / 硬阻断线 19,500）与单文件大小上限（< 25 MiB）
 * 2. 私密文件防泄露与必需产物（llms.txt, sitemap.xml, robots.txt, _headers）
 * 3. `_headers` 中 `*.workers.dev` `X-Robots-Tag: noindex, nofollow` 校验
 * 4. 站内 `<a href>` / 静态资源零死链与 sitemap `<loc>` 真实性校验
 * 5. 六语言 `hreflang` 双向对称性与 `x-default` 校验
 * 6. 社区合规扫描：核心工具页（`/compatibility/` 与 `/space-simulator/` 及其外语页）零广告脚本且可见文本不含独立单词 `App`（自动忽略 JSON-LD 中的 `WebApplication`）。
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

  // 4. Sitemap origin & <loc> validation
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
    for (const locMatch of sitemapText.matchAll(/<loc>([^<]*)<\/loc>/gi)) {
      const rawLoc = decodeHtmlEntities((locMatch[1] ?? "").trim());
      checkedInternalLinks += 1;

      let parsedLoc: URL | undefined;
      try {
        parsedLoc = new URL(rawLoc);
      } catch {
        parsedLoc = undefined;
      }

      if (parsedLoc === undefined) {
        brokenLinks.push({ sourceFile: "sitemap.xml", hrefOrSrc: rawLoc, resolvedPath: rawLoc });
        errors.push({
          code: "SITEMAP_BROKEN_LOC",
          severity: "error",
          filePath: "sitemap.xml",
          targetUrl: rawLoc,
          message: `Invalid <loc> URL "${rawLoc}" in sitemap.xml`,
        });
        continue;
      }

      if (parsedLoc.protocol === "http:") {
        const locPath = parsedLoc.pathname || "/";
        brokenLinks.push({ sourceFile: "sitemap.xml", hrefOrSrc: rawLoc, resolvedPath: locPath });
        errors.push({
          code: "INSECURE_INTERNAL_LINK",
          severity: "error",
          filePath: "sitemap.xml",
          targetUrl: rawLoc,
          message: `Insecure http:// <loc> "${rawLoc}" in sitemap.xml`,
        });
        continue;
      }

      if (originUrl !== undefined && parsedLoc.host.toLowerCase() !== originUrl.host.toLowerCase()) {
        const locPath = parsedLoc.pathname || "/";
        brokenLinks.push({ sourceFile: "sitemap.xml", hrefOrSrc: rawLoc, resolvedPath: locPath });
        errors.push({
          code: "SITEMAP_BROKEN_LOC",
          severity: "error",
          filePath: "sitemap.xml",
          targetUrl: rawLoc,
          message: `Sitemap <loc> "${rawLoc}" does not match site host "${originUrl.host}"`,
        });
        continue;
      }

      const locPathname = parsedLoc.pathname || "/";
      if (!resolvesToExportedHtmlPage(locPathname, filesSet)) {
        brokenLinks.push({ sourceFile: "sitemap.xml", hrefOrSrc: rawLoc, resolvedPath: locPathname });
        errors.push({
          code: "SITEMAP_BROKEN_LOC",
          severity: "error",
          filePath: "sitemap.xml",
          targetUrl: locPathname,
          message: `Sitemap <loc> "${rawLoc}" points to missing exported HTML page (${locPathname})`,
        });
      }
    }
  }

  // 5. Scan HTML pages: internal links, hreflang collection, and community compliance (HTML + local JS chunks)
  const htmlFiles = files.filter((f) => f.relativePath.endsWith(".html"));
  const indexablePagesByRoute = new Map<string, ParsedPageHreflang>();
  const checkedToolChunkFindings = new Map<
    string,
    readonly { readonly code: "TOOL_PAGE_AD_DETECTED" | "TOOL_PAGE_COMMERCE_CHUNK_LEAK"; readonly label: string }[]
  >();
  let checkedToolPages = 0;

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

    if (checkHreflang && !isSystemErrorPage(htmlFile.relativePath) && !htmlHasNoindexMeta(htmlContent)) {
      const hreflangMap = extractHreflangLinksFromHtml(htmlContent);
      const locale = detectPageLocale(routePath);
      indexablePagesByRoute.set(routePath, {
        filePath: htmlFile.relativePath,
        routePath,
        locale,
        links: hreflangMap,
      });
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

  // 5b. Scan text/code export artifacts for leaked local machine absolute paths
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
  if (options?.catalogCorePath !== undefined && existsSync(options.catalogCorePath)) {
    const rawCore = JSON.parse(await readFile(options.catalogCorePath, "utf8")) as unknown;
    const bundle = CatalogCoreBundleSchema.parse(rawCore);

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

    for (const brand of bundle.brands) {
      checkAssetRef(brand.logo_mark?.src, `brand:${brand.slug}.logo_mark`);
      checkAssetRef(brand.icon_mark?.src, `brand:${brand.slug}.icon_mark`);
    }
    for (const model of bundle.rack_models) {
      checkAssetRef(model.image_public_path, `rack:${model.slug}.image_public_path`);
      checkAssetRef(model.image_meta?.src, `rack:${model.slug}.image_meta.src`);
      checkAssetRef(model.image_meta?.thumb_src, `rack:${model.slug}.image_meta.thumb_src`);
    }
    for (const attachment of bundle.attachments) {
      checkAssetRef(attachment.image_public_path, `attachment:${attachment.slug}.image_public_path`);
      checkAssetRef(attachment.image_meta?.src, `attachment:${attachment.slug}.image_meta.src`);
      checkAssetRef(attachment.image_meta?.thumb_src, `attachment:${attachment.slug}.image_meta.thumb_src`);
    }

    if (options.checkImageCoverage ?? true) {
      const coverage = evaluateImageCoverageGate(bundle);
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
    errors,
    warnings,
  };
}
