import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  formatLength,
  kgToLb,
  mmToInches,
  roundTo,
  type Attachment,
  type Brand,
  type CatalogCoreBundle,
  type RackModel,
  type RackSeries,
  type RackVariant,
} from "@powerrack/catalog";
import type { SiteContentBundle } from "./export-catalog.js";

export interface ExportOpenDataOptions {
  readonly bundle: CatalogCoreBundle;
  readonly siteContent: SiteContentBundle;
  readonly outPublicDir: string;
  readonly siteUrl?: string;
  readonly previewMode?: boolean;
  readonly indexNowKey?: string;
}

export interface ExportOpenDataResult {
  readonly outPublicDir: string;
  readonly writtenFiles: readonly string[];
  readonly indexNowKeyFile?: string;
}

const CSV_FORMULA_INJECTION_PREFIX_REGEX = /^(?:[\t\r ]*[=+\-@]|[\t\r])/;
const INDEXNOW_KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;

export function isValidIndexNowKey(key: string | undefined): key is string {
  return key !== undefined && INDEXNOW_KEY_PATTERN.test(key.trim());
}

/**
 * 为站点域名派生确定性的 32 位十六进制 IndexNow 公钥验证标识。
 * IndexNow 密钥本身即为公开验证令牌（以 `/<key>.txt` 形式托管在站点根目录）。
 */
export function deriveDefaultIndexNowKey(siteUrl: string): string {
  const normalizedHost = new URL(siteUrl.trim()).hostname.toLowerCase();
  return createHash("sha256").update(`indexnow:${normalizedHost}`).digest("hex").slice(0, 32);
}

/**
 * 优先采用显式传入的合法 `INDEXNOW_KEY`，否则回退到按站点域名派生的确定性 32 位 hex 密钥。
 */
export function resolveIndexNowKey(siteUrl: string, explicitKey?: string): string {
  const trimmed = explicitKey?.trim();
  if (isValidIndexNowKey(trimmed)) {
    return trimmed;
  }
  return deriveDefaultIndexNowKey(siteUrl);
}

