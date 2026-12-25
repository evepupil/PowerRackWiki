import type { Locale, Region, RetailerEntry } from "@powerrack/catalog";

export const AFFILIATE_LINK_REL = "sponsored nofollow noopener";
export const ORGANIC_LINK_REL = "noopener noreferrer";

export type OutboundLinkRel = typeof AFFILIATE_LINK_REL | typeof ORGANIC_LINK_REL;

export interface BuildAffiliateLinkInput {
  readonly productUrl: string;
  readonly region: Region;
  readonly retailers: readonly RetailerEntry[];
  readonly brandSlug?: string;
  readonly preferredRetailerId?: string;
  /** 无公开联盟品牌直链设为 false，输出 rel="noopener noreferrer" 避免误标 sponsored */
  readonly isCommercialAffiliate?: boolean;
}

export interface BuiltAffiliateLink {
  readonly url: string;
  readonly originalUrl: string;
  readonly rel: OutboundLinkRel;
  readonly isAffiliateTracked: boolean;
  readonly retailerId: string | null;
  readonly retailerName: string;
  readonly disclosureLabel: string;
}

export interface RegionalRetailerChannel {
  readonly retailer: RetailerEntry;
  readonly link: BuiltAffiliateLink;
  readonly matchesBrand: boolean;
  readonly matchesDomain: boolean;
  /** 目标大区不在品牌直售大区时，标记为跨境直邮/可能产生关税与运费 */
  readonly isCrossBorder: boolean;
}

export interface GetRegionalRetailersInput {
  readonly region: Region;
  readonly retailers: readonly RetailerEntry[];
  readonly locale?: Locale;
  readonly brandSlug?: string;
  readonly productUrl?: string;
  readonly searchQuery?: string;
  readonly retailerUrls?: Readonly<Record<string, string>>;
  readonly availableRegions?: readonly Region[];
  readonly isCommercialAffiliate?: boolean;
}

/**
 * 从构建期/运行期环境变量对象合并联盟标签覆盖：
 * - 支持 `POWERRACK_AFFILIATE_TAGS_JSON`（如 `{"rogue-us":"prw-na","amazon-de":"prw-21"}`）
 * - 支持单项 `AFFILIATE_TAG_<RETAILER_ID_UPPER>`（连字符转下划线，如 `AFFILIATE_TAG_AMAZON_DE`）
 * 未配置时保持原零售商配置，不抛错且回退干净原链。
 */
