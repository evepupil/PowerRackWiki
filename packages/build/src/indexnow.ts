import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { isValidIndexNowKey } from "./export-open-data.js";

export interface SitemapEntry {
  readonly url: string;
  /** `<lastmod>` 原文（YYYY-MM-DD），缺失时为 null */
  readonly lastmod: string | null;
}

export interface ChangedSitemapUrls {
  /** 旧 sitemap 中不存在的网址 */
  readonly added: readonly string[];
  /** 两边都有、且新 lastmod 严格晚于旧值（或旧值缺失）的网址 */
  readonly updated: readonly string[];
  /** 未发生实质变更的网址数量 */
  readonly unchangedCount: number;
}

export interface EvaluateIndexNowPlanOptions {
  /** 触发批量假更新拦截的更新比例阈值（默认 0.8，即 >=80% 旧页面被统一刷成同一日期且无新增页时拦截） */
  readonly maxBulkUpdateRatio?: number;
  /** 启用假更新拦截所需的最小旧 sitemap 条目数（默认 5） */
  readonly minEntriesForBulkGuard?: number;
  /** 显式允许大面积批量更新推送（默认 false） */
  readonly allowBulkUpdate?: boolean;
  /** 仅推送新增页面，忽略仅更新 lastmod 的页面 */
  readonly newOnly?: boolean;
}

export interface IndexNowDiffPlan {
  readonly added: readonly string[];
  readonly updated: readonly string[];
  readonly unchangedCount: number;
  readonly suspectedFakeBulkUpdate: boolean;
  readonly blockedReason?: string;
  readonly urlsToSubmit: readonly string[];
}

export interface FetchSitemapOptions {
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

export interface SubmitIndexNowOptions {
  readonly siteUrl: string;
  readonly indexNowKey: string;
  readonly urls: readonly string[];
  readonly dryRun?: boolean;
  readonly fetchImpl?: typeof fetch;
}

export interface SubmitIndexNowResult {
  readonly submitted: boolean;
  readonly dryRun: boolean;
  readonly status?: number;
  readonly urlCount: number;
  readonly urls: readonly string[];
  readonly message: string;
}

const XML_ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
};

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function unescapeXml(value: string): string {
  return value.replace(/&(?:amp|lt|gt|quot|apos);/g, (entity) => XML_ENTITIES[entity] ?? entity);
}

/**
 * 解析 `<urlset>` 内每个 `<url>` 的 `<loc>` 与 `<lastmod>`。
 */
export function parseSitemapEntries(xml: string): SitemapEntry[] {
  const entries: SitemapEntry[] = [];
  for (const match of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)) {
    const block = match[1] ?? "";
    const loc = /<loc>\s*([^<]+?)\s*<\/loc>/i.exec(block)?.[1];
    if (loc === undefined) {
      continue;
    }
    const lastmod = /<lastmod>\s*([^<]+?)\s*<\/lastmod>/i.exec(block)?.[1];
    entries.push({
      url: unescapeXml(loc.trim()),
      lastmod: lastmod !== undefined ? unescapeXml(lastmod.trim()) : null,
    });
  }
  return entries;
}

/**
 * 解析 `<sitemapindex>` 内每个 `<sitemap>` 的子站点地图 `<loc>` 列表。
 */
export function parseSitemapIndexLocs(xml: string): string[] {
  const locs: string[] = [];
  for (const match of xml.matchAll(/<sitemap\b[^>]*>([\s\S]*?)<\/sitemap>/gi)) {
    const block = match[1] ?? "";
    const loc = /<loc>\s*([^<]+?)\s*<\/loc>/i.exec(block)?.[1];
    if (loc === undefined) {
      continue;
    }
    const decoded = unescapeXml(loc.trim());
    if (decoded.length > 0) {
      locs.push(decoded);
    }
  }
  return locs;
}

/**
 * 读取本地 `sitemap.xml`（兼容单文件 `<urlset>` 与分片 `<sitemapindex>` 自动展开读取同目录 `sitemap-*.xml`）。
 */
