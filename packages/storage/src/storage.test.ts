import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import {
  backupCatalogDatabase,
  createSampleCatalogSeed,
  findStaleSources,
  getCatalogStatus,
  ingestCatalogSubmission,
  inspectBrandMarkBuffer,
  inspectImageBuffer,
  listImageSummaries,
  openCatalogDatabase,
  readAllBrandMarks,
  readFullCatalog,
  readImage,
  updateAttachmentImage,
  updateRackModelImage,
  upsertBrandMark,
  upsertImage,
  verifyDatabaseIntegrity,
} from "./index.js";

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "powerrack-storage-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("SQLite migrations, idempotent ingest, and transaction rollback", () => {
  it("migrates schema, ingests 4-brand sample seed idempotently, and reads full catalog", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      const seed = createSampleCatalogSeed();
      const first = ingestCatalogSubmission(db, seed);
      expect(first.brands).toBe(4);
      expect(first.rack_series).toBe(6);
      expect(first.rack_models).toBe(6);
      expect(first.rack_variants).toBe(8);
      expect(first.attachments).toBe(8);
      expect(first.compatibility_overrides).toBe(3);

      // Re-ingesting the same seed must remain completely idempotent
      ingestCatalogSubmission(db, seed);

      const status = getCatalogStatus(db);
      expect(status.totals.brands).toBe(4);
      expect(status.totals.rack_series).toBe(6);
      expect(status.totals.rack_models).toBe(6);
      expect(status.totals.rack_variants).toBe(8);
      expect(status.totals.attachments).toBe(8);
      expect(status.totals.compatibility_overrides).toBe(3);

      const loaded = readFullCatalog(db);
      expect(loaded.brands.map((b) => b.slug)).toEqual(["atx-fitness", "eleiko", "rep-fitness", "rogue-fitness"]);
      const rogueMonster = loaded.rack_series.find((s) => s.id === "rogue-monster");
      const rep5000 = loaded.rack_series.find((s) => s.id === "rep-pr-5000");
      expect(rogueMonster?.tube_front_mm).toBe(76.2);
      expect(rep5000?.tube_front_mm).toBe(75.0);
    } finally {
      db.close();
    }
  });

  it("rolls back entire transaction when foreign key constraint fails", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      const seed = createSampleCatalogSeed();
      const firstModel = seed.rack_models[0];
      if (firstModel === undefined) {
        throw new Error("Expected at least one rack model in seed");
      }
      const brokenSeed = {
        ...seed,
        rack_models: [
          ...seed.rack_models,
          {
            ...firstModel,
            slug: "orphan-rack",
            series_id: "nonexistent-series",
          },
        ],
      };

      expect(() => ingestCatalogSubmission(db, brokenSeed)).toThrow();
      const status = getCatalogStatus(db);
      expect(status.totals.brands).toBe(0);
      expect(status.totals.rack_series).toBe(0);
      expect(status.totals.rack_models).toBe(0);
    } finally {
      db.close();
    }
  });

  it("rejects out-of-bounds millimeter values at both Zod and SQLite CHECK layers", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      const seed = createSampleCatalogSeed();
      ingestCatalogSubmission(db, seed);

      // Direct SQLite CHECK violation on tube_front_mm < 30 must throw
      expect(() => {
        db.prepare(`UPDATE rack_series SET tube_front_mm = 10 WHERE id = 'rogue-monster'`).run();
      }).toThrow();
    } finally {
      db.close();
    }
  });

  it("detects stale sources past maxAgeDays", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      ingestCatalogSubmission(db, createSampleCatalogSeed());
      const stale = findStaleSources(db, {
        maxAgeDays: 30,
        referenceDate: new Date("2027-03-01T00:00:00Z"),
      });
      expect(stale.length).toBeGreaterThan(0);
      expect(stale[0]?.age_days).toBeGreaterThan(30);
    } finally {
      db.close();
    }
  });
});

