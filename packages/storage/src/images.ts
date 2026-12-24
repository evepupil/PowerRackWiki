import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import sharp from "sharp";
import type { Metadata } from "sharp";
import type { SqliteDatabase } from "./db.js";

export type SupportedRasterMimeType = "image/jpeg" | "image/png" | "image/webp" | "image/avif";
export type BrandMarkRole = "logo" | "icon";
export type SupportedBrandMarkMimeType = "image/svg+xml" | SupportedRasterMimeType;

export interface InspectedImageBlob {
  readonly sha256: string;
  readonly bytes: Buffer;
  readonly mimeType: SupportedRasterMimeType;
  readonly width: number;
  readonly height: number;
}

export interface InspectedBrandMarkBlob {
  readonly sha256: string;
  readonly bytes: Buffer;
  readonly mimeType: SupportedBrandMarkMimeType;
}

export interface StoredBrandMarkRow {
  readonly brandSlug: string;
  readonly role: BrandMarkRole;
  readonly sha256: string;
  readonly bytes: Buffer;
  readonly mimeType: SupportedBrandMarkMimeType;
  readonly sourceUrl: string | null;
  readonly createdAt: string;
}

export interface StoredImageRow {
  readonly sha256: string;
  readonly bytes: Buffer;
  readonly mimeType: SupportedRasterMimeType;
  readonly width: number;
  readonly height: number;
  readonly sourceUrl: string | null;
  readonly createdAt: string;
}

export interface StoredImageSummary {
  readonly sha256: string;
  readonly mimeType: SupportedRasterMimeType;
  readonly width: number;
  readonly height: number;
  readonly byteLength: number;
  readonly sourceUrl: string | null;
  readonly createdAt: string;
}

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
export const SHA256_LOWER_HEX_REGEX = /^[0-9a-f]{64}$/;

function normalizePathForComparison(filePath: string): string {
  const resolved = resolve(filePath);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function pathIsWithin(baseDirectory: string, targetPath: string): boolean {
  const normalizedBase = normalizePathForComparison(baseDirectory);
  const normalizedTarget = normalizePathForComparison(targetPath);
  const rel = relative(normalizedBase, normalizedTarget);
  if (rel === "") {
    return true;
  }
  if (isAbsolute(rel)) {
    return false;
  }
  return rel !== ".." && !rel.startsWith(`..${sep}`);
}

function detectRasterMimeType(metadata: Metadata): SupportedRasterMimeType {
  if (metadata.format === "jpeg") {
    return "image/jpeg";
  }
  if (metadata.format === "png") {
    return "image/png";
  }
  if (metadata.format === "webp") {
    return "image/webp";
  }
  if (metadata.mediaType === "image/avif" || (metadata.format === "heif" && metadata.compression === "av1")) {
    return "image/avif";
  }
  throw new Error("Image must be a valid JPEG, PNG, WebP, or AVIF raster image");
}

export function computeImageSha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * 使用 Sharp 解码校验图片字节流，获取真实宽高与 SHA-256 摘要。
 */
export async function inspectImageBuffer(inputBytes: Uint8Array): Promise<InspectedImageBlob> {
  if (inputBytes.byteLength === 0) {
    throw new Error("Image buffer must not be empty");
  }
  if (inputBytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error("Image exceeds the 20 MiB maximum file size");
  }

  const buffer = Buffer.from(inputBytes);
  const sharpOptions = {
    failOn: "error" as const,
    limitInputPixels: MAX_IMAGE_PIXELS,
    animated: true,
  };

  const metadata = await sharp(buffer, sharpOptions).metadata();
  const mimeType = detectRasterMimeType(metadata);
  const width = metadata.width;
  const height = metadata.height;
  const pages = metadata.pages ?? 1;
  const pageHeight = metadata.pageHeight ?? height;
  const totalPixels = width * pageHeight * pages;

  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isSafeInteger(totalPixels) ||
    totalPixels <= 0 ||
    totalPixels > MAX_IMAGE_PIXELS
  ) {
    throw new Error("Image has invalid or excessive pixel dimensions");
  }

  await sharp(buffer, sharpOptions).raw().toBuffer();

  return {
    sha256: computeImageSha256(buffer),
    bytes: buffer,
    mimeType,
    width,
    height,
  };
}

/**
 * 从磁盘读取并校验图片，可选限制在 baseDirectory 沙箱内。
 */
