import { existsSync } from "node:fs";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp, { type Sharp } from "sharp";
import {
  inspectImageFile,
  openCatalogDatabase,
  readAllImages,
  type SqliteDatabase,
  type StoredImageRow,
} from "@powerrack/storage";

export const MAIN_IMAGE_MAX_PX = 1200;
export const THUMB_IMAGE_MAX_PX = 400;
export const MAIN_WEBP_QUALITY = 82;
export const THUMB_WEBP_QUALITY = 78;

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

export interface ExportedImageEntry {
  readonly sha256: string;
  readonly mainFile: string;
  readonly thumbFile: string;
  readonly mainPublicPath: string;
  readonly thumbPublicPath: string;
  readonly skipped: boolean;
}

export interface ExportImagesResult {
  readonly outImagesDir: string;
  readonly totalImages: number;
  readonly exportedCount: number;
  readonly skippedCount: number;
  readonly entries: readonly ExportedImageEntry[];
}

interface ImageSourceBlob {
  readonly sha256: string;
  readonly bytes: Buffer;
}

const RASTER_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);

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

async function prepareSharpSource(bytes: Buffer): Promise<Sharp> {
  const stats = await sharp(bytes).stats();
  if (!stats.isOpaque) {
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
 * 从 SQLite `images` 表（及可选本地图片缓存目录）按 SHA-256 哈希导出压缩 WebP 主图与缩略图至
 * `apps/site/public/catalog-images/`。已存在且哈希一致的文件自动跳过；无图时优雅返回 0 计数。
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

  const allBlobs = [...byHash.values()].sort((a, b) => a.sha256.localeCompare(b.sha256));
  if (allBlobs.length === 0) {
    return {
      outImagesDir,
      totalImages: 0,
      exportedCount: 0,
      skippedCount: 0,
      entries: [],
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

    const [hasMain, hasThumb] = await Promise.all([fileExistsAndNonEmpty(mainPath), fileExistsAndNonEmpty(thumbPath)]);

    if (hasMain && hasThumb) {
      skippedCount += 1;
      entries.push({
        sha256: blob.sha256,
        mainFile,
        thumbFile,
        mainPublicPath: `/catalog-images/${mainFile}`,
        thumbPublicPath: `/catalog-images/${thumbFile}`,
        skipped: true,
      });
      continue;
    }

    const baseSource = await prepareSharpSource(blob.bytes);

    if (!hasMain) {
      const mainBuffer = await baseSource
        .clone()
        .resize(mainMaxPx, mainMaxPx, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: MAIN_WEBP_QUALITY })
        .toBuffer();
      await writeFile(mainPath, mainBuffer);
    }

    if (!hasThumb) {
      const thumbBuffer = await baseSource
        .clone()
        .resize(thumbMaxPx, thumbMaxPx, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: THUMB_WEBP_QUALITY })
        .toBuffer();
      await writeFile(thumbPath, thumbBuffer);
    }

    exportedCount += 1;
    entries.push({
      sha256: blob.sha256,
      mainFile,
      thumbFile,
      mainPublicPath: `/catalog-images/${mainFile}`,
      thumbPublicPath: `/catalog-images/${thumbFile}`,
      skipped: false,
    });
  }

  return {
    outImagesDir,
    totalImages: allBlobs.length,
    exportedCount,
    skippedCount,
    entries,
  };
}
