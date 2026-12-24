import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp, { type Sharp } from "sharp";
import type { BrandMarkMeta } from "@powerrack/catalog";
import {
  inspectImageFile,
  openCatalogDatabase,
  readAllBrandMarks,
  readAllImages,
  type SqliteDatabase,
  type StoredBrandMarkRow,
  type StoredImageRow,
} from "@powerrack/storage";

export const MAIN_IMAGE_MAX_PX = 960;
export const THUMB_IMAGE_MAX_PX = 400;
export const MAIN_WEBP_QUALITY = 82;
export const THUMB_WEBP_QUALITY = 78;

export const BRAND_LOGO_MAX_WIDTH = 600;
export const BRAND_LOGO_MAX_HEIGHT = 150;
export const BRAND_ICON_SIZE = 256;
const MARK_LIGHT_THRESHOLD = 0.8;
const MARK_TRANSPARENT_BG_RATIO = 0.1;
const MARK_NEAR_WHITE_LUMINANCE = 0.85;
const MARK_NEAR_WHITE_FOREGROUND_RATIO = 0.5;

export interface ExportImagesOptions {
  readonly projectRoot?: string;
  readonly dbPath?: string;
  readonly db?: SqliteDatabase;
  readonly localImagesDir?: string;
  readonly outImagesDir?: string;
  readonly mainMaxPx?: number;
  readonly thumbMaxPx?: number;
  readonly skipDb?: boolean;
}

export interface ExportedProductImageMeta {
  readonly width: number;
  readonly height: number;
  readonly opaque: boolean;
  readonly background: string | null;
  readonly mainPublicPath: string;
  readonly thumbPublicPath: string;
}

export interface ExportedImageEntry {
  readonly sha256: string;
  readonly mainFile: string;
  readonly thumbFile: string;
  readonly mainPublicPath: string;
  readonly thumbPublicPath: string;
  readonly width: number;
  readonly height: number;
  readonly opaque: boolean;
  readonly background: string | null;
  readonly skipped: boolean;
}

export interface ExportImagesResult {
  readonly outImagesDir: string;
  readonly totalImages: number;
  readonly exportedCount: number;
  readonly skippedCount: number;
  readonly entries: readonly ExportedImageEntry[];
  readonly metaBySha256: ReadonlyMap<string, ExportedProductImageMeta>;
}

export interface BrandMarkPair {
  readonly logo?: BrandMarkMeta;
  readonly icon?: BrandMarkMeta;
}

export interface ExportBrandMarksOptions {
  readonly projectRoot?: string;
  readonly dbPath?: string;
  readonly db?: SqliteDatabase;
  readonly outBrandMarksDir?: string;
  readonly publicPath?: string;
  readonly skipDb?: boolean;
}

export interface ExportBrandMarksResult {
  readonly outBrandMarksDir: string;
  readonly totalMarks: number;
  readonly exportedCount: number;
  readonly marksByBrand: ReadonlyMap<string, BrandMarkPair>;
}

interface ImageSourceBlob {
  readonly sha256: string;
  readonly bytes: Buffer;
}

const RASTER_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);