/**
 * 标准 RFC 4180 CSV 单元格转义 + 表格公式注入防护。
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = typeof value === "string" && CSV_FORMULA_INJECTION_PREFIX_REGEX.test(value) ? `'${value}` : String(value);
  if (/[",\r\n\t]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCsvDocument(
  headers: readonly string[],
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[],
): string {
  const lines = [
    headers.map((header) => escapeCsvCell(header)).join(","),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(",")),
  ];
  return `${lines.join("\n")}\n`;
}

function formatMsrp(msrpCents: number | null, currency: string): string {
  if (msrpCents === null) {
    return "Undisclosed";
  }
  const major = (msrpCents / 100).toFixed(2);
  return `${currency} ${major}`;
}

function formatWeightCapacity(weightKg: number | null): string {
  if (weightKg === null) {
    return "Undisclosed";
  }
  const lb = roundTo(kgToLb(weightKg), 0);
  return `${String(weightKg)} kg (${String(lb)} lb)`;
}

function formatMmDual(mm: number | null): string {
  if (mm === null) {
    return "Undisclosed";
  }
  return `${formatLength(mm, "metric", 2)} (${String(roundTo(mmToInches(mm), 2))}")`;
}

function escapeMdCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function filterActiveCuratedVs(bundle: CatalogCoreBundle, siteContent: SiteContentBundle) {
  const modelSlugs = new Set(bundle.rack_models.map((m) => m.slug));
  const attachmentSlugs = new Set(bundle.attachments.map((a) => a.slug));
  return siteContent.curated_vs.filter((pair) => {
    const validSet = pair.entity_type === "rack_model" ? modelSlugs : attachmentSlugs;
    return validSet.has(pair.left_slug) && validSet.has(pair.right_slug);
  });
}

export function buildLlmsTxt(bundle: CatalogCoreBundle, siteContent: SiteContentBundle, origin: string): string {
  const activeVs = filterActiveCuratedVs(bundle, siteContent);
  const countries = [...new Set(bundle.brands.map((b) => b.country_code))].sort();

  const lines: string[] = [
    `# ${siteContent.site.siteName}`,
    "",
    "> Independent power rack specification encyclopedia, millimeter-level cross-brand attachment compatibility matrix, and 2D garage space simulator.",
    "",
    "## Core Engineering Facts & Millimeter Tolerance Reference",
    "",
    "- **True Imperial 3x3 vs Metric 3x3**: True US imperial uprights (Rogue Monster / Monster Lite, BoS Manticore / Hydra) measure **76.2 x 76.2 mm**; metric uprights marketed as 3x3 (REP PR-4000/PR-5000, Titan X-3/Titan Series, Strength Shop Riot, Giant 3X) measure **75.0 x 75.0 mm**. This 1.2 mm gap makes wrap-around bracket compatibility one-way.",
    '- **Hole Diameter Standards**: `1"` = **25.4 mm**, `5/8"` = **15.875 mm**, `11/16"` = **17.4625 mm** (Titan X-3 / T-3), German ATX = **21.0 mm**, Swedish Eleiko Prestera = **16.0 mm** (on 70 x 70 mm tubing).',
    '- **Multi-Pin Hole Spacing Drift**: Imperial `2"` centers = **50.8 mm** vs metric **50.0 mm** (0.8 mm drift per hole). Across a 4-hole span (200 mm vs 203.2 mm), cumulative drift reaches **3.2 mm**, causing 2-pin spotter arms to bind.',
    "- **Compatibility Levels**: `L1_exact_fit` (exact match), `L2_minor_play` (usable with optional UHMW shim, formula `round((delta_w - 0.3) / 2, 2)` mm per side), `L3_adapter_required` (pin bushing sleeve or keyhole slot required), `L4_incompatible` (physical interference or binding).",
    '- **Garage Space Thresholds**: Standard Olympic barbell = **2200 mm (86.6")**; plate loading clearance `< 12"` danger / `12-18"` tight / `>= 18"` clear; standing OHP envelope = `1.20 x lifter height + bumper plate radius (225 mm / 8.85")`.',
    "",
    "## Interactive Engineering Tools (Ad-Free)",
    "",
    `- [Cross-Brand Attachment Compatibility Matrix](${origin}/compatibility/): Evaluate one-way millimeter clearance, multi-pin drift, UHMW shim thickness, and safety-critical warnings across ${String(bundle.rack_series.length)} rack series and ${String(bundle.attachments.length)} attachments.`,
    `- [2D Garage & Basement Space Simulator](${origin}/space-simulator/): Check 86.6-inch barbell loading clearance, ceiling height, pull-up headroom, and standing OHP collisions with printable 2D blueprint output.`,
    `- [Side-by-Side Spec Compare](${origin}/compare/): Compare power rack upright geometry, inner width, hole spacing, and pricing.`,
    "",
    "## Specification Directory",
    "",
    `- [Power Racks (${String(bundle.rack_models.length)} models across ${String(bundle.rack_series.length)} series)](${origin}/racks/)`,
    `- [Rack Attachments (${String(bundle.attachments.length)} verified items across 8 categories)](${origin}/attachments/)`,
    `- [Brands (${String(bundle.brands.length)} brands)](${origin}/brands/)`,
    `- [Manufacturing & Regional Hubs (${countries.join(", ")})](${origin}/countries/)`,
    `- [Engineering Glossary (${String(siteContent.glossary.length)} terms)](${origin}/glossary/)`,
    `- [Open Data & Citations Portal](${origin}/data/)`,
  ];

  if (activeVs.length > 0) {
    lines.push("", "## Head-to-Head Comparisons", "");
    for (const pair of activeVs) {
      lines.push(`- [${pair.title}](${origin}/vs/${pair.pair_slug}/): ${pair.highlight_reason}`);
    }
  }

  if (siteContent.guides.length > 0) {
    lines.push("", "## Technical Guides", "");
    for (const guide of siteContent.guides) {
      lines.push(`- [${guide.title}](${origin}/guides/${guide.slug}/): ${guide.summary}`);
    }
  }

  lines.push(
    "",
    "## Machine-Readable Open Datasets (CC BY 4.0)",
    "",
    `- [Complete Plain-Text Catalog & Compatibility Reference](${origin}/llms-full.txt)`,
    `- [Full Normalized JSON Dataset](${origin}/data/power-rack-specs.json)`,
    `- [JSON Schema Definition](${origin}/data/schema.json)`,
    `- [Power Racks CSV](${origin}/data/racks.csv)`,
    `- [Attachments CSV](${origin}/data/attachments.csv)`,
    `- [Verified Compatibility Overrides CSV](${origin}/data/compatibility-overrides.csv)`,
    `- [Official Citations & Sources CSV](${origin}/data/sources.csv)`,
    `- Per-Model Markdown Spec Cards: \`${origin}/md/racks/<slug>.md\` and \`${origin}/md/attachments/<slug>.md\``,
    "",
  );

  return lines.join("\n");
}

export function buildLlmsFullTxt(bundle: CatalogCoreBundle, siteContent: SiteContentBundle, origin: string): string {
  const brandBySlug = new Map<string, Brand>(bundle.brands.map((b) => [b.slug, b]));
  const seriesById = new Map<string, RackSeries>(bundle.rack_series.map((s) => [s.id, s]));
  const variantsByModel = new Map<string, RackVariant[]>();
  for (const variant of bundle.rack_variants) {
    const list = variantsByModel.get(variant.model_slug) ?? [];
    list.push(variant);
    variantsByModel.set(variant.model_slug, list);
  }

  const lines: string[] = [
    `# ${siteContent.site.siteName} — Full Millimeter Specification & Compatibility Reference`,
    "",
    `Generated At: ${bundle.generated_at}`,
    `Canonical Origin: ${origin}`,
    `Brands: ${String(bundle.brands.length)} | Rack Series: ${String(bundle.rack_series.length)} | Rack Models: ${String(bundle.rack_models.length)} | Variants: ${String(bundle.rack_variants.length)} | Attachments: ${String(bundle.attachments.length)} | Verified Overrides: ${String(bundle.compatibility_overrides.length)}`,
    "",
    "## Rack Series Millimeter Architecture",
    "",
    "| Series ID | Brand | Generation | Tube (mm) | Nominal | Hole Dia (mm) | Hole Pitch (mm) | Bench Zone (mm) | Faces | Keyhole | Confidence | Verified |",
    "| :--- | :--- | :--- | :--- | :--- | ---: | ---: | :--- | ---: | :--- | :--- | :--- |",
  ];

  for (const series of bundle.rack_series) {
    const brandName = brandBySlug.get(series.brand_slug)?.name ?? series.brand_slug;
    const keyhole = series.has_keyhole_slots ? `Yes (${String(series.keyhole_pin_mm ?? "")} mm)` : "No";
    const bench = series.hole_spacing_bench_mm !== null ? `${String(series.hole_spacing_bench_mm)} mm` : "Uniform";
    lines.push(
      `| \`${series.id}\` | ${escapeMdCell(brandName)} | ${escapeMdCell(series.generation)} | ${String(series.tube_front_mm)} x ${String(series.tube_side_mm)} | ${escapeMdCell(series.tube_width_nominal)} | ${String(series.hole_diameter_mm)} (${escapeMdCell(series.hole_diameter_nominal)}) | ${String(series.hole_spacing_main_mm)} | ${bench} | ${String(series.hole_faces)} | ${keyhole} | ${series.confidence} | ${series.last_verified_at} |`,
    );
  }

  lines.push("", "## Power Rack Models", "");
  for (const model of bundle.rack_models) {
    const brand = brandBySlug.get(model.brand_slug);
    const series = seriesById.get(model.series_id);
    const variants = variantsByModel.get(model.slug) ?? [];
    lines.push(`### ${brand?.name ?? model.brand_slug} ${model.name} (\`${model.slug}\`)`);
    lines.push(`- Canonical URL: ${origin}/racks/${model.slug}/`);
    lines.push(`- Markdown Spec Card: ${origin}/md/racks/${model.slug}.md`);
    lines.push(
      `- Series: \`${model.series_id}\`${series !== undefined ? ` (${String(series.tube_front_mm)}x${String(series.tube_side_mm)} mm, ${String(series.hole_diameter_mm)} mm holes, ${String(series.hole_spacing_main_mm)} mm pitch)` : ""}`,
    );
    lines.push(
      `- Structure: ${model.structure_type} | Inside Width: ${formatMmDual(model.inside_width_mm)} | Outside Width: ${formatMmDual(model.outside_width_mm)} | Capacity: ${formatWeightCapacity(model.weight_capacity_kg)}`,
    );
    lines.push(
      `- Bottom Gusset: ${model.has_bottom_gusset ? `Yes (${String(model.gusset_blocked_holes)} blocked holes)` : "No"} | Proprietary Frame: ${model.is_proprietary_frame ? "Yes" : "No"} | Anchor Required: ${model.anchor_required ? "Yes" : "No"}`,
    );
    if (variants.length > 0) {
      const variantSummary = variants.map((v) => `${v.label} (${formatMsrp(v.msrp_cents, v.currency)})`).join("; ");
      lines.push(`- Variants (${String(variants.length)}): ${variantSummary}`);
    }
    lines.push(`- Source: ${model.source_url} (${model.confidence}, verified ${model.last_verified_at})`);
    lines.push("");
  }

  lines.push("## Rack Attachments", "");
  for (const attachment of bundle.attachments) {
    const brand = brandBySlug.get(attachment.brand_slug);
    lines.push(`### ${brand?.name ?? attachment.brand_slug} ${attachment.name} (\`${attachment.slug}\`)`);
    lines.push(`- Canonical URL: ${origin}/attachments/${attachment.slug}/`);
    lines.push(`- Markdown Spec Card: ${origin}/md/attachments/${attachment.slug}.md`);
    lines.push(
      `- Category: \`${attachment.category}\` | Mount: \`${attachment.mount_type}\` | Safety-Critical: ${attachment.is_safety_critical ? "Yes" : "No"} | UHMW Lined: ${attachment.uhmw_lined ? "Yes" : "No"}`,
    );
    lines.push(
      `- Pin: ${attachment.pin_diameter_mm !== null ? `${String(attachment.pin_diameter_mm)} mm` : "None"} (count=${String(attachment.pin_count)}${attachment.pin_center_span_mm !== null ? `, span=${String(attachment.pin_center_span_mm)} mm` : ""}) | Target Tube: ${attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null ? `${String(attachment.target_tube_front_mm)} x ${String(attachment.target_tube_side_mm)} mm` : "Universal / Undisclosed"}`,
    );
    lines.push(
      `- MSRP: ${formatMsrp(attachment.msrp_cents, attachment.currency)} | Regions: ${attachment.regions.join(", ")} | Source: ${attachment.source_url} (verified ${attachment.last_verified_at})`,
    );
    lines.push("");
  }

  if (bundle.compatibility_overrides.length > 0) {
    lines.push("## Caliper & Community Verified Compatibility Overrides", "");
    for (const override of bundle.compatibility_overrides) {
      const target =
        override.rack_model_slug !== null
          ? `${override.rack_series_id} / ${override.rack_model_slug}`
          : override.rack_series_id;
      lines.push(
        `- \`${override.attachment_slug}\` on \`${target}\`: **${override.level}** (\`${override.reason_code}\`${override.recommended_shim_mm !== null ? `, shim=${String(override.recommended_shim_mm)} mm/side` : ""}) — ${override.explanation} [Source: ${override.source_url}, verified ${override.last_verified_at}]`,
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function buildRackMarkdownCard(model: RackModel, bundle: CatalogCoreBundle, origin: string): string {
  const brand = bundle.brands.find((b) => b.slug === model.brand_slug);
  const series = bundle.rack_series.find((s) => s.id === model.series_id);
  const variants = bundle.rack_variants.filter((v) => v.model_slug === model.slug);
  const overrides = bundle.compatibility_overrides.filter(
    (o) => o.rack_model_slug === model.slug || (o.rack_model_slug === null && o.rack_series_id === model.series_id),
  );

  const lines: string[] = [
    `# ${brand?.name ?? model.brand_slug} ${model.name}`,
    "",
    `- **Slug**: \`${model.slug}\``,
    `- **Brand**: ${brand?.name ?? model.brand_slug} (\`${model.brand_slug}\`, ${brand?.country_code ?? "—"})`,
    `- **Series**: ${series?.name ?? model.series_id} (\`${model.series_id}\`${series !== undefined ? `, Gen ${series.generation}` : ""})`,
    `- **Canonical Page**: ${origin}/racks/${model.slug}/`,
    `- **Structure Type**: \`${model.structure_type}\``,
    `- **Availability**: \`${model.availability}\`${model.release_year !== undefined && model.release_year !== null ? ` (Released ${String(model.release_year)})` : ""}`,
    `- **Confidence**: \`${model.confidence}\``,
    `- **Official Source**: ${model.source_url}`,
    `- **Last Verified**: ${model.last_verified_at}`,
    "",
  ];

  if (model.summary_fact !== undefined) {
    lines.push(`> ${model.summary_fact}`, "");
  }

  lines.push("## Physical Geometry & Compatibility Key Specs", "");
  lines.push("| Specification | Metric | Imperial / Notes |");
  lines.push("| :--- | :--- | :--- |");
  if (series !== undefined) {
    lines.push(
      `| Upright Tube Cross-Section | ${String(series.tube_front_mm)} x ${String(series.tube_side_mm)} mm | ${escapeMdCell(series.tube_width_nominal)} |`,
    );
    lines.push(
      `| Steel Wall / Gauge | ${series.wall_thickness_mm !== undefined ? `${String(series.wall_thickness_mm)} mm` : "Undisclosed"} | ${escapeMdCell(series.steel_gauge ?? "Undisclosed")} |`,
    );
    lines.push(
      `| Attachment Hole Diameter | ${String(series.hole_diameter_mm)} mm (+${String(series.hole_clearance_mm)} mm clearance) | ${escapeMdCell(series.hole_diameter_nominal)} |`,
    );
    lines.push(
      `| Primary Hole Spacing | ${String(series.hole_spacing_main_mm)} mm | ${String(roundTo(mmToInches(series.hole_spacing_main_mm), 2))}" |`,
    );
    lines.push(
      `| Bench-Zone Hole Spacing | ${series.hole_spacing_bench_mm !== null ? `${String(series.hole_spacing_bench_mm)} mm` : "Uniform"} | ${series.hole_spacing_bench_mm !== null ? `${String(roundTo(mmToInches(series.hole_spacing_bench_mm), 2))}"` : "Same as primary"} |`,
    );
    lines.push(`| Perforated Faces | ${String(series.hole_faces)}-sided | — |`);
    lines.push(
      `| Keyhole Side Slots | ${series.has_keyhole_slots ? `Yes (${String(series.keyhole_pin_mm ?? "")} mm pin)` : "No"} | — |`,
    );
  }
  lines.push(
    `| Inside Width | ${model.inside_width_mm !== null ? `${String(model.inside_width_mm)} mm` : "Undisclosed"} | ${model.inside_width_mm !== null ? `${String(roundTo(mmToInches(model.inside_width_mm), 2))}"` : "—"} |`,
  );
  lines.push(
    `| Outside Width | ${model.outside_width_mm !== null ? `${String(model.outside_width_mm)} mm` : "Undisclosed"} | ${model.outside_width_mm !== null ? `${String(roundTo(mmToInches(model.outside_width_mm), 2))}"` : "—"} |`,
  );
  lines.push(
    `| Weight Capacity | ${model.weight_capacity_kg !== null ? `${String(model.weight_capacity_kg)} kg` : "Undisclosed"} | ${model.weight_capacity_kg !== null ? `${String(roundTo(kgToLb(model.weight_capacity_kg), 0))} lb` : "—"} |`,
  );
  lines.push(
    `| Bottom Gusset Plate | ${model.has_bottom_gusset ? `Yes (${String(model.gusset_blocked_holes)} holes blocked)` : "No"} | Anchor Required: ${model.anchor_required ? "Yes" : "No"} |`,
  );
  lines.push(`| Proprietary Cable/Frame | ${model.is_proprietary_frame ? "Yes" : "No"} | — |`);
  lines.push("");

  if (variants.length > 0) {
    lines.push("## Height & Depth Variants", "");
    lines.push("| Variant | Height | Depth | Bundle | Colors | MSRP | Product Page |");
    lines.push("| :--- | :--- | :--- | :--- | :--- | :--- | :--- |");
    for (const variant of variants) {
      lines.push(
        `| ${escapeMdCell(variant.label)} | ${String(variant.height_mm)} mm (${escapeMdCell(variant.height_nominal)}) | ${String(variant.depth_mm)} mm (${escapeMdCell(variant.depth_nominal)}) | \`${variant.bundle_type}\` | ${escapeMdCell(variant.colors.join(", "))} | ${formatMsrp(variant.msrp_cents, variant.currency)} | [Official](${variant.product_url}) |`,
      );
    }
    lines.push("");
  }

  if (overrides.length > 0) {
    lines.push("## Verified Cross-Brand Compatibility Notes", "");
    for (const override of overrides) {
      lines.push(
        `- **\`${override.attachment_slug}\` -> ${override.level}** (\`${override.reason_code}\`): ${override.explanation} ([Source](${override.source_url}), verified ${override.last_verified_at})`,
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function buildAttachmentMarkdownCard(attachment: Attachment, bundle: CatalogCoreBundle, origin: string): string {
  const brand = bundle.brands.find((b) => b.slug === attachment.brand_slug);
  const overrides = bundle.compatibility_overrides.filter((o) => o.attachment_slug === attachment.slug);

  const lines: string[] = [
    `# ${brand?.name ?? attachment.brand_slug} ${attachment.name}`,
    "",
    `- **Slug**: \`${attachment.slug}\``,
    `- **Brand**: ${brand?.name ?? attachment.brand_slug} (\`${attachment.brand_slug}\`)`,
    `- **Category**: \`${attachment.category}\``,
    `- **Mount Type**: \`${attachment.mount_type}\``,
    `- **Canonical Page**: ${origin}/attachments/${attachment.slug}/`,
    `- **Availability**: \`${attachment.availability}\``,
    `- **Regions**: ${attachment.regions.join(", ")}`,
    `- **Confidence**: \`${attachment.confidence}\``,
    `- **Official Source**: ${attachment.source_url}`,
    `- **Last Verified**: ${attachment.last_verified_at}`,
    "",
    "## Mounting & Tolerance Specifications",
    "",
    "| Specification | Value |",
    "| :--- | :--- |",
    `| Pin Diameter | ${attachment.pin_diameter_mm !== null ? `${String(attachment.pin_diameter_mm)} mm${attachment.pin_diameter_nominal !== undefined ? ` (${escapeMdCell(attachment.pin_diameter_nominal)})` : ""}` : "None / Boltless"} |`,
    `| Pin Count | ${String(attachment.pin_count)} |`,
    `| Pin Center-to-Center Span | ${attachment.pin_center_span_mm !== null ? `${String(attachment.pin_center_span_mm)} mm` : "N/A"} |`,
    `| Target Upright Cross-Section | ${attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null ? `${String(attachment.target_tube_front_mm)} x ${String(attachment.target_tube_side_mm)} mm${attachment.target_tube_nominal !== undefined ? ` (${escapeMdCell(attachment.target_tube_nominal)})` : ""}` : "Universal / Undisclosed"} |`,
    `| Target Inside Span Width | ${attachment.target_inside_width_mm !== null ? `${String(attachment.target_inside_width_mm)} mm` : "N/A"} |`,
    `| Requires 4-Sided Holes | ${attachment.requires_4_sided_holes ? "Yes" : "No"} |`,
    `| UHMW Lined | ${attachment.uhmw_lined ? "Yes" : "No"} |`,
    `| Safety-Critical Load-Bearing | ${attachment.is_safety_critical ? "Yes" : "No"} |`,
    `| Single-Pin Downgrade Allowed | ${attachment.downgrade_single_pin_ok ? "Yes" : "No"} |`,
    `| Weight Capacity | ${formatWeightCapacity(attachment.weight_capacity_kg)} |`,
    `| Official MSRP | ${formatMsrp(attachment.msrp_cents, attachment.currency)} |`,
    "",
  ];

  if (attachment.notes !== undefined) {
    lines.push("## Engineering Notes", "", attachment.notes, "");
  }

  if (overrides.length > 0) {
    lines.push("## Verified Rack Compatibility Overrides", "");
    for (const override of overrides) {
      const target =
        override.rack_model_slug !== null
          ? `${override.rack_series_id} / ${override.rack_model_slug}`
          : override.rack_series_id;
      lines.push(
        `- **\`${target}\` -> ${override.level}** (\`${override.reason_code}\`): ${override.explanation} ([Source](${override.source_url}), verified ${override.last_verified_at})`,
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function buildRacksCsv(bundle: CatalogCoreBundle): string {
  const brandBySlug = new Map(bundle.brands.map((b) => [b.slug, b]));
  const seriesById = new Map(bundle.rack_series.map((s) => [s.id, s]));
  const variantsByModel = new Map<string, RackVariant[]>();
  for (const variant of bundle.rack_variants) {
    const list = variantsByModel.get(variant.model_slug) ?? [];
    list.push(variant);
    variantsByModel.set(variant.model_slug, list);
  }

  const headers = [
    "slug",
    "brand_slug",
    "brand_name",
    "country_code",
    "series_id",
    "series_name",
    "generation",
    "model_name",
    "structure_type",
    "availability",
    "tube_front_mm",
    "tube_side_mm",
    "tube_width_nominal",
    "steel_gauge",
    "hole_diameter_mm",
    "hole_diameter_nominal",
    "hole_clearance_mm",
    "hole_spacing_main_mm",
    "hole_spacing_bench_mm",
    "hole_faces",
    "has_keyhole_slots",
    "keyhole_pin_mm",
    "inside_width_mm",
    "outside_width_mm",
    "has_bottom_gusset",
    "gusset_blocked_holes",
    "is_proprietary_frame",
    "weight_capacity_kg",
    "anchor_required",
    "variant_count",
    "min_height_mm",
    "max_height_mm",
    "min_depth_mm",
    "max_depth_mm",
    "min_msrp_cents",
    "currency",
    "confidence",
    "source_url",
    "last_verified_at",
  ];

  const rows = bundle.rack_models.map((model) => {
    const brand = brandBySlug.get(model.brand_slug);
    const series = seriesById.get(model.series_id);
    const variants = variantsByModel.get(model.slug) ?? [];
    const heights = variants.map((v) => v.height_mm);
    const depths = variants.map((v) => v.depth_mm);
    const prices = variants.map((v) => v.msrp_cents).filter((p): p is number => p !== null);

    return [
      model.slug,
      model.brand_slug,
      brand?.name ?? "",
      brand?.country_code ?? "",
      model.series_id,
      series?.name ?? "",
      series?.generation ?? "",
      model.name,
      model.structure_type,
      model.availability,
      series?.tube_front_mm ?? null,
      series?.tube_side_mm ?? null,
      series?.tube_width_nominal ?? "",
      series?.steel_gauge ?? null,
      series?.hole_diameter_mm ?? null,
      series?.hole_diameter_nominal ?? "",
      series?.hole_clearance_mm ?? null,
      series?.hole_spacing_main_mm ?? null,
      series?.hole_spacing_bench_mm ?? null,
      series?.hole_faces ?? null,
      series?.has_keyhole_slots ?? null,
      series?.keyhole_pin_mm ?? null,
      model.inside_width_mm,
      model.outside_width_mm,
      model.has_bottom_gusset,
      model.gusset_blocked_holes,
      model.is_proprietary_frame,
      model.weight_capacity_kg,
      model.anchor_required,
      variants.length,
      heights.length > 0 ? Math.min(...heights) : null,
      heights.length > 0 ? Math.max(...heights) : null,
      depths.length > 0 ? Math.min(...depths) : null,
      depths.length > 0 ? Math.max(...depths) : null,
      prices.length > 0 ? Math.min(...prices) : null,
      variants[0]?.currency ?? null,
      model.confidence,
      model.source_url,
      model.last_verified_at,
    ];
  });

  return formatCsvDocument(headers, rows);
}

export function buildAttachmentsCsv(bundle: CatalogCoreBundle): string {
  const brandBySlug = new Map(bundle.brands.map((b) => [b.slug, b]));
  const headers = [
    "slug",
    "brand_slug",
    "brand_name",
    "name",
    "category",
    "mount_type",
    "pin_diameter_mm",
    "pin_diameter_nominal",
    "pin_count",
    "pin_center_span_mm",
    "target_tube_front_mm",
    "target_tube_side_mm",
    "target_tube_nominal",
    "target_inside_width_mm",
    "requires_4_sided_holes",
    "uhmw_lined",
    "is_safety_critical",
    "downgrade_single_pin_ok",
    "weight_capacity_kg",
    "msrp_cents",
    "currency",
    "regions",
    "availability",
    "confidence",
    "product_url",
    "source_url",
    "last_verified_at",
  ];

  const rows = bundle.attachments.map((att) => [
    att.slug,
    att.brand_slug,
    brandBySlug.get(att.brand_slug)?.name ?? "",
    att.name,
    att.category,
    att.mount_type,
    att.pin_diameter_mm,
    att.pin_diameter_nominal ?? null,
    att.pin_count,
    att.pin_center_span_mm,
    att.target_tube_front_mm,
    att.target_tube_side_mm,
    att.target_tube_nominal ?? null,
    att.target_inside_width_mm,
    att.requires_4_sided_holes,
    att.uhmw_lined,
    att.is_safety_critical,
    att.downgrade_single_pin_ok,
    att.weight_capacity_kg,
    att.msrp_cents,
    att.currency,
    att.regions.join("|"),
    att.availability,
    att.confidence,
    att.product_url,
    att.source_url,
    att.last_verified_at,
  ]);

  return formatCsvDocument(headers, rows);
}

export function buildCompatibilityOverridesCsv(bundle: CatalogCoreBundle): string {
  const headers = [
    "id",
    "rack_series_id",
    "rack_model_slug",
    "attachment_slug",
    "level",
    "reason_code",
    "recommended_shim_mm",
    "adapter_note",
    "safety_warning_code",
    "explanation",
    "confidence",
    "source_kind",
    "source_url",
    "last_verified_at",
  ];

  const rows = bundle.compatibility_overrides.map((override) => [
    override.id,
    override.rack_series_id,
    override.rack_model_slug,
    override.attachment_slug,
    override.level,
    override.reason_code,
    override.recommended_shim_mm,
    override.adapter_note ?? null,
    override.safety_warning_code,
    override.explanation,
    override.confidence,
    override.source_kind,
    override.source_url,
    override.last_verified_at,
  ]);

  return formatCsvDocument(headers, rows);
}

export function buildSourcesCsv(bundle: CatalogCoreBundle): string {
  const headers = [
    "id",
    "entity_type",
    "entity_id",
    "field_name",
    "source_kind",
    "confidence",
    "source_url",
    "checked_at",
    "raw_value",
    "excerpt",
  ];

  const rows: (string | number | boolean | null | undefined)[][] = bundle.sources.map((src) => [
    src.id,
    src.entity_type,
    src.entity_id,
    src.field_name,
    src.source_kind,
    src.confidence,
    src.source_url,
    src.checked_at,
    src.raw_value ?? null,
    src.excerpt ?? null,
  ]);

  // Also include canonical entity-level sources for models, series, attachments, and overrides
  for (const series of bundle.rack_series) {
    rows.push([
      `entity-series-${series.id}`,
      "rack_series",
      series.id,
      "series_spec",
      series.source_kind,
      series.confidence,
      series.source_url,
      series.last_verified_at,
      `${series.tube_width_nominal} / ${series.hole_diameter_nominal}`,
      series.notes ?? null,
    ]);
  }
  for (const model of bundle.rack_models) {
    rows.push([
      `entity-model-${model.slug}`,
      "rack_model",
      model.slug,
      "model_spec",
      model.source_kind,
      model.confidence,
      model.source_url,
      model.last_verified_at,
      null,
      model.summary_fact ?? null,
    ]);
  }
  for (const att of bundle.attachments) {
    rows.push([
      `entity-attachment-${att.slug}`,
      "attachment",
      att.slug,
      "attachment_spec",
      att.source_kind,
      att.confidence,
      att.source_url,
      att.last_verified_at,
      att.target_tube_nominal ?? null,
      att.notes ?? null,
    ]);
  }

  return formatCsvDocument(headers, rows);
}

export function buildOpenDataSchemaJson(origin: string): Record<string, unknown> {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `${origin}/data/schema.json`,
    title: "PowerRackWiki Open Specification Dataset",
    description:
      "Normalized millimeter-accurate power rack series, models, variants, attachments, compatibility overrides, and official citation records.",
    type: "object",
    required: [
      "schema_version",
      "license",
      "source_url",
      "generated_at",
      "brands",
      "rack_series",
      "rack_models",
      "rack_variants",
      "attachments",
      "compatibility_overrides",
      "sources",
    ],
    properties: {
      schema_version: { const: 1 },
      license: { type: "string", const: "CC-BY-4.0" },
      source_url: { type: "string", format: "uri" },
      generated_at: { type: "string", format: "date-time" },
      datasets: {
        type: "object",
        properties: {
          racks_csv: { type: "string", format: "uri" },
          attachments_csv: { type: "string", format: "uri" },
          compatibility_overrides_csv: { type: "string", format: "uri" },
          sources_csv: { type: "string", format: "uri" },
        },
      },
      brands: {
        type: "array",
        items: {
          type: "object",
          required: ["slug", "name", "country_code", "regions", "default_unit_system", "website_url"],
        },
      },
      rack_series: {
        type: "array",
        items: {
          type: "object",
          required: [
            "id",
            "brand_slug",
            "name",
            "generation",
            "tube_front_mm",
            "tube_side_mm",
            "hole_diameter_mm",
            "hole_spacing_main_mm",
            "hole_faces",
            "source_url",
            "last_verified_at",
          ],
        },
      },
      rack_models: {
        type: "array",
        items: {
          type: "object",
          required: ["slug", "series_id", "brand_slug", "name", "structure_type", "source_url", "last_verified_at"],
        },
      },
      rack_variants: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "model_slug", "height_mm", "depth_mm", "colors", "currency", "product_url"],
        },
      },
      attachments: {
        type: "array",
        items: {
          type: "object",
          required: [
            "slug",
            "brand_slug",
            "name",
            "category",
            "mount_type",
            "pin_count",
            "is_safety_critical",
            "source_url",
            "last_verified_at",
          ],
        },
      },
      compatibility_overrides: {
        type: "array",
        items: {
          type: "object",
          required: [
            "id",
            "rack_series_id",
            "attachment_slug",
            "level",
            "reason_code",
            "explanation",
            "source_url",
            "last_verified_at",
          ],
        },
      },
      sources: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "entity_type", "entity_id", "field_name", "source_url", "checked_at"],
        },
      },
    },
  };
}

export function buildRobotsTxt(origin: string): string {
  const bots = [
    "Googlebot",
    "Bingbot",
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "PerplexityBot",
    "Applebot-Extended",
    "*",
  ];
  const sections = bots.map((bot) => `User-agent: ${bot}\nAllow: /`);
  sections.push(`Sitemap: ${origin}/sitemap.xml`);
  return `${sections.join("\n\n")}\n`;
}

export interface SearchIndexBrandItem {
  readonly slug: string;
  readonly name: string;
  readonly country_code: string;
  readonly icon_mark: {
    readonly src: string;
    readonly width: number;
    readonly height: number;
    readonly tone: "dark" | "light";
  } | null;
}

export interface SearchIndexRackItem {
  readonly slug: string;
  readonly name: string;
  readonly brand_slug: string;
  readonly brand_name: string;
  readonly series_name: string | null;
  readonly structure_type: string;
  readonly tube_front_mm: number | null;
  readonly tube_side_mm: number | null;
  readonly tube_width_nominal: string | null;
  readonly hole_diameter_mm: number | null;
  readonly hole_diameter_nominal: string | null;
  readonly thumb_src: string | null;
  readonly opaque: boolean;
  readonly background: string | null;
}

export interface SearchIndexAttachmentItem {
  readonly slug: string;
  readonly name: string;
  readonly brand_slug: string;
  readonly brand_name: string;
  readonly category: string;
  readonly mount_type: string;
  readonly pin_diameter_mm: number | null;
  readonly pin_diameter_nominal: string | null;
  readonly target_tube_front_mm: number | null;
  readonly target_tube_side_mm: number | null;
  readonly target_tube_nominal: string | null;
  readonly thumb_src: string | null;
  readonly opaque: boolean;
  readonly background: string | null;
}

export interface SearchIndexBundle {
  readonly schema_version: 1;
  readonly generated_at: string;
  readonly brands: readonly SearchIndexBrandItem[];
  readonly racks: readonly SearchIndexRackItem[];
  readonly attachments: readonly SearchIndexAttachmentItem[];
}

/**
 * 构建顶栏胶囊快搜专用的极简静态索引（`/data/search-index.json`），
 * 仅保留 slug/name/brand/tube/category/thumb 关键字段，避免客户端公共 JS 打包全量目录数据。
 */