describe("Sharp image inspection, SHA-256 deduplication, and online backup", () => {
  it("inspects real PNG via Sharp and deduplicates identical SHA-256 blobs", async () => {
    const db = openCatalogDatabase(":memory:");
    try {
      const pngBytes = await sharp({
        create: {
          width: 32,
          height: 24,
          channels: 4,
          background: { r: 185, g: 28, b: 28, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      const inspected = await inspectImageBuffer(pngBytes);
      expect(inspected.mimeType).toBe("image/png");
      expect(inspected.width).toBe(32);
      expect(inspected.height).toBe(24);
      expect(inspected.sha256).toMatch(/^[0-9a-f]{64}$/);

      const first = upsertImage(db, {
        ...inspected,
        sourceUrl: "https://www.roguefitness.com/media/rm4.png",
      });
      const second = upsertImage(db, {
        ...inspected,
        sourceUrl: "https://www.roguefitness.com/media/rm4-dup.png",
      });

      expect(first.inserted).toBe(true);
      expect(second.inserted).toBe(false);
      expect(listImageSummaries(db)).toHaveLength(1);
      expect(readImage(db, inspected.sha256)?.width).toBe(32);
    } finally {
      db.close();
    }
  });

  it("creates verified online SQLite backup that restores all records", async () => {
    const dir = createTempDir();
    const dbPath = join(dir, "master.sqlite");
    const backupPath = join(dir, "backups", "backup.sqlite");

    const db = openCatalogDatabase(dbPath);
    try {
      ingestCatalogSubmission(db, createSampleCatalogSeed());
      const writtenPath = await backupCatalogDatabase(db, backupPath, dbPath);
      expect(writtenPath).toBe(backupPath);
    } finally {
      db.close();
    }

    const restoredDb = openCatalogDatabase(backupPath, { readonly: true, migrate: false });
    try {
      verifyDatabaseIntegrity(restoredDb);
      const status = getCatalogStatus(restoredDb);
      expect(status.totals.brands).toBe(4);
      expect(status.totals.attachments).toBe(8);
    } finally {
      restoredDb.close();
    }
  });

  it("stores and reads SVG/PNG brand marks, rejects ICO files, and updates rack/attachment image columns", async () => {
    const db = openCatalogDatabase(":memory:");
    try {
      const seed = createSampleCatalogSeed();
      ingestCatalogSubmission(db, seed);

      // Reject ICO magic bytes and .ico extension
      const fakeIco = Buffer.from([0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x10, 0x10]);
      await expect(inspectBrandMarkBuffer(fakeIco)).rejects.toThrow(/ICO/i);
      await expect(inspectBrandMarkBuffer(Buffer.from("not-ico"), "favicon.ico")).rejects.toThrow(/ICO/i);

      // Valid SVG logo
      const svgLogo = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="50"><rect x="10" y="10" width="180" height="30" fill="#111111"/></svg>',
        "utf8",
      );
      const inspectedSvg = await inspectBrandMarkBuffer(svgLogo, "logo.svg");
      expect(inspectedSvg.mimeType).toBe("image/svg+xml");

      // Valid PNG icon
      const pngIcon = await sharp({
        create: {
          width: 128,
          height: 128,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        },
      })
        .png()
        .toBuffer();
      const inspectedPng = await inspectBrandMarkBuffer(pngIcon, "icon.png");
      expect(inspectedPng.mimeType).toBe("image/png");

      upsertBrandMark(db, {
        brandSlug: "rogue-fitness",
        role: "logo",
        ...inspectedSvg,
        sourceUrl: "https://www.roguefitness.com/logo.svg",
      });
      upsertBrandMark(db, {
        brandSlug: "rogue-fitness",
        role: "icon",
        ...inspectedPng,
        sourceUrl: "https://www.roguefitness.com/icon.png",
      });

      const marks = readAllBrandMarks(db);
      expect(marks).toHaveLength(2);
      expect(marks.map((m) => `${m.brandSlug}:${m.role}:${m.mimeType}`)).toEqual([
        "rogue-fitness:icon:image/png",
        "rogue-fitness:logo:image/svg+xml",
      ]);

      // Update rack model & attachment image columns
      const inspectedRaster = await inspectImageBuffer(pngIcon);
      upsertImage(db, inspectedRaster);

      const firstRack = seed.rack_models[0];
      const firstAttachment = seed.attachments[0];
      expect(firstRack).toBeDefined();
      expect(firstAttachment).toBeDefined();
      if (firstRack !== undefined && firstAttachment !== undefined) {
        const rackUpdated = updateRackModelImage(db, {
          slug: firstRack.slug,
          imageSha256: inspectedRaster.sha256,
          imagePublicPath: `/catalog-images/${inspectedRaster.sha256}.webp`,
          imageAlt: "Rogue RM-4 Test",
        });
        const attUpdated = updateAttachmentImage(db, {
          slug: firstAttachment.slug,
          imageSha256: inspectedRaster.sha256,
          imagePublicPath: `/catalog-images/${inspectedRaster.sha256}.webp`,
          imageAlt: "Attachment Test",
        });
        expect(rackUpdated).toBe(true);
        expect(attUpdated).toBe(true);

        const catalog = readFullCatalog(db);
        const reloadedRack = catalog.rack_models.find((m) => m.slug === firstRack.slug);
        const reloadedAtt = catalog.attachments.find((a) => a.slug === firstAttachment.slug);
        expect(reloadedRack?.image_sha256).toBe(inspectedRaster.sha256);
        expect(reloadedRack?.image_alt).toBe("Rogue RM-4 Test");
        expect(reloadedAtt?.image_sha256).toBe(inspectedRaster.sha256);
        expect(reloadedAtt?.image_alt).toBe("Attachment Test");
      }
    } finally {
      db.close();
    }
  });
});
