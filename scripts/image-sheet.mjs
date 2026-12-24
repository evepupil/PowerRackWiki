// Generates 48-per-sheet PNG contact sheets for racks, attachments, and brand marks
// from exported `apps/site/src/data/catalog-core.json` and `apps/site/public/`.
//
// Usage:
//   node scripts/image-sheet.mjs [--out <dir>] [--data <catalog-core.json>] [--public <dir>]
//
// Outputs (default: artifacts/image-sheets/):
//   - racks-0.png, racks-1.png, ... (8 cols x 6 rows = 48 items/sheet, 160px cell + 30px label)
//   - attachments-0.png, attachments-1.png, ...
//   - brand-marks.png (all brands: logo on light, logo on dark #222222, icon on light, icon on dark)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const CELL = 160;
const LABEL = 30;
const COLUMNS = 8;
const PER_SHEET = 48;

const MARK_COL_W = 220;
const MARK_ROW_H = 96;
const MARK_LABEL_H = 28;
const MARK_HEADER_H = 34;

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 || index + 1 >= process.argv.length ? fallback : process.argv[index + 1];
}

function escapeXml(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function resolvePublicAsset(publicDir, srcPath) {
  if (typeof srcPath !== "string" || srcPath.trim() === "") {
    return null;
  }
  const normalized = srcPath.replace(/^\/+/, "");
  const fullPath = join(publicDir, normalized);
  return existsSync(fullPath) ? fullPath : null;
}

async function productTile(publicDir, srcPath) {
  const filePath = resolvePublicAsset(publicDir, srcPath);
  if (!filePath) {
    return sharp({
      create: { width: CELL - 8, height: CELL - 8, channels: 3, background: "#e2e2e2" },
    })
      .composite([
        {
          input: Buffer.from(
            `<svg width="${CELL - 8}" height="${CELL - 8}"><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-size="12" font-family="Arial" fill="#777777">(no image)</text></svg>`,
          ),
          left: 0,
          top: 0,
        },
      ])
      .png()
      .toBuffer();
  }

  return sharp(readFileSync(filePath))
    .resize(CELL - 8, CELL - 8, { fit: "contain", background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer();
}

function makeLabel(text, left, top, width = CELL, height = LABEL) {
  return {
    input: Buffer.from(
      `<svg width="${width}" height="${height}"><text x="4" y="18" font-size="11" font-family="Arial" fill="#222222">${escapeXml(text.slice(0, 26))}</text></svg>`,
    ),
    left,
    top,
  };
}

async function writeProductSheets(prefix, items, publicDir, outDir) {
  if (items.length === 0) {
    return;
  }
  for (let start = 0; start < items.length; start += PER_SHEET) {
    const chunk = items.slice(start, start + PER_SHEET);
    const parts = [];
    for (const [offset, item] of chunk.entries()) {
      const left = (offset % COLUMNS) * CELL;
      const top = Math.floor(offset / COLUMNS) * (CELL + LABEL);
      const src = item.image_meta?.thumb_src ?? item.image_meta?.src ?? item.image_public_path ?? null;
      parts.push({ input: await productTile(publicDir, src), left: left + 4, top: top + 4 });
      parts.push(makeLabel(`${String(start + offset + 1)}. ${item.slug}`, left, top + CELL));
    }
    const rows = Math.ceil(chunk.length / COLUMNS);
    const outFile = join(outDir, `${prefix}-${String(start / PER_SHEET)}.png`);
    const outBuffer = await sharp({
      create: { width: COLUMNS * CELL, height: rows * (CELL + LABEL), channels: 3, background: "#eeeeee" },
    })
      .composite(parts)
      .png()
      .toBuffer();
    writeFileSync(outFile, outBuffer);
    process.stdout.write(`${outFile}\n`);
  }
}

async function renderMarkTile(publicDir, markMeta, backgroundHex, maxW, maxH) {
  const tileW = MARK_COL_W - 12;
  const tileH = MARK_ROW_H - 12;
  const filePath = resolvePublicAsset(publicDir, markMeta?.src ?? null);

  if (!filePath) {
    const textFill = backgroundHex === "#222222" ? "#999999" : "#777777";
    return sharp({
      create: { width: tileW, height: tileH, channels: 3, background: backgroundHex },
    })
      .composite([
        {
          input: Buffer.from(
            `<svg width="${tileW}" height="${tileH}"><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-size="11" font-family="Arial" fill="${textFill}">(missing)</text></svg>`,
          ),
          left: 0,
          top: 0,
        },
      ])
      .png()
      .toBuffer();
  }

  const resized = await sharp(readFileSync(filePath))
    .ensureAlpha()
    .resize(maxW, maxH, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();

  return sharp({
    create: { width: tileW, height: tileH, channels: 3, background: backgroundHex },
  })
    .composite([{ input: resized, gravity: "centre" }])
    .png()
    .toBuffer();
}

async function writeBrandMarksSheet(brands, publicDir, outDir) {
  if (brands.length === 0) {
    return;
  }

  const totalW = MARK_COL_W * 4;
  const totalH = MARK_HEADER_H + brands.length * (MARK_ROW_H + MARK_LABEL_H);
  const parts = [];

  const columnTitles = ["Logo (Light #ffffff)", "Logo (Dark #222222)", "Icon (Light #ffffff)", "Icon (Dark #222222)"];
  for (const [colIdx, title] of columnTitles.entries()) {
    parts.push({
      input: Buffer.from(
        `<svg width="${MARK_COL_W}" height="${MARK_HEADER_H}"><text x="10" y="22" font-size="12" font-weight="bold" font-family="Arial" fill="#222222">${escapeXml(title)}</text></svg>`,
      ),
      left: colIdx * MARK_COL_W,
      top: 0,
    });
  }

  for (const [rowIdx, brand] of brands.entries()) {
    const rowTop = MARK_HEADER_H + rowIdx * (MARK_ROW_H + MARK_LABEL_H);
    const [logoLight, logoDark, iconLight, iconDark] = await Promise.all([
      renderMarkTile(publicDir, brand.logo_mark, "#ffffff", MARK_COL_W - 28, MARK_ROW_H - 24),
      renderMarkTile(publicDir, brand.logo_mark, "#222222", MARK_COL_W - 28, MARK_ROW_H - 24),
      renderMarkTile(publicDir, brand.icon_mark, "#ffffff", MARK_ROW_H - 24, MARK_ROW_H - 24),
      renderMarkTile(publicDir, brand.icon_mark, "#222222", MARK_ROW_H - 24, MARK_ROW_H - 24),
    ]);

    parts.push({ input: logoLight, left: 6, top: rowTop + 6 });
    parts.push({ input: logoDark, left: MARK_COL_W + 6, top: rowTop + 6 });
    parts.push({ input: iconLight, left: MARK_COL_W * 2 + 6, top: rowTop + 6 });
    parts.push({ input: iconDark, left: MARK_COL_W * 3 + 6, top: rowTop + 6 });

    const logoTone = brand.logo_mark ? brand.logo_mark.tone : "none";
    const iconTone = brand.icon_mark ? brand.icon_mark.tone : "none";
    const rowCaption = `${String(rowIdx + 1)}. ${brand.slug} (${brand.name}) — logo: ${logoTone} | icon: ${iconTone}`;
    parts.push({
      input: Buffer.from(
        `<svg width="${totalW}" height="${MARK_LABEL_H}"><text x="8" y="18" font-size="12" font-family="Arial" fill="#222222">${escapeXml(rowCaption)}</text></svg>`,
      ),
      left: 0,
      top: rowTop + MARK_ROW_H,
    });
  }

  const outFile = join(outDir, "brand-marks.png");
  const outBuffer = await sharp({
    create: { width: totalW, height: totalH, channels: 3, background: "#eeeeee" },
  })
    .composite(parts)
    .png()
    .toBuffer();
  writeFileSync(outFile, outBuffer);
  process.stdout.write(`${outFile}\n`);
}

async function main() {
  const dataPath = resolve(option("data", join(PROJECT_ROOT, "apps", "site", "src", "data", "catalog-core.json")));
  const publicDir = resolve(option("public", join(PROJECT_ROOT, "apps", "site", "public")));
  const outDir = resolve(option("out", join(PROJECT_ROOT, "artifacts", "image-sheets")));

  if (!existsSync(dataPath)) {
    throw new Error(`Catalog data not found at ${dataPath}. Run \`pnpm wiki export\` first.`);
  }

  mkdirSync(outDir, { recursive: true });
  const catalog = JSON.parse(readFileSync(dataPath, "utf8"));

  const racks = Array.isArray(catalog.rack_models) ? catalog.rack_models : [];
  const attachments = Array.isArray(catalog.attachments) ? catalog.attachments : [];
  const brands = Array.isArray(catalog.brands) ? catalog.brands : [];

  await writeProductSheets("racks", racks, publicDir, outDir);
  await writeProductSheets("attachments", attachments, publicDir, outDir);
  await writeBrandMarksSheet(brands, publicDir, outDir);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