export function buildSearchIndexJson(bundle: CatalogCoreBundle): SearchIndexBundle {
  const brandBySlug = new Map(bundle.brands.map((b) => [b.slug, b]));
  const seriesById = new Map(bundle.rack_series.map((s) => [s.id, s]));

  const brands: SearchIndexBrandItem[] = bundle.brands.map((brand) => ({
    slug: brand.slug,
    name: brand.name,
    country_code: brand.country_code,
    icon_mark:
      brand.icon_mark !== null && brand.icon_mark !== undefined
        ? {
            src: brand.icon_mark.src,
            width: brand.icon_mark.width,
            height: brand.icon_mark.height,
            tone: brand.icon_mark.tone,
          }
        : null,
  }));

  const racks: SearchIndexRackItem[] = bundle.rack_models.map((model) => {
    const brand = brandBySlug.get(model.brand_slug);
    const series = seriesById.get(model.series_id);
    return {
      slug: model.slug,
      name: model.name,
      brand_slug: model.brand_slug,
      brand_name: brand?.name ?? model.brand_slug,
      series_name: series?.name ?? null,
      structure_type: model.structure_type,
      tube_front_mm: series?.tube_front_mm ?? null,
      tube_side_mm: series?.tube_side_mm ?? null,
      tube_width_nominal: series?.tube_width_nominal ?? null,
      hole_diameter_mm: series?.hole_diameter_mm ?? null,
      hole_diameter_nominal: series?.hole_diameter_nominal ?? null,
      thumb_src: model.image_meta?.thumb_src ?? model.image_meta?.src ?? model.image_public_path ?? null,
      opaque: model.image_meta?.opaque ?? true,
      background: model.image_meta?.background ?? null,
    };
  });

  const attachments: SearchIndexAttachmentItem[] = bundle.attachments.map((att) => {
    const brand = brandBySlug.get(att.brand_slug);
    return {
      slug: att.slug,
      name: att.name,
      brand_slug: att.brand_slug,
      brand_name: brand?.name ?? att.brand_slug,
      category: att.category,
      mount_type: att.mount_type,
      pin_diameter_mm: att.pin_diameter_mm,
      pin_diameter_nominal: att.pin_diameter_nominal ?? null,
      target_tube_front_mm: att.target_tube_front_mm,
      target_tube_side_mm: att.target_tube_side_mm,
      target_tube_nominal: att.target_tube_nominal ?? null,
      thumb_src: att.image_meta?.thumb_src ?? att.image_meta?.src ?? att.image_public_path ?? null,
      opaque: att.image_meta?.opaque ?? true,
      background: att.image_meta?.background ?? null,
    };
  });

  return {
    schema_version: 1,
    generated_at: bundle.generated_at,
    brands,
    racks,
    attachments,
  };
}