function toHex(bytes: Buffer): string {
  return `#${[...bytes].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

async function fileExistsAndNonEmpty(filePath: string): Promise<boolean> {
  if (!existsSync(filePath)) {
    return false;
  }
  const info = await stat(filePath);
  return info.isFile() && info.size > 0;
}

async function collectLocalCacheImages(cacheDir: string): Promise<ImageSourceBlob[]> {
  if (!existsSync(cacheDir)) {
    return [];
  }
  const blobs: ImageSourceBlob[] = [];
  const entries = await readdir(cacheDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    const lower = entry.name.toLowerCase();
    const dotIdx = lower.lastIndexOf(".");
    const ext = dotIdx === -1 ? "" : lower.slice(dotIdx);
    if (!RASTER_EXTENSIONS.has(ext)) {
      continue;
    }
    const inspected = await inspectImageFile(join(cacheDir, entry.name), cacheDir);
    blobs.push({ sha256: inspected.sha256, bytes: inspected.bytes });
  }

  return blobs;
}

async function analyzeImageOpacityAndBackground(bytes: Buffer): Promise<{
  readonly opaque: boolean;
  readonly background: string | null;
}> {
  const { isOpaque } = await sharp(bytes).stats();
  if (!isOpaque) {
    return { opaque: false, background: null };
  }
  const meta = await sharp(bytes).metadata();
  const left = Math.min(2, Math.max(0, meta.width - 1));
  const top = Math.min(2, Math.max(0, meta.height - 1));
  const cornerRgb = await sharp(bytes).removeAlpha().extract({ left, top, width: 1, height: 1 }).raw().toBuffer();
  return { opaque: true, background: toHex(cornerRgb) };
}

async function prepareSharpSource(bytes: Buffer, opaque: boolean): Promise<Sharp> {
  if (!opaque) {
    try {
      const trimmed = await sharp(bytes).trim().toBuffer();
      return sharp(trimmed);
    } catch {
      // Fall back to original buffer when solid/minimal transparent images cannot be trimmed
      return sharp(bytes);
    }
  }
  return sharp(bytes);
}

/**
 * 从 SQLite `images` 表（及可选本地图片缓存目录）按 SHA-256 哈希导出压缩 WebP 主图（≤960px q82）与缩略图（≤400px q78）至
 * `apps/site/public/catalog-images/`。
 * - 不透明图：采样左上角 `(2,2)` 底色 `#rrggbb`，保留完整构图；
 * - 透明底图：裁掉四周透明留白，`background = null`；
 * - 已存在且尺寸满足上限的 `.webp` 自动跳过重编码，但始终返回完整 `metaBySha256` 供 `catalog-core.json` 使用。
 */
export async function exportCatalogImages(options: ExportImagesOptions = {}): Promise<ExportImagesResult> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const dbPath = resolve(options.dbPath ?? join(projectRoot, "workspace-data", "powerrack.sqlite"));
  const outImagesDir = resolve(options.outImagesDir ?? join(projectRoot, "apps", "site", "public", "catalog-images"));
  const mainMaxPx = options.mainMaxPx ?? MAIN_IMAGE_MAX_PX;
  const thumbMaxPx = options.thumbMaxPx ?? THUMB_IMAGE_MAX_PX;

  const byHash = new Map<string, ImageSourceBlob>();

  if (options.db !== undefined) {
    const rows: StoredImageRow[] = readAllImages(options.db);
    for (const row of rows) {
      byHash.set(row.sha256, { sha256: row.sha256, bytes: row.bytes });
    }
  } else if (options.skipDb !== true && existsSync(dbPath)) {
    const db = openCatalogDatabase(dbPath, { readonly: true });
    try {
      const rows = readAllImages(db);
      for (const row of rows) {
        byHash.set(row.sha256, { sha256: row.sha256, bytes: row.bytes });
      }
    } finally {
      db.close();
    }
  }

  if (options.localImagesDir !== undefined) {
    const localBlobs = await collectLocalCacheImages(resolve(options.localImagesDir));
    for (const blob of localBlobs) {
      if (!byHash.has(blob.sha256)) {
        byHash.set(blob.sha256, blob);
      }
    }
  }

  const metaBySha256 = new Map<string, ExportedProductImageMeta>();
  const allBlobs = [...byHash.values()].sort((a, b) => a.sha256.localeCompare(b.sha256));
  if (allBlobs.length === 0) {
    return {
      outImagesDir,
      totalImages: 0,
      exportedCount: 0,
      skippedCount: 0,
      entries: [],
      metaBySha256,
    };
  }

  await mkdir(outImagesDir, { recursive: true });

  const entries: ExportedImageEntry[] = [];
  let exportedCount = 0;
  let skippedCount = 0;

  for (const blob of allBlobs) {
    const mainFile = `${blob.sha256}.webp`;
    const thumbFile = `${blob.sha256}-thumb.webp`;
    const mainPath = join(outImagesDir, mainFile);
    const thumbPath = join(outImagesDir, thumbFile);
    const mainPublicPath = `/catalog-images/${mainFile}`;
    const thumbPublicPath = `/catalog-images/${thumbFile}`;

    const [hasMainFile, hasThumbFile] = await Promise.all([
      fileExistsAndNonEmpty(mainPath),
      fileExistsAndNonEmpty(thumbPath),
    ]);

    const { opaque, background } = await analyzeImageOpacityAndBackground(blob.bytes);

    let mainWithinBounds = false;
    let mainWidth = 0;
    let mainHeight = 0;

    if (hasMainFile) {
      try {
        const existingMainBytes = await readFile(mainPath);
        const existingMeta = await sharp(existingMainBytes).metadata();
        if (
          existingMeta.width > 0 &&
          existingMeta.height > 0 &&
          existingMeta.width <= mainMaxPx &&
          existingMeta.height <= mainMaxPx
        ) {
          mainWithinBounds = true;
          mainWidth = existingMeta.width;
          mainHeight = existingMeta.height;
        }
      } catch {
        mainWithinBounds = false;
      }
    }

    if (mainWithinBounds && hasThumbFile) {
      skippedCount += 1;
      const meta: ExportedProductImageMeta = {
        width: mainWidth,
        height: mainHeight,
        opaque,
        background,
        mainPublicPath,
        thumbPublicPath,
      };
      metaBySha256.set(blob.sha256, meta);
      entries.push({
        sha256: blob.sha256,
        mainFile,
        thumbFile,
        mainPublicPath,
        thumbPublicPath,
        width: mainWidth,
        height: mainHeight,
        opaque,
        background,
        skipped: true,
      });
      continue;
    }

    const baseSource = await prepareSharpSource(blob.bytes, opaque);

    if (!mainWithinBounds) {
      const { data: mainBuffer, info: mainInfo } = await baseSource
        .clone()
        .resize(mainMaxPx, mainMaxPx, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: MAIN_WEBP_QUALITY })
        .toBuffer({ resolveWithObject: true });
      await writeFile(mainPath, mainBuffer);
      mainWidth = mainInfo.width;
      mainHeight = mainInfo.height;
    }

    if (!hasThumbFile || !mainWithinBounds) {
      const thumbBuffer = await baseSource
        .clone()
        .resize(thumbMaxPx, thumbMaxPx, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: THUMB_WEBP_QUALITY })
        .toBuffer();
      await writeFile(thumbPath, thumbBuffer);
    }

    exportedCount += 1;
    const meta: ExportedProductImageMeta = {
      width: mainWidth,
      height: mainHeight,
      opaque,
      background,
      mainPublicPath,
      thumbPublicPath,
    };
    metaBySha256.set(blob.sha256, meta);
    entries.push({
      sha256: blob.sha256,
      mainFile,
      thumbFile,
      mainPublicPath,
      thumbPublicPath,
      width: mainWidth,
      height: mainHeight,
      opaque,
      background,
      skipped: false,
    });
  }

  return {
    outImagesDir,
    totalImages: allBlobs.length,
    exportedCount,
    skippedCount,
    entries,
    metaBySha256,
  };
}