export async function readLocalSitemapEntries(sitemapFilePath: string): Promise<SitemapEntry[]> {
  const resolvedPath = resolve(sitemapFilePath);
  const xml = await readFile(resolvedPath, "utf8");
  if (xml.includes("<urlset")) {
    return parseSitemapEntries(xml);
  }
  if (!xml.includes("<sitemapindex")) {
    return [];
  }

  const baseDir = dirname(resolvedPath);
  const childLocs = parseSitemapIndexLocs(xml);
  const merged: SitemapEntry[] = [];

  for (const loc of childLocs) {
    let relPath: string;
    try {
      const parsed = new URL(loc);
      relPath = decodeURIComponent(parsed.pathname).replace(/^\/+/, "");
    } catch {
      relPath = loc.replace(/^\/+/, "");
    }
    if (relPath === "") {
      continue;
    }
    const childPath = resolve(join(baseDir, ...relPath.split("/")));
    if (!existsSync(childPath)) {
      continue;
    }
    const childXml = await readFile(childPath, "utf8");
    if (childXml.includes("<urlset")) {
      merged.push(...parseSitemapEntries(childXml));
    }
  }

  return merged;
}

/**
 * 对比新旧 sitemap，精确挑出新增 URL 与 `lastmod` 真正前移的更新 URL（相同或倒退日期不视为更新）。
 */
export function selectChangedSitemapUrls(
  previous: readonly SitemapEntry[],
  current: readonly SitemapEntry[],
): ChangedSitemapUrls {
  const previousLastmod = new Map(previous.map((entry) => [entry.url, entry.lastmod]));
  const added: string[] = [];
  const updated: string[] = [];
  let unchangedCount = 0;
  const seen = new Set<string>();

  for (const entry of current) {
    if (seen.has(entry.url)) {
      continue;
    }
    seen.add(entry.url);

    if (!previousLastmod.has(entry.url)) {
      added.push(entry.url);
      continue;
    }

    const before = previousLastmod.get(entry.url) ?? null;
    const currentDate = entry.lastmod;
    if (
      currentDate !== null &&
      ISO_DATE_REGEX.test(currentDate) &&
      (before === null || (ISO_DATE_REGEX.test(before) && currentDate > before))
    ) {
      updated.push(entry.url);
    } else {
      unchangedCount += 1;
    }
  }

  return { added, updated, unchangedCount };
}

/**
 * 生成增量 IndexNow 推送计划，内置“假更新批量刷屏拦截”：
 * 若旧站已有一定规模页面，且几乎全站（默认 >=80%）同时被刷为完全相同的单一 `lastmod` 日期且无任何新增页面，
 * 判定为疑似假更新（例如构建脚本误把所有 `lastmod` 设为 today），自动拦截推送并报错说明原因。
 */
export function evaluateIndexNowPlan(
  previous: readonly SitemapEntry[],
  current: readonly SitemapEntry[],
  options: EvaluateIndexNowPlanOptions = {},
): IndexNowDiffPlan {
  const diff = selectChangedSitemapUrls(previous, current);
  const maxBulkUpdateRatio = options.maxBulkUpdateRatio ?? 0.8;
  const minEntriesForBulkGuard = options.minEntriesForBulkGuard ?? 5;
  const allowBulkUpdate = options.allowBulkUpdate === true;
  const newOnly = options.newOnly === true;

  const currentLastmodByUrl = new Map(current.map((entry) => [entry.url, entry.lastmod]));
  const updatedDates = new Set(
    diff.updated
      .map((url) => currentLastmodByUrl.get(url))
      .filter((date): date is string => date !== undefined && date !== null),
  );

  const updateRatio = previous.length > 0 ? diff.updated.length / previous.length : 0;
  const suspectedFakeBulkUpdate =
    previous.length >= minEntriesForBulkGuard &&
    diff.added.length === 0 &&
    diff.updated.length > 0 &&
    updateRatio >= maxBulkUpdateRatio &&
    updatedDates.size === 1;

  if (suspectedFakeBulkUpdate && !allowBulkUpdate && !newOnly) {
    const singleDate = [...updatedDates][0] ?? "unknown";
    return {
      added: diff.added,
      updated: diff.updated,
      unchangedCount: diff.unchangedCount,
      suspectedFakeBulkUpdate: true,
      blockedReason: `Blocked suspected fake bulk lastmod update: ${String(diff.updated.length)}/${String(previous.length)} (${String(Math.round(updateRatio * 100))}%) existing URLs shifted uniformly to ${singleDate} with 0 new URLs.`,
      urlsToSubmit: [],
    };
  }

  const urlsToSubmit = newOnly ? [...diff.added] : [...diff.added, ...diff.updated];
  return {
    added: diff.added,
    updated: diff.updated,
    unchangedCount: diff.unchangedCount,
    suspectedFakeBulkUpdate,
    urlsToSubmit,
  };
}