export async function inspectImageFile(filePath: string, baseDirectory?: string): Promise<InspectedImageBlob> {
  let resolvedPath: string;
  if (baseDirectory !== undefined) {
    const canonicalBase = await realpath(baseDirectory);
    const candidatePath = isAbsolute(filePath) ? resolve(filePath) : resolve(canonicalBase, filePath);
    if (!pathIsWithin(canonicalBase, candidatePath)) {
      throw new Error(`Image path escapes base directory: ${filePath}`);
    }
    const canonicalTarget = await realpath(candidatePath);
    if (!pathIsWithin(canonicalBase, canonicalTarget)) {
      throw new Error(`Image realpath escapes base directory: ${filePath}`);
    }
    resolvedPath = canonicalTarget;
  } else {
    resolvedPath = await realpath(resolve(filePath));
  }

  const fileStat = await stat(resolvedPath);
  if (!fileStat.isFile()) {
    throw new Error(`Image path is not a regular file: ${filePath}`);
  }
  if (fileStat.size > MAX_IMAGE_BYTES) {
    throw new Error(`Image file exceeds 20 MiB limit: ${filePath}`);
  }

  const bytes = await readFile(resolvedPath);
  return inspectImageBuffer(bytes);
}

/**
 * 按 SHA-256 幂等去重写入 images 表（相同摘要自动忽略，返回是否新插入）。
 */