export function applyAffiliateEnvOverrides(
  retailers: readonly RetailerEntry[],
  env: Readonly<Record<string, string | undefined>>,
): RetailerEntry[] {
  const jsonOverrides = new Map<string, string>();
  const rawJson = env["POWERRACK_AFFILIATE_TAGS_JSON"]?.trim();
  if (rawJson !== undefined && rawJson.length > 0) {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        for (const [id, tag] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof tag === "string" && tag.trim().length > 0) {
            jsonOverrides.set(id.trim(), tag.trim());
          }
        }
      }
    } catch {
      // Malformed env JSON falls back gracefully to clean links
    }
  }

  return retailers.map((retailer) => {
    const envKey = `AFFILIATE_TAG_${retailer.id.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
    const directEnvTag = env[envKey]?.trim();
    const resolvedTag =
      directEnvTag !== undefined && directEnvTag.length > 0
        ? directEnvTag
        : (jsonOverrides.get(retailer.id) ?? retailer.affiliate_tag);
    if (resolvedTag === retailer.affiliate_tag) {
      return retailer;
    }
    return {
      ...retailer,
      affiliate_tag: resolvedTag,
    };
  });
}

function parseHttpUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function domainMatches(hostname: string, domains: readonly string[]): boolean {
  const lower = hostname.toLowerCase();
  return domains.some((domain) => {
    const target = domain.toLowerCase();
    return lower === target || lower.endsWith(`.${target}`);
  });
}

function applyAffiliateTag(parsedUrl: URL, retailer: RetailerEntry): { url: string; tracked: boolean } {
  const tag = retailer.affiliate_tag.trim();
  const cleanUrl = parsedUrl.toString();
  if (tag === "") {
    return { url: cleanUrl, tracked: false };
  }

  if (retailer.affiliate_url_template !== undefined && retailer.affiliate_url_template.trim() !== "") {
    const rendered = retailer.affiliate_url_template
      .replaceAll("{url}", encodeURIComponent(cleanUrl))
      .replaceAll("{raw_url}", cleanUrl)
      .replaceAll("{tag}", encodeURIComponent(tag))
      .replaceAll("{param}", encodeURIComponent(retailer.affiliate_param_name));
    return { url: rendered, tracked: true };
  }

  const tagged = new URL(cleanUrl);
  tagged.searchParams.set(retailer.affiliate_param_name, tag);
  return { url: tagged.toString(), tracked: true };
}

function findBestRetailer(
  parsedUrl: URL,
  region: Region,
  retailers: readonly RetailerEntry[],
  brandSlug?: string,
  preferredRetailerId?: string,
): RetailerEntry | null {
  if (preferredRetailerId !== undefined) {
    const exact = retailers.find((entry) => entry.id === preferredRetailerId);
    if (exact !== undefined) {
      return exact;
    }
  }

  const host = parsedUrl.hostname;
  const domainAndRegion = retailers
    .filter((entry) => entry.regions.includes(region) && domainMatches(host, entry.domains))
    .sort((a, b) => a.priority - b.priority)[0];
  if (domainAndRegion !== undefined) {
    return domainAndRegion;
  }

  if (brandSlug !== undefined) {
    const brandAndRegion = retailers
      .filter((entry) => entry.regions.includes(region) && (entry.brand_slugs?.includes(brandSlug) ?? false))
      .sort((a, b) => a.priority - b.priority)[0];
    if (brandAndRegion !== undefined) {
      return brandAndRegion;
    }
  }

  const domainAnyRegion = retailers
    .filter((entry) => domainMatches(host, entry.domains))
    .sort((a, b) => a.priority - b.priority)[0];
  if (domainAnyRegion !== undefined) {
    return domainAnyRegion;
  }

  const fallbackOfficial = retailers.find((entry) => entry.id === "official-direct" && entry.regions.includes(region));
  return fallbackOfficial ?? null;
}

/**
 * 按大区与 retailers.json 配置拼装合规外链；无追踪码时优雅回退干净原链。
 * 商业/联盟渠道输出 rel="sponsored nofollow noopener"；无联盟品牌官网直链可传 isCommercialAffiliate: false 输出 rel="noopener noreferrer"。
 */
export function buildAffiliateLink(input: BuildAffiliateLinkInput): BuiltAffiliateLink {
  const defaultRel: OutboundLinkRel = input.isCommercialAffiliate === false ? ORGANIC_LINK_REL : AFFILIATE_LINK_REL;
  const parsed = parseHttpUrl(input.productUrl);
  if (parsed === null) {
    return {
      url: input.productUrl,
      originalUrl: input.productUrl,
      rel: defaultRel,
      isAffiliateTracked: false,
      retailerId: null,
      retailerName: "Official Store",
      disclosureLabel: "Visit official product page",
    };
  }

  const cleanOriginal = parsed.toString();
  const retailer = findBestRetailer(parsed, input.region, input.retailers, input.brandSlug, input.preferredRetailerId);

  if (retailer === null) {
    return {
      url: cleanOriginal,
      originalUrl: cleanOriginal,
      rel: defaultRel,
      isAffiliateTracked: false,
      retailerId: null,
      retailerName: "Official Store",
      disclosureLabel: "Visit official product page",
    };
  }

  const { url, tracked } = applyAffiliateTag(parsed, retailer);
  const effectiveRel: OutboundLinkRel =
    input.isCommercialAffiliate === false && !tracked ? ORGANIC_LINK_REL : AFFILIATE_LINK_REL;

  return {
    url,
    originalUrl: cleanOriginal,
    rel: effectiveRel,
    isAffiliateTracked: tracked,
    retailerId: retailer.id,
    retailerName: retailer.name,
    disclosureLabel: retailer.disclosure_label ?? `Check price at ${retailer.name}`,
  };
}

function buildAmazonSearchUrl(retailer: RetailerEntry, searchQuery: string): string | null {
  const domain = retailer.domains[0];
  if (!domain?.toLowerCase().includes("amazon.")) {
    return null;
  }
  const url = new URL(`https://www.${domain.replace(/^www\./i, "")}/s`);
  url.searchParams.set("k", searchQuery.trim());
  return url.toString();
}

/**
 * 在欧盟大区（EU）根据页面语种精选唯一的当地 Amazon 站点，避免德语页混出 Amazon FR、法语页把 DE 排在 FR 前面，
 * 并避免移动端出现多枚截断撞名的 Amazon 按钮。
 */
function resolvePreferredEuAmazonId(locale: Locale | undefined): string {
  switch (locale) {
    case "fr":
      return "amazon-fr";
    case "es":
      return "amazon-es";
    case "de":
    default:
      return "amazon-de";
  }
}

function isAmazonRetailerAllowedForRegionLocale(
  retailerId: string,
  region: Region,
  locale: Locale | undefined,
  availableAmazonIdsInRegion: ReadonlySet<string>,
): boolean {
  if (!retailerId.startsWith("amazon-")) {
    return true;
  }
  if (region !== "EU") {
    return true;
  }
  const preferredId = resolvePreferredEuAmazonId(locale);
  if (availableAmazonIdsInRegion.has(preferredId)) {
    return retailerId === preferredId;
  }
  return retailerId === "amazon-de" || !availableAmazonIdsInRegion.has("amazon-de");
}

/**
 * 按目标大区与语种优先级返回排序后的购买渠道列表：
 * - 同牌本地渠道优先 → 同域名 → 本地单一匹配 Amazon → 跨境官方直链（带 isCrossBorder 标记）
 * - EU 大区按 locale 精准匹配当地 Amazon（de→amazon-de, fr→amazon-fr, es→amazon-es）
 * - 品牌仅在海外大区销售时，对 official-direct 标记 isCrossBorder: true 以便前端提示关税/运费并优先分流本地平替。
 */
export function getRegionalRetailers(input: GetRegionalRetailersInput): readonly RegionalRetailerChannel[] {
  const parsedProduct = input.productUrl !== undefined ? parseHttpUrl(input.productUrl) : null;
  const host = parsedProduct?.hostname ?? null;
  const isBrandAvailableInRegion =
    input.availableRegions === undefined || input.availableRegions.includes(input.region);

  const availableAmazonIdsInRegion = new Set(
    input.retailers.filter((r) => r.regions.includes(input.region) && r.id.startsWith("amazon-")).map((r) => r.id),
  );

  const eligible = input.retailers.filter((retailer) => {
    if (!retailer.regions.includes(input.region)) {
      return false;
    }
    if (!isAmazonRetailerAllowedForRegionLocale(retailer.id, input.region, input.locale, availableAmazonIdsInRegion)) {
      return false;
    }
    const matchesBrand = input.brandSlug !== undefined && (retailer.brand_slugs?.includes(input.brandSlug) ?? false);
    const matchesDomain = host !== null && domainMatches(host, retailer.domains);
    const isGenericFallback = retailer.brand_slugs === undefined || retailer.brand_slugs.length === 0;
    return matchesBrand || matchesDomain || isGenericFallback;
  });

  const hasLocalBrandRetailer = eligible.some(
    (r) => input.brandSlug !== undefined && (r.brand_slugs?.includes(input.brandSlug) ?? false),
  );
  const productMatchesLocalRetailerDomain =
    host !== null && eligible.some((r) => r.domains.length > 0 && domainMatches(host, r.domains));

  const channels: RegionalRetailerChannel[] = [];

  for (const retailer of eligible) {
    const matchesBrand = input.brandSlug !== undefined && (retailer.brand_slugs?.includes(input.brandSlug) ?? false);
    const matchesDomain = host !== null && domainMatches(host, retailer.domains);

    const explicitUrl = input.retailerUrls?.[retailer.id];
    let targetUrl: string | null = explicitUrl ?? null;

    if (targetUrl === null) {
      if (matchesDomain && parsedProduct !== null) {
        targetUrl = parsedProduct.toString();
      } else if (retailer.id === "official-direct" && parsedProduct !== null) {
        targetUrl = parsedProduct.toString();
      } else if (
        input.searchQuery !== undefined &&
        input.searchQuery.trim() !== "" &&
        retailer.id.startsWith("amazon-")
      ) {
        targetUrl = buildAmazonSearchUrl(retailer, input.searchQuery);
      } else if (matchesBrand && retailer.domains[0] !== undefined) {
        targetUrl = `https://${retailer.domains[0]}`;
      }
    }

    if (targetUrl === null) {
      continue;
    }

    // If a local regional storefront exists for this brand (e.g., Rogue Europe or Megafitness EU)
    // and the productUrl points to an out-of-region or non-retailer domain (e.g., US roguefitness.com or atxfitness.com),
    // omit the redundant cross-border official-direct link so regional shoppers stay on the local storefront.
    if (retailer.id === "official-direct" && hasLocalBrandRetailer && !productMatchesLocalRetailerDomain) {
      continue;
    }

    const isCrossBorder = retailer.id === "official-direct" && !isBrandAvailableInRegion && !hasLocalBrandRetailer;

    const isRetailerCommercial =
      retailer.id.startsWith("amazon-") || (input.isCommercialAffiliate !== false && !isCrossBorder);

    const link = buildAffiliateLink({
      productUrl: targetUrl,
      region: input.region,
      retailers: input.retailers,
      ...(input.brandSlug !== undefined ? { brandSlug: input.brandSlug } : {}),
      preferredRetailerId: retailer.id,
      isCommercialAffiliate: isRetailerCommercial,
    });

    channels.push({
      retailer,
      link,
      matchesBrand,
      matchesDomain,
      isCrossBorder,
    });
  }

  channels.sort((left, right) => {
    if (left.isCrossBorder !== right.isCrossBorder) {
      return left.isCrossBorder ? 1 : -1;
    }
    if (left.matchesBrand !== right.matchesBrand) {
      return left.matchesBrand ? -1 : 1;
    }
    if (left.matchesDomain !== right.matchesDomain) {
      return left.matchesDomain ? -1 : 1;
    }
    if (left.retailer.priority !== right.retailer.priority) {
      return left.retailer.priority - right.retailer.priority;
    }
    if (left.link.isAffiliateTracked !== right.link.isAffiliateTracked) {
      return left.link.isAffiliateTracked ? -1 : 1;
    }
    return left.retailer.name.localeCompare(right.retailer.name);
  });

  return channels;
}