/**
 * 拉取线上旧 sitemap 并解析；若为 `<sitemapindex>` 则自动并发拉取全部子 `sitemap-*.xml` 并合并 `<url>` 条目。
 * 网络失败、非 200 或内容既不是 `<urlset>` 也不是合法 `<sitemapindex>` 时返回 null。
 */
export async function fetchSitemapEntries(
  sitemapUrl: string,
  options: FetchSitemapOptions = {},
): Promise<SitemapEntry[] | null> {
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 15_000;
  try {
    const response = await fetchFn(sitemapUrl, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return null;
    }
    const xml = await response.text();
    if (xml.includes("<urlset")) {
      return parseSitemapEntries(xml);
    }
    if (xml.includes("<sitemapindex")) {
      const childLocs = parseSitemapIndexLocs(xml);
      if (childLocs.length === 0) {
        return null;
      }
      const childResults = await Promise.all(
        childLocs.map(async (rawChildLoc): Promise<SitemapEntry[] | null> => {
          const childUrl = new URL(rawChildLoc, sitemapUrl).toString();
          const childResp = await fetchFn(childUrl, {
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (!childResp.ok) {
            return null;
          }
          const childXml = await childResp.text();
          if (!childXml.includes("<urlset")) {
            return null;
          }
          return parseSitemapEntries(childXml);
        }),
      );
      if (childResults.some((entries) => entries === null)) {
        return null;
      }
      const merged: SitemapEntry[] = [];
      for (const entries of childResults) {
        if (entries !== null) {
          merged.push(...entries);
        }
      }
      return merged;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * 向 IndexNow API 提交增量更新 URL 列表（支持 `dryRun: true` 仅演练不发网络请求）。
 */
export async function submitIndexNowUrls(options: SubmitIndexNowOptions): Promise<SubmitIndexNowResult> {
  const dryRun = options.dryRun === true;
  const trimmedKey = options.indexNowKey.trim();
  if (!isValidIndexNowKey(trimmedKey)) {
    return {
      submitted: false,
      dryRun,
      urlCount: 0,
      urls: [],
      message: "Invalid IndexNow key format (expected 8-128 alphanumeric or hyphen characters).",
    };
  }

  const uniqueUrls = [...new Set(options.urls)].slice(0, 10_000);
  if (uniqueUrls.length === 0) {
    return {
      submitted: false,
      dryRun,
      urlCount: 0,
      urls: [],
      message: "No changed URLs to submit to IndexNow.",
    };
  }

  if (dryRun) {
    return {
      submitted: false,
      dryRun: true,
      urlCount: uniqueUrls.length,
      urls: uniqueUrls,
      message: `[dry-run] Would submit ${String(uniqueUrls.length)} URL(s) to IndexNow.`,
    };
  }

  const originUrl = new URL(options.siteUrl.trim().replace(/\/+$/, ""));
  const fetchFn = options.fetchImpl ?? fetch;
  const payload = {
    host: originUrl.host,
    key: trimmedKey,
    keyLocation: `${originUrl.origin}/${trimmedKey}.txt`,
    urlList: uniqueUrls,
  };

  const response = await fetchFn("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });

  return {
    submitted: response.ok,
    dryRun: false,
    status: response.status,
    urlCount: uniqueUrls.length,
    urls: uniqueUrls,
    message: response.ok
      ? `Submitted ${String(uniqueUrls.length)} URL(s) to IndexNow (HTTP ${String(response.status)}).`
      : `IndexNow returned HTTP ${String(response.status)}.`,
  };
}