export function upsertImage(
  db: SqliteDatabase,
  blob: {
    readonly sha256: string;
    readonly bytes: Uint8Array;
    readonly mimeType: SupportedRasterMimeType;
    readonly width: number;
    readonly height: number;
    readonly sourceUrl?: string | null;
  },
): { readonly sha256: string; readonly inserted: boolean } {
  if (!SHA256_LOWER_HEX_REGEX.test(blob.sha256)) {
    throw new Error(`Image sha256 must match /^[0-9a-f]{64}$/ (received: ${blob.sha256})`);
  }
  const computed = computeImageSha256(blob.bytes);
  if (computed !== blob.sha256) {
    throw new Error(`Image sha256 mismatch: expected ${blob.sha256}, computed ${computed}`);
  }
  const createdAt = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO images (sha256, bytes, mime_type, width, height, source_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(sha256) DO NOTHING`,
    )
    .run(
      blob.sha256,
      Buffer.from(blob.bytes),
      blob.mimeType,
      blob.width,
      blob.height,
      blob.sourceUrl ?? null,
      createdAt,
    );

  return { sha256: blob.sha256, inserted: result.changes > 0 };
}

interface RawImageSqlRow {
  readonly sha256: string;
  readonly bytes: Buffer;
  readonly mime_type: SupportedRasterMimeType;
  readonly width: number;
  readonly height: number;
  readonly source_url: string | null;
  readonly created_at: string;
}

export function readImage(db: SqliteDatabase, sha256: string): StoredImageRow | undefined {
  const row = db
    .prepare("SELECT sha256, bytes, mime_type, width, height, source_url, created_at FROM images WHERE sha256 = ?")
    .get(sha256) as RawImageSqlRow | undefined;
  if (row === undefined) {
    return undefined;
  }
  return {
    sha256: row.sha256,
    bytes: row.bytes,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    sourceUrl: row.source_url,
    createdAt: row.created_at,
  };
}

export function readAllImages(db: SqliteDatabase): StoredImageRow[] {
  const rows = db
    .prepare("SELECT sha256, bytes, mime_type, width, height, source_url, created_at FROM images ORDER BY sha256")
    .all() as RawImageSqlRow[];
  return rows.map((row) => ({
    sha256: row.sha256,
    bytes: row.bytes,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    sourceUrl: row.source_url,
    createdAt: row.created_at,
  }));
}

interface RawImageSummarySqlRow {
  readonly sha256: string;
  readonly mime_type: SupportedRasterMimeType;
  readonly width: number;
  readonly height: number;
  readonly byte_length: number;
  readonly source_url: string | null;
  readonly created_at: string;
}

export function listImageSummaries(db: SqliteDatabase): StoredImageSummary[] {
  const rows = db
    .prepare(
      "SELECT sha256, mime_type, width, height, length(bytes) AS byte_length, source_url, created_at FROM images ORDER BY sha256",
    )
    .all() as RawImageSummarySqlRow[];
  return rows.map((row) => ({
    sha256: row.sha256,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    byteLength: row.byte_length,
    sourceUrl: row.source_url,
    createdAt: row.created_at,
  }));
}

function isIcoBuffer(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    (bytes[2] === 0x01 || bytes[2] === 0x02) &&
    bytes[3] === 0x00
  );
}

function looksLikeSvg(bytes: Buffer): boolean {
  const text = bytes
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trim();
  return /<svg\b/i.test(text) && /<\/svg>/i.test(text);
}

/**
 * 校验品牌标志（SVG 或 PNG/JPEG/WebP/AVIF），显式拒绝 `.ico` 与不可解码文件。
 */
export async function inspectBrandMarkBuffer(
  inputBytes: Uint8Array,
  hintPath?: string,
): Promise<InspectedBrandMarkBlob> {
  if (hintPath?.toLowerCase().endsWith(".ico") === true) {
    throw new Error(`ICO files are not supported for brand marks: ${hintPath}`);
  }
  if (inputBytes.byteLength === 0) {
    throw new Error("Brand mark buffer must not be empty");
  }
  if (inputBytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error("Brand mark exceeds the 20 MiB maximum file size");
  }
  if (isIcoBuffer(inputBytes)) {
    throw new Error("ICO binary format is not supported for brand marks; use SVG, PNG, JPEG, WebP, or AVIF");
  }

  const buffer = Buffer.from(inputBytes);
  if (looksLikeSvg(buffer)) {
    await sharp(buffer, { density: 300, limitInputPixels: MAX_IMAGE_PIXELS }).png().toBuffer();
    return {
      sha256: computeImageSha256(buffer),
      bytes: buffer,
      mimeType: "image/svg+xml",
    };
  }

  const raster = await inspectImageBuffer(buffer);
  return {
    sha256: raster.sha256,
    bytes: raster.bytes,
    mimeType: raster.mimeType,
  };
}

/**
 * 幂等写入或更新品牌标志（按 `(brand_slug, role)` 主键覆盖）。
 */
export function upsertBrandMark(
  db: SqliteDatabase,
  mark: {
    readonly brandSlug: string;
    readonly role: BrandMarkRole;
    readonly sha256?: string;
    readonly bytes: Uint8Array;
    readonly mimeType: SupportedBrandMarkMimeType;
    readonly sourceUrl?: string | null;
  },
): {
  readonly brandSlug: string;
  readonly role: BrandMarkRole;
  readonly sha256: string;
  readonly updated: boolean;
} {
  if (mark.bytes.byteLength === 0) {
    throw new Error("Brand mark bytes must not be empty");
  }
  const computed = computeImageSha256(mark.bytes);
  if (mark.sha256 !== undefined) {
    if (!SHA256_LOWER_HEX_REGEX.test(mark.sha256)) {
      throw new Error(`Brand mark sha256 must match /^[0-9a-f]{64}$/ (received: ${mark.sha256})`);
    }
    if (mark.sha256 !== computed) {
      throw new Error(`Brand mark sha256 mismatch: expected ${mark.sha256}, computed ${computed}`);
    }
  }

  const createdAt = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO brand_marks (brand_slug, role, sha256, bytes, mime_type, source_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(brand_slug, role) DO UPDATE SET
         sha256 = excluded.sha256,
         bytes = excluded.bytes,
         mime_type = excluded.mime_type,
         source_url = excluded.source_url,
         created_at = excluded.created_at`,
    )
    .run(
      mark.brandSlug,
      mark.role,
      computed,
      Buffer.from(mark.bytes),
      mark.mimeType,
      mark.sourceUrl ?? null,
      createdAt,
    );

  return {
    brandSlug: mark.brandSlug,
    role: mark.role,
    sha256: computed,
    updated: result.changes > 0,
  };
}

interface RawBrandMarkSqlRow {
  readonly brand_slug: string;
  readonly role: BrandMarkRole;
  readonly sha256: string;
  readonly bytes: Buffer;
  readonly mime_type: SupportedBrandMarkMimeType;
  readonly source_url: string | null;
  readonly created_at: string;
}

export function readAllBrandMarks(db: SqliteDatabase): StoredBrandMarkRow[] {
  const tableRow = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name = 'brand_marks'").get() as
    { readonly name: string } | undefined;
  if (tableRow === undefined) {
    return [];
  }

  const rows = db
    .prepare(
      "SELECT brand_slug, role, sha256, bytes, mime_type, source_url, created_at FROM brand_marks ORDER BY brand_slug, role",
    )
    .all() as RawBrandMarkSqlRow[];
  return rows.map((row) => ({
    brandSlug: row.brand_slug,
    role: row.role,
    sha256: row.sha256,
    bytes: row.bytes,
    mimeType: row.mime_type,
    sourceUrl: row.source_url,
    createdAt: row.created_at,
  }));
}