/**
 * 判断品牌标志本身是深色还是浅色：
 * 1. 不透明像素平均相对亮度 > 0.8 -> `light`（需配深色底块）
 * 2. 透明背景标志（透明像素 > 10%）且 ≥ 50% 不透明前景像素接近纯白（亮度 > 0.85），
 *    即使混有深色/红色小徽章也判为 `light`，避免白字或白色图形在白底上消失；
 * 3. 整张透明时按 `dark` 算。
 */
export function markTone(rgba: Uint8Array | Buffer): "dark" | "light" {
  const totalPixels = Math.floor(rgba.length / 4);
  let sum = 0;
  let opaqueCount = 0;
  let transparentCount = 0;
  let nearWhiteCount = 0;

  for (let index = 0; index + 3 < rgba.length; index += 4) {
    if ((rgba[index + 3] ?? 0) <= 128) {
      transparentCount += 1;
      continue;
    }
    const luminance =
      (0.2126 * (rgba[index] ?? 0) + 0.7152 * (rgba[index + 1] ?? 0) + 0.0722 * (rgba[index + 2] ?? 0)) / 255;
    sum += luminance;
    opaqueCount += 1;
    if (luminance > MARK_NEAR_WHITE_LUMINANCE) {
      nearWhiteCount += 1;
    }
  }

  if (opaqueCount === 0) {
    return "dark";
  }

  const meanLuminance = sum / opaqueCount;
  if (meanLuminance > MARK_LIGHT_THRESHOLD) {
    return "light";
  }

  const transparentRatio = totalPixels > 0 ? transparentCount / totalPixels : 0;
  const nearWhiteRatio = nearWhiteCount / opaqueCount;
  return transparentRatio > MARK_TRANSPARENT_BG_RATIO && nearWhiteRatio >= MARK_NEAR_WHITE_FOREGROUND_RATIO
    ? "light"
    : "dark";
}

