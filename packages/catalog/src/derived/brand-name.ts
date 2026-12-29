const TRAILING_BRAND_QUALIFIERS = ["fitness", "lifting", "performance"] as const;

/**
 * 拼接品牌名与产品名并自动消除重复品牌前缀（不区分大小写）。
 * 例如：
 * - `brandName="AbMat"`, `productName="AbMat Pivot Pad"` -> `"AbMat Pivot Pad"`
 * - `brandName="ATX Fitness"`, `productName="ATX 700 Series J-Hooks Pair"` -> `"ATX 700 Series J-Hooks Pair"`
 * 避免拼出 `"AbMat AbMat Pivot Pad"` 或 `"ATX Fitness ATX 700 Series J-Hooks Pair"`。
 */
export function formatBrandProductName(brandName: string, productName: string): string {
  const cleanBrand = brandName.trim();
  const cleanProduct = productName.trim();
  if (cleanBrand.length === 0) {
    return cleanProduct;
  }
  if (cleanProduct.length === 0) {
    return cleanBrand;
  }

  const lowerBrand = cleanBrand.toLowerCase();
  const lowerProduct = cleanProduct.toLowerCase();
  if (lowerProduct === lowerBrand) {
    return cleanProduct;
  }

  if (lowerProduct.startsWith(lowerBrand)) {
    const nextChar = cleanProduct.charAt(cleanBrand.length);
    if (nextChar === "" || /[\s\-–—:/(\u00A0]/.test(nextChar)) {
      return cleanProduct;
    }
  }

  // Handle multi-word brands ending in generic industry nouns ("ATX Fitness", "Rogue Fitness",
  // "PRx Performance", "Titan Fitness", "Giant Lifting", "Griffin Fitness") when the product
  // name already leads with the distinctive brand stem followed by whitespace.
  for (const qualifier of TRAILING_BRAND_QUALIFIERS) {
    const suffix = ` ${qualifier}`;
    if (lowerBrand.endsWith(suffix)) {
      const stem = lowerBrand.slice(0, -suffix.length).trim();
      if (stem.length >= 3 && lowerProduct.startsWith(stem)) {
        const nextChar = cleanProduct.charAt(stem.length);
        if (nextChar === "" || /[\s\u00A0]/.test(nextChar)) {
          return cleanProduct;
        }
      }
    }
  }

  return `${cleanBrand} ${cleanProduct}`;
}

/**
 * 判断给定标题/文本中是否包含重复拼接的品牌前缀（例如 `AbMat AbMat`）。
 */
export function hasDuplicateBrandPrefix(text: string, brandName: string): boolean {
  const cleanBrand = brandName.trim();
  if (cleanBrand.length === 0) {
    return false;
  }
  const escaped = cleanBrand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(^|[\\s([{"'—–-])${escaped}[\\s]+${escaped}(?=$|[\\s)\\]}"':,.;—–-])`, "i");
  return pattern.test(text);
}