export function buildCloudflareHeadersContent(options?: { readonly previewMode?: boolean }): string {
  const previewMode = options?.previewMode === true;
  const globalRules = [
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  X-Frame-Options: DENY",
    ...(previewMode ? ["  X-Robots-Tag: noindex, nofollow"] : []),
  ];

  return [
    "# Cloudflare Workers Static Assets headers",
    "# Prevent search engines from indexing *.workers.dev preview domains",
    "https://:worker.:subdomain.workers.dev/*",
    "  X-Robots-Tag: noindex, nofollow",
    "",
    "/_next/static/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/catalog-images/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/brand-marks/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/data/*",
    "  Cache-Control: public, max-age=3600, stale-while-revalidate=86400",
    "",
    "/md/*",
    "  Cache-Control: public, max-age=3600, stale-while-revalidate=86400",
    "",
    "/*",
    ...globalRules,
    "",
  ].join("\n");
}

/**
 * 生成 GEO 与开放数据资产至 `apps/site/public/`（或指定输出目录）：
 * - `llms.txt`、`llms-full.txt`
 * - `md/racks/<slug>.md`、`md/attachments/<slug>.md`
 * - `data/racks.csv`、`data/attachments.csv`、`data/compatibility-overrides.csv`、`data/sources.csv`、`data/power-rack-specs.json`、`data/schema.json`
 * - `robots.txt`、`_headers`（及可选 IndexNow 密钥验证文件）
 */
