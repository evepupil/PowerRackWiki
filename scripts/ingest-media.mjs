// Ingests all workspace-data/inbox/*/media-manifest.json files into SQLite (images, brand_marks,
// rack_models, attachments) and syncs image_sha256 / image_public_path / image_alt back into
// each brand's workspace-data/inbox/<brand>/submission.json so `pnpm wiki ingest` preserves them.
//
// Usage:
//   node scripts/ingest-media.mjs [--db <path>] [--inbox <dir>] [--brand <slug>] [--dry-run]

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "tsx/esm/api";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function getOption(name, fallback) {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx === -1 || idx + 1 >= process.argv.length) {
    return fallback;
  }
  return process.argv[idx + 1];
}

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}

function normalizeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return null;
  }
  const trimmed = rawUrl.trim();
  return trimmed.startsWith("https://") ? trimmed : null;
}

function formatPct(hit, total) {
  if (total === 0) {
    return "0/0 (100.0%)";
  }
  return `${String(hit)}/${String(total)} (${((hit / total) * 100).toFixed(1)}%)`;
}

function discoverManifestPaths(inboxDir, brandFilter) {
  if (!existsSync(inboxDir)) {
    return [];
  }
  const entries = readdirSync(inboxDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  const manifests = [];
  for (const entry of entries) {
    if (brandFilter && entry.name !== brandFilter) {
      continue;
    }
    const manifestPath = join(inboxDir, entry.name, "media-manifest.json");
    if (existsSync(manifestPath)) {
      manifests.push({ brandDirName: entry.name, manifestPath });
    }
  }
  return manifests;
}

async function main() {
  const unregister = register();
  let db;
  try {
    const storage = await import("@powerrack/storage");
    const {
      inspectBrandMarkBuffer,
      inspectImageBuffer,
      openCatalogDatabase,
      updateAttachmentImage,
      updateRackModelImage,
      upsertBrandMark,
      upsertImage,
    } = storage;

    const dbPath = resolve(getOption("db", join(PROJECT_ROOT, "workspace-data", "powerrack.sqlite")));
    const inboxDir = resolve(getOption("inbox", join(PROJECT_ROOT, "workspace-data", "inbox")));
    const brandFilter = getOption("brand", undefined);
    const dryRun = hasFlag("dry-run");

    const manifests = discoverManifestPaths(inboxDir, brandFilter);
    if (manifests.length === 0) {
      throw new Error(
        brandFilter
          ? `No media-manifest.json found for brand "${brandFilter}" under ${inboxDir}`
          : `No media-manifest.json files found under ${inboxDir}`,
      );
    }

    db = openCatalogDatabase(dbPath, { readonly: false, migrate: true });

    const summaryRows = [];
    const warnings = [];
    let grandRacksMatched = 0;
    let grandRacksTotal = 0;
    let grandAttachmentsMatched = 0;
    let grandAttachmentsTotal = 0;
    let grandLogos = 0;
    let grandIcons = 0;

    for (const { brandDirName, manifestPath } of manifests) {
      const brandDir = dirname(manifestPath);
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      const brandSlug =
        typeof manifest.brand === "string" && manifest.brand.trim() ? manifest.brand.trim() : brandDirName;

      const submissionPath = join(brandDir, "submission.json");
      const hasSubmission = existsSync(submissionPath);
      const submission = hasSubmission ? JSON.parse(readFileSync(submissionPath, "utf8")) : null;

      const rackBySlug = new Map(
        Array.isArray(submission?.rack_models) ? submission.rack_models.map((m) => [m.slug, m]) : [],
      );
      const attachmentBySlug = new Map(
        Array.isArray(submission?.attachments) ? submission.attachments.map((a) => [a.slug, a]) : [],
      );

      let logoStatus = "missing";
      let iconStatus = "missing";

      // 1. Brand marks (logo & icon)
      const brandMarks = manifest.brandMarks ?? {};
      for (const role of ["logo", "icon"]) {
        const entry = brandMarks[role];
        if (!entry || typeof entry.localPath !== "string" || entry.localPath.trim() === "") {
          continue;
        }
        const markFile = resolve(brandDir, entry.localPath);
        if (!existsSync(markFile)) {
          warnings.push(`[${brandSlug}] Missing brand mark (${role}) file: ${markFile}`);
          continue;
        }
        try {
          const bytes = readFileSync(markFile);
          const inspected = await inspectBrandMarkBuffer(bytes, markFile);
          const sourceUrl = normalizeHttpsUrl(entry.sourceUrl);
          if (!dryRun) {
            upsertBrandMark(db, {
              brandSlug,
              role,
              sha256: inspected.sha256,
              bytes: inspected.bytes,
              mimeType: inspected.mimeType,
              sourceUrl,
            });
          }
          const mimeShort = inspected.mimeType.replace("image/", "").replace("+xml", "");
          if (role === "logo") {
            logoStatus = `OK (${mimeShort})`;
            grandLogos += 1;
          } else {
            iconStatus = `OK (${mimeShort})`;
            grandIcons += 1;
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`[${brandSlug}] Invalid brand mark (${role}) ${entry.localPath}: ${msg}`);
          if (role === "logo") {
            logoStatus = "ERROR";
          } else {
            iconStatus = "ERROR";
          }
        }
      }

      // 2. Rack model images
      let racksMatched = 0;
      const rackEntries = Array.isArray(manifest.racks) ? manifest.racks : [];
      const matchedRackSlugs = new Set();
      for (const entry of rackEntries) {
        if (!entry || typeof entry.slug !== "string" || typeof entry.localPath !== "string") {
          continue;
        }
        const imgFile = resolve(brandDir, entry.localPath);
        if (!existsSync(imgFile)) {
          warnings.push(`[${brandSlug}] Missing rack image file for "${entry.slug}": ${imgFile}`);
          continue;
        }
        try {
          const bytes = readFileSync(imgFile);
          const inspected = await inspectImageBuffer(bytes);
          const sourceUrl = normalizeHttpsUrl(entry.imageSourceUrl);
          const publicPath = `/catalog-images/${inspected.sha256}.webp`;
          const alt =
            typeof entry.alt === "string" && entry.alt.trim().length > 0
              ? entry.alt.trim()
              : (rackBySlug.get(entry.slug)?.name ?? entry.slug);

          if (!dryRun) {
            upsertImage(db, {
              ...inspected,
              sourceUrl,
            });
            const updated = updateRackModelImage(db, {
              slug: entry.slug,
              imageSha256: inspected.sha256,
              imagePublicPath: publicPath,
              imageAlt: alt,
            });
            if (!updated) {
              warnings.push(`[${brandSlug}] Rack slug "${entry.slug}" not found in SQLite rack_models`);
            }
          }

          const submissionModel = rackBySlug.get(entry.slug);
          if (submissionModel) {
            submissionModel.image_sha256 = inspected.sha256;
            submissionModel.image_public_path = publicPath;
            submissionModel.image_alt = alt;
          }

          matchedRackSlugs.add(entry.slug);
          racksMatched += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`[${brandSlug}] Failed rack image "${entry.slug}" (${entry.localPath}): ${msg}`);
        }
      }

      // Clear stale image links for racks removed from manifest
      for (const [slug, submissionModel] of rackBySlug.entries()) {
        if (!matchedRackSlugs.has(slug)) {
          if (!dryRun) {
            updateRackModelImage(db, {
              slug,
              imageSha256: null,
              imagePublicPath: null,
              imageAlt: null,
            });
          }
          delete submissionModel.image_sha256;
          delete submissionModel.image_public_path;
          delete submissionModel.image_alt;
        }
      }

      // 3. Attachment images
      let attachmentsMatched = 0;
      const attachmentEntries = Array.isArray(manifest.attachments) ? manifest.attachments : [];
      const matchedAttachmentSlugs = new Set();
      for (const entry of attachmentEntries) {
        if (!entry || typeof entry.slug !== "string" || typeof entry.localPath !== "string") {
          continue;
        }
        const imgFile = resolve(brandDir, entry.localPath);
        if (!existsSync(imgFile)) {
          warnings.push(`[${brandSlug}] Missing attachment image file for "${entry.slug}": ${imgFile}`);
          continue;
        }
        try {
          const bytes = readFileSync(imgFile);
          const inspected = await inspectImageBuffer(bytes);
          const sourceUrl = normalizeHttpsUrl(entry.imageSourceUrl);
          const publicPath = `/catalog-images/${inspected.sha256}.webp`;
          const alt =
            typeof entry.alt === "string" && entry.alt.trim().length > 0
              ? entry.alt.trim()
              : (attachmentBySlug.get(entry.slug)?.name ?? entry.slug);

          if (!dryRun) {
            upsertImage(db, {
              ...inspected,
              sourceUrl,
            });
            const updated = updateAttachmentImage(db, {
              slug: entry.slug,
              imageSha256: inspected.sha256,
              imagePublicPath: publicPath,
              imageAlt: alt,
            });
            if (!updated) {
              warnings.push(`[${brandSlug}] Attachment slug "${entry.slug}" not found in SQLite attachments`);
            }
          }

          const submissionAtt = attachmentBySlug.get(entry.slug);
          if (submissionAtt) {
            submissionAtt.image_sha256 = inspected.sha256;
            submissionAtt.image_public_path = publicPath;
            submissionAtt.image_alt = alt;
          }

          matchedAttachmentSlugs.add(entry.slug);
          attachmentsMatched += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`[${brandSlug}] Failed attachment image "${entry.slug}" (${entry.localPath}): ${msg}`);
        }
      }

      // Clear stale image links for attachments removed from manifest
      for (const [slug, submissionAtt] of attachmentBySlug.entries()) {
        if (!matchedAttachmentSlugs.has(slug)) {
          if (!dryRun) {
            updateAttachmentImage(db, {
              slug,
              imageSha256: null,
              imagePublicPath: null,
              imageAlt: null,
            });
          }
          delete submissionAtt.image_sha256;
          delete submissionAtt.image_public_path;
          delete submissionAtt.image_alt;
        }
      }

      // 4. Persist updated submission.json so future `pnpm wiki ingest` preserves image metadata
      if (hasSubmission && submission && !dryRun) {
        writeFileSync(submissionPath, `${JSON.stringify(submission, null, 2)}\n`, "utf8");
      }

      const racksTotal = rackBySlug.size > 0 ? rackBySlug.size : rackEntries.length;
      const attachmentsTotal = attachmentBySlug.size > 0 ? attachmentBySlug.size : attachmentEntries.length;

      grandRacksMatched += racksMatched;
      grandRacksTotal += racksTotal;
      grandAttachmentsMatched += attachmentsMatched;
      grandAttachmentsTotal += attachmentsTotal;

      summaryRows.push({
        brand: brandSlug,
        racks: formatPct(racksMatched, racksTotal),
        attachments: formatPct(attachmentsMatched, attachmentsTotal),
        logo: logoStatus,
        icon: iconStatus,
      });
    }

    // Print per-brand summary table
    const header = { brand: "Brand", racks: "Racks", attachments: "Attachments", logo: "Logo", icon: "Icon" };
    const totalRow = {
      brand: "TOTAL",
      racks: formatPct(grandRacksMatched, grandRacksTotal),
      attachments: formatPct(grandAttachmentsMatched, grandAttachmentsTotal),
      logo: `${String(grandLogos)}/${String(summaryRows.length)}`,
      icon: `${String(grandIcons)}/${String(summaryRows.length)}`,
    };
    const allRows = [header, ...summaryRows, totalRow];
    const colW = {
      brand: Math.max(...allRows.map((r) => r.brand.length)),
      racks: Math.max(...allRows.map((r) => r.racks.length)),
      attachments: Math.max(...allRows.map((r) => r.attachments.length)),
      logo: Math.max(...allRows.map((r) => r.logo.length)),
      icon: Math.max(...allRows.map((r) => r.icon.length)),
    };

    const formatLine = (r) =>
      `${r.brand.padEnd(colW.brand)} | ${r.racks.padEnd(colW.racks)} | ${r.attachments.padEnd(colW.attachments)} | ${r.logo.padEnd(colW.logo)} | ${r.icon.padEnd(colW.icon)}`;
    const divider = `${"-".repeat(colW.brand)}-+-${"-".repeat(colW.racks)}-+-${"-".repeat(colW.attachments)}-+-${"-".repeat(colW.logo)}-+-${"-".repeat(colW.icon)}`;

    console.log(dryRun ? "[ingest-media] DRY-RUN summary:" : `[ingest-media] Ingested into ${dbPath}:`);
    console.log(formatLine(header));
    console.log(divider);
    for (const row of summaryRows) {
      console.log(formatLine(row));
    }
    console.log(divider);
    console.log(formatLine(totalRow));

    if (warnings.length > 0) {
      console.error(`\n[ingest-media] Warnings (${String(warnings.length)}):`);
      for (const w of warnings) {
        console.error(`  - ${w}`);
      }
    }
  } finally {
    if (db) {
      db.close();
    }
    unregister();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