/**
 * 将单条品牌标志（SVG 或位图）转换为无损 WebP，并返回尺寸与深浅色调元数据。
 */
export async function writeBrandMarkWebp(
  mark: Pick<StoredBrandMarkRow, "brandSlug" | "role" | "bytes" | "mimeType">,
  outDirectory: string,
  publicPath = "/brand-marks",
): Promise<BrandMarkMeta> {
  const bytes = Buffer.from(mark.bytes);
  const vector = mark.mimeType === "image/svg+xml";
  const base = sharp(bytes, vector ? { density: 300 } : {}).ensureAlpha();

  let shaped: Sharp;
  if (mark.role === "logo") {
    let trimmedPng: Buffer;
    try {
      trimmedPng = await base.clone().trim().png().toBuffer();
    } catch {
      trimmedPng = await base.clone().png().toBuffer();
    }
    shaped = sharp(trimmedPng).resize(BRAND_LOGO_MAX_WIDTH, BRAND_LOGO_MAX_HEIGHT, {
      fit: "inside",
      withoutEnlargement: !vector,
    });
  } else {
    shaped = base.resize(BRAND_ICON_SIZE, BRAND_ICON_SIZE, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
  }

  const png = await shaped.png().toBuffer();
  const { data } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const fileName = `${mark.brandSlug}-${mark.role}.webp`;
  const { data: webpBuffer, info } = await sharp(png).webp({ lossless: true }).toBuffer({ resolveWithObject: true });
  await writeFile(join(outDirectory, fileName), webpBuffer);
  const normalizedPublicPath = publicPath.replace(/\/+$/, "");

  return {
    src: `${normalizedPublicPath}/${fileName}`,
    width: info.width,
    height: info.height,
    tone: markTone(data),
  };
}

/**
 * 从 SQLite `brand_marks` 表导出全部品牌标志无损 WebP 至 `apps/site/public/brand-marks/`，
 * 并返回按 `brand_slug` 归组的 `logo` / `icon` 元数据映射。
 */
export async function exportBrandMarks(options: ExportBrandMarksOptions = {}): Promise<ExportBrandMarksResult> {
  const projectRoot = resolve(options.projectRoot ?? process.cwd());
  const dbPath = resolve(options.dbPath ?? join(projectRoot, "workspace-data", "powerrack.sqlite"));
  const outBrandMarksDir = resolve(
    options.outBrandMarksDir ?? join(projectRoot, "apps", "site", "public", "brand-marks"),
  );
  const publicPath = options.publicPath ?? "/brand-marks";

  let rows: StoredBrandMarkRow[] = [];
  if (options.db !== undefined) {
    rows = readAllBrandMarks(options.db);
  } else if (options.skipDb !== true && existsSync(dbPath)) {
    const db = openCatalogDatabase(dbPath, { readonly: true });
    try {
      rows = readAllBrandMarks(db);
    } finally {
      db.close();
    }
  }

  const marksByBrand = new Map<string, BrandMarkPair>();
  if (rows.length === 0) {
    return {
      outBrandMarksDir,
      totalMarks: 0,
      exportedCount: 0,
      marksByBrand,
    };
  }

  await mkdir(outBrandMarksDir, { recursive: true });

  let exportedCount = 0;
  for (const row of rows) {
    const meta = await writeBrandMarkWebp(row, outBrandMarksDir, publicPath);
    const existing = marksByBrand.get(row.brandSlug) ?? {};
    marksByBrand.set(row.brandSlug, {
      ...existing,
      ...(row.role === "logo" ? { logo: meta } : { icon: meta }),
    });
    exportedCount += 1;
  }

  return {
    outBrandMarksDir,
    totalMarks: rows.length,
    exportedCount,
    marksByBrand,
  };
}