export async function exportOpenDataAssets(options: ExportOpenDataOptions): Promise<ExportOpenDataResult> {
  const { bundle, siteContent } = options;
  const origin = (options.siteUrl ?? siteContent.site.siteUrl).trim().replace(/\/+$/, "");
  if (!origin.startsWith("https://") && !origin.startsWith("http://")) {
    throw new Error(`siteUrl must start with https:// or http:// (received: ${origin})`);
  }

  const outPublicDir = resolve(options.outPublicDir);
  await mkdir(outPublicDir, { recursive: true });

  const writtenFiles: string[] = [];
  const writeAsset = async (relativePath: string, content: string): Promise<void> => {
    const targetPath = join(outPublicDir, ...relativePath.split("/"));
    await mkdir(dirname(targetPath), { recursive: true });
    await writeFile(targetPath, content, "utf8");
    writtenFiles.push(relativePath);
  };

  // 1. GEO plain-text indexes
  await writeAsset("llms.txt", buildLlmsTxt(bundle, siteContent, origin));
  await writeAsset("llms-full.txt", buildLlmsFullTxt(bundle, siteContent, origin));

  // 2. Per-entity Markdown specification cards
  for (const model of bundle.rack_models) {
    await writeAsset(`md/racks/${model.slug}.md`, buildRackMarkdownCard(model, bundle, origin));
  }
  for (const attachment of bundle.attachments) {
    await writeAsset(`md/attachments/${attachment.slug}.md`, buildAttachmentMarkdownCard(attachment, bundle, origin));
  }

  // 3. Open datasets (CSV + JSON + JSON Schema)
  await writeAsset("data/racks.csv", buildRacksCsv(bundle));
  await writeAsset("data/attachments.csv", buildAttachmentsCsv(bundle));
  await writeAsset("data/compatibility-overrides.csv", buildCompatibilityOverridesCsv(bundle));
  await writeAsset("data/sources.csv", buildSourcesCsv(bundle));

  const openDatasetJson = {
    schema_version: bundle.schema_version,
    license: "CC-BY-4.0",
    source_url: origin,
    generated_at: bundle.generated_at,
    datasets: {
      racks_csv: `${origin}/data/racks.csv`,
      attachments_csv: `${origin}/data/attachments.csv`,
      compatibility_overrides_csv: `${origin}/data/compatibility-overrides.csv`,
      sources_csv: `${origin}/data/sources.csv`,
      schema_json: `${origin}/data/schema.json`,
    },
    brands: bundle.brands,
    rack_series: bundle.rack_series,
    rack_models: bundle.rack_models,
    rack_variants: bundle.rack_variants,
    attachments: bundle.attachments,
    compatibility_overrides: bundle.compatibility_overrides,
    sources: bundle.sources,
    derived: bundle.derived,
  };
  await writeAsset("data/power-rack-specs.json", `${JSON.stringify(openDatasetJson, null, 2)}\n`);
  await writeAsset("data/schema.json", `${JSON.stringify(buildOpenDataSchemaJson(origin), null, 2)}\n`);
  await writeAsset("data/search-index.json", JSON.stringify(buildSearchIndexJson(bundle)));

  // 4. Crawlers & Cloudflare Workers headers
  await writeAsset("robots.txt", buildRobotsTxt(origin));
  await writeAsset("_headers", buildCloudflareHeadersContent({ previewMode: options.previewMode === true }));

  const resolvedIndexNowKey = resolveIndexNowKey(origin, options.indexNowKey);
  const indexNowKeyFile = `${resolvedIndexNowKey}.txt`;
  await writeAsset(indexNowKeyFile, resolvedIndexNowKey);

  return {
    outPublicDir,
    writtenFiles,
    indexNowKeyFile,
  };
}
