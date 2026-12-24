export interface ProductImageMetaLike {
  readonly src: string;
  readonly thumb_src?: string | null | undefined;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly alt?: string | null | undefined;
  readonly opaque?: boolean | undefined;
  readonly background?: string | null | undefined;
}

export interface ProductImageSourceLike {
  readonly image_meta?: ProductImageMetaLike | null | undefined;
  readonly image_public_path?: string | null | undefined;
  readonly image_alt?: string | null | undefined;
}

/**
 * Resolve normalized ProductImageMetaLike from a RackModel or Attachment.
 * Prefers `image_meta` (from build pipeline), falling back cleanly to `image_public_path`.
 */
export function resolveProductImage(entity: ProductImageSourceLike | null | undefined): ProductImageMetaLike | null {
  if (entity === null || entity === undefined) {
    return null;
  }
  const meta = entity.image_meta;
  if (meta !== undefined && meta !== null && meta.src.trim().length > 0) {
    return meta;
  }
  const pub = entity.image_public_path;
  if (pub !== undefined && pub !== null && pub.trim().length > 0) {
    return {
      src: pub,
      alt: entity.image_alt ?? "",
      opaque: false,
      background: null,
    };
  }
  return null;
}

export function hasRealProductImage(entity: ProductImageSourceLike | null | undefined): boolean {
  return resolveProductImage(entity) !== null;
}

export interface BrandMarkMetaLike {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly tone: "dark" | "light";
}

export interface BrandWithMarksLike {
  readonly logo_mark?: BrandMarkMetaLike | null | undefined;
  readonly icon_mark?: BrandMarkMetaLike | null | undefined;
}

export function resolveBrandMarks(brand: BrandWithMarksLike | null | undefined): {
  readonly logoMark: BrandMarkMetaLike | null;
  readonly iconMark: BrandMarkMetaLike | null;
} {
  if (brand === null || brand === undefined) {
    return { logoMark: null, iconMark: null };
  }
  return {
    logoMark: brand.logo_mark ?? null,
    iconMark: brand.icon_mark ?? null,
  };
}

export function brandInitials(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return "?";
  }
  if (/^\d/.test(trimmed)) {
    return trimmed.slice(0, 2).toUpperCase();
  }
  const words = trimmed.split(/[\s-]+/).filter((w) => w.length > 0 && w.toLowerCase() !== "of");
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}
