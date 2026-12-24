import type { Region, RetailerEntry } from "@powerrack/catalog";

export const AFFILIATE_LINK_REL = "sponsored nofollow noopener";

export interface BuildAffiliateLinkInput {
  readonly productUrl: string;
  readonly region: Region;
  readonly retailers: readonly RetailerEntry[];
  readonly brandSlug?: string;
  readonly preferredRetailerId?: string;
}

export interface BuiltAffiliateLink {
  readonly url: string;
  readonly originalUrl: string;
  readonly rel: typeof AFFILIATE_LINK_REL;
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
}

export interface GetRegionalRetailersInput {
  readonly region: Region;
  readonly retailers: readonly RetailerEntry[];
  readonly brandSlug?: string;
  readonly productUrl?: string;
  readonly searchQuery?: string;
  readonly retailerUrls?: Readonly<Record<string, string>>;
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

  const domainAnyRegion = retailers
    .filter((entry) => domainMatches(host, entry.domains))
    .sort((a, b) => a.priority - b.priority)[0];
  if (domainAnyRegion !== undefined) {
    return domainAnyRegion;
  }

  if (brandSlug !== undefined) {
    const brandAndRegion = retailers
      .filter((entry) => entry.regions.includes(region) && (entry.brand_slugs?.includes(brandSlug) ?? false))
      .sort((a, b) => a.priority - b.priority)[0];
    if (brandAndRegion !== undefined) {
      return brandAndRegion;
    }
  }

  const fallbackOfficial = retailers.find((entry) => entry.id === "official-direct" && entry.regions.includes(region));
  return fallbackOfficial ?? null;
}

/**
 * 按大区与 retailers.json 配置拼装合规联盟外链；无追踪码时优雅回退干净原链。
 * 固定输出 rel="sponsored nofollow noopener"。
 */
export function buildAffiliateLink(input: BuildAffiliateLinkInput): BuiltAffiliateLink {
  const parsed = parseHttpUrl(input.productUrl);
  if (parsed === null) {
    return {
      url: input.productUrl,
      originalUrl: input.productUrl,
      rel: AFFILIATE_LINK_REL,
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
      rel: AFFILIATE_LINK_REL,
      isAffiliateTracked: false,
      retailerId: null,
      retailerName: "Official Store",
      disclosureLabel: "Visit official product page",
    };
  }

  const { url, tracked } = applyAffiliateTag(parsed, retailer);

  return {
    url,
    originalUrl: cleanOriginal,
    rel: AFFILIATE_LINK_REL,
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
 * 按目标大区优先级返回排序后的购买渠道列表（同牌本地渠道优先 → 同域名 → 优先级 → 兜底渠道）。
 */
export function getRegionalRetailers(input: GetRegionalRetailersInput): readonly RegionalRetailerChannel[] {
  const parsedProduct = input.productUrl !== undefined ? parseHttpUrl(input.productUrl) : null;
  const host = parsedProduct?.hostname ?? null;

  const eligible = input.retailers.filter((retailer) => {
    if (!retailer.regions.includes(input.region)) {
      return false;
    }
    const matchesBrand = input.brandSlug !== undefined && (retailer.brand_slugs?.includes(input.brandSlug) ?? false);
    const matchesDomain = host !== null && domainMatches(host, retailer.domains);
    const isGenericFallback = retailer.brand_slugs === undefined || retailer.brand_slugs.length === 0;
    return matchesBrand || matchesDomain || isGenericFallback;
  });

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

    const link = buildAffiliateLink({
      productUrl: targetUrl,
      region: input.region,
      retailers: input.retailers,
      ...(input.brandSlug !== undefined ? { brandSlug: input.brandSlug } : {}),
      preferredRetailerId: retailer.id,
    });

    channels.push({
      retailer,
      link,
      matchesBrand,
      matchesDomain,
    });
  }

  channels.sort((left, right) => {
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
