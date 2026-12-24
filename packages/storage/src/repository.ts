import {
  AttachmentSchema,
  BrandSchema,
  CompatibilityOverrideSchema,
  InboxCatalogSubmissionSchema,
  RackModelSchema,
  RackSeriesSchema,
  RackVariantSchema,
  SourceRecordSchema,
  type Attachment,
  type Brand,
  type CompatibilityOverride,
  type InboxCatalogSubmission,
  type MissingFieldMeta,
  type RackModel,
  type RackSeries,
  type RackVariant,
  type Region,
  type SourceRecord,
} from "@powerrack/catalog";
import type { SqliteDatabase } from "./db.js";
import { SHA256_LOWER_HEX_REGEX } from "./images.js";

export interface IngestSummary {
  readonly brands: number;
  readonly rack_series: number;
  readonly rack_models: number;
  readonly rack_variants: number;
  readonly attachments: number;
  readonly compatibility_overrides: number;
  readonly sources: number;
}

export interface BrandStatusRow {
  readonly slug: string;
  readonly name: string;
  readonly country_code: string;
  readonly ingest_mode: string;
  readonly series_count: number;
  readonly model_count: number;
  readonly variant_count: number;
  readonly attachment_count: number;
  readonly override_count: number;
}

export interface CatalogStatusSummary {
  readonly totals: {
    readonly brands: number;
    readonly rack_series: number;
    readonly rack_models: number;
    readonly rack_variants: number;
    readonly attachments: number;
    readonly compatibility_overrides: number;
    readonly sources: number;
    readonly images: number;
    readonly models_with_images: number;
    readonly attachments_with_images: number;
  };
  readonly by_brand: readonly BrandStatusRow[];
}

export interface StaleSourceEntry {
  readonly entity_type: string;
  readonly entity_id: string;
  readonly field_name: string;
  readonly checked_at: string;
  readonly age_days: number;
  readonly source_url: string;
}

function parseMissingFieldsJson(raw: string | null): Record<string, MissingFieldMeta> | undefined {
  if (raw === null) {
    return undefined;
  }
  return JSON.parse(raw) as Record<string, MissingFieldMeta>;
}

/**
 * 整批数据在同一 SQLite 事务内幂等入库（Zod 全量校验 + 外键强约束 + 任意失败整体回滚）。
 */
export function ingestCatalogSubmission(db: SqliteDatabase, rawSubmission: InboxCatalogSubmission): IngestSummary {
  const submission = InboxCatalogSubmissionSchema.parse(rawSubmission);

  const upsertBrandStmt = db.prepare(`
    INSERT INTO brands (
      slug, name, country_code, regions_json, default_unit_system, ingest_mode,
      website_url, has_affiliate, affiliate_note, summary, last_verified_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      country_code = excluded.country_code,
      regions_json = excluded.regions_json,
      default_unit_system = excluded.default_unit_system,
      ingest_mode = excluded.ingest_mode,
      website_url = excluded.website_url,
      has_affiliate = excluded.has_affiliate,
      affiliate_note = excluded.affiliate_note,
      summary = excluded.summary,
      last_verified_at = excluded.last_verified_at
  `);

  const upsertSeriesStmt = db.prepare(`
    INSERT INTO rack_series (
      id, brand_slug, name, generation, tube_front_mm, tube_side_mm, tube_width_nominal,
      steel_gauge, wall_thickness_mm, hole_diameter_mm, hole_diameter_nominal,
      hole_clearance_mm, hole_spacing_main_mm, hole_spacing_bench_mm, hole_faces,
      has_keyhole_slots, keyhole_pin_mm, hardware_bolt_nominal, predecessor_series_id,
      confidence, source_url, source_kind, last_verified_at, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      brand_slug = excluded.brand_slug,
      name = excluded.name,
      generation = excluded.generation,
      tube_front_mm = excluded.tube_front_mm,
      tube_side_mm = excluded.tube_side_mm,
      tube_width_nominal = excluded.tube_width_nominal,
      steel_gauge = excluded.steel_gauge,
      wall_thickness_mm = excluded.wall_thickness_mm,
      hole_diameter_mm = excluded.hole_diameter_mm,
      hole_diameter_nominal = excluded.hole_diameter_nominal,
      hole_clearance_mm = excluded.hole_clearance_mm,
      hole_spacing_main_mm = excluded.hole_spacing_main_mm,
      hole_spacing_bench_mm = excluded.hole_spacing_bench_mm,
      hole_faces = excluded.hole_faces,
      has_keyhole_slots = excluded.has_keyhole_slots,
      keyhole_pin_mm = excluded.keyhole_pin_mm,
      hardware_bolt_nominal = excluded.hardware_bolt_nominal,
      predecessor_series_id = excluded.predecessor_series_id,
      confidence = excluded.confidence,
      source_url = excluded.source_url,
      source_kind = excluded.source_kind,
      last_verified_at = excluded.last_verified_at,
      notes = excluded.notes
  `);

  const upsertModelStmt = db.prepare(`
    INSERT INTO rack_models (
      slug, series_id, brand_slug, name, structure_type, availability, release_year,
      inside_width_mm, outside_width_mm, has_bottom_gusset, gusset_blocked_holes,
      is_proprietary_frame, weight_capacity_kg, anchor_required, summary_fact,
      missing_fields_json, confidence, source_url, source_kind, last_verified_at,
      image_sha256, image_public_path, image_alt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      series_id = excluded.series_id,
      brand_slug = excluded.brand_slug,
      name = excluded.name,
      structure_type = excluded.structure_type,
      availability = excluded.availability,
      release_year = excluded.release_year,
      inside_width_mm = excluded.inside_width_mm,
      outside_width_mm = excluded.outside_width_mm,
      has_bottom_gusset = excluded.has_bottom_gusset,
      gusset_blocked_holes = excluded.gusset_blocked_holes,
      is_proprietary_frame = excluded.is_proprietary_frame,
      weight_capacity_kg = excluded.weight_capacity_kg,
      anchor_required = excluded.anchor_required,
      summary_fact = excluded.summary_fact,
      missing_fields_json = excluded.missing_fields_json,
      confidence = excluded.confidence,
      source_url = excluded.source_url,
      source_kind = excluded.source_kind,
      last_verified_at = excluded.last_verified_at,
      image_sha256 = excluded.image_sha256,
      image_public_path = excluded.image_public_path,
      image_alt = excluded.image_alt
  `);

  const upsertVariantStmt = db.prepare(`
    INSERT INTO rack_variants (
      id, model_slug, label, height_mm, height_nominal, depth_mm, depth_nominal,
      footprint_depth_mm, colors_json, bundle_type, msrp_cents, currency,
      product_url, sku, last_verified_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      model_slug = excluded.model_slug,
      label = excluded.label,
      height_mm = excluded.height_mm,
      height_nominal = excluded.height_nominal,
      depth_mm = excluded.depth_mm,
      depth_nominal = excluded.depth_nominal,
      footprint_depth_mm = excluded.footprint_depth_mm,
      colors_json = excluded.colors_json,
      bundle_type = excluded.bundle_type,
      msrp_cents = excluded.msrp_cents,
      currency = excluded.currency,
      product_url = excluded.product_url,
      sku = excluded.sku,
      last_verified_at = excluded.last_verified_at
  `);

  const upsertAttachmentStmt = db.prepare(`
    INSERT INTO attachments (
      slug, brand_slug, name, category, mount_type, pin_diameter_mm, pin_diameter_nominal,
      pin_count, pin_center_span_mm, target_tube_front_mm, target_tube_side_mm,
      target_tube_nominal, target_inside_width_mm, requires_4_sided_holes, uhmw_lined,
      is_safety_critical, downgrade_single_pin_ok, weight_capacity_kg, msrp_cents, currency,
      regions_json, product_url, availability, confidence, source_url, source_kind,
      last_verified_at, notes, missing_fields_json, image_sha256, image_public_path, image_alt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      brand_slug = excluded.brand_slug,
      name = excluded.name,
      category = excluded.category,
      mount_type = excluded.mount_type,
      pin_diameter_mm = excluded.pin_diameter_mm,
      pin_diameter_nominal = excluded.pin_diameter_nominal,
      pin_count = excluded.pin_count,
      pin_center_span_mm = excluded.pin_center_span_mm,
      target_tube_front_mm = excluded.target_tube_front_mm,
      target_tube_side_mm = excluded.target_tube_side_mm,
      target_tube_nominal = excluded.target_tube_nominal,
      target_inside_width_mm = excluded.target_inside_width_mm,
      requires_4_sided_holes = excluded.requires_4_sided_holes,
      uhmw_lined = excluded.uhmw_lined,
      is_safety_critical = excluded.is_safety_critical,
      downgrade_single_pin_ok = excluded.downgrade_single_pin_ok,
      weight_capacity_kg = excluded.weight_capacity_kg,
      msrp_cents = excluded.msrp_cents,
      currency = excluded.currency,
      regions_json = excluded.regions_json,
      product_url = excluded.product_url,
      availability = excluded.availability,
      confidence = excluded.confidence,
      source_url = excluded.source_url,
      source_kind = excluded.source_kind,
      last_verified_at = excluded.last_verified_at,
      notes = excluded.notes,
      missing_fields_json = excluded.missing_fields_json,
      image_sha256 = excluded.image_sha256,
      image_public_path = excluded.image_public_path,
      image_alt = excluded.image_alt
  `);

  const upsertOverrideStmt = db.prepare(`
    INSERT INTO compatibility_overrides (
      id, rack_series_id, rack_model_slug, attachment_slug, level, reason_code,
      recommended_shim_mm, adapter_note, safety_warning_code, explanation,
      confidence, source_url, source_kind, last_verified_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      rack_series_id = excluded.rack_series_id,
      rack_model_slug = excluded.rack_model_slug,
      attachment_slug = excluded.attachment_slug,
      level = excluded.level,
      reason_code = excluded.reason_code,
      recommended_shim_mm = excluded.recommended_shim_mm,
      adapter_note = excluded.adapter_note,
      safety_warning_code = excluded.safety_warning_code,
      explanation = excluded.explanation,
      confidence = excluded.confidence,
      source_url = excluded.source_url,
      source_kind = excluded.source_kind,
      last_verified_at = excluded.last_verified_at
  `);

  const upsertSourceStmt = db.prepare(`
    INSERT INTO sources (
      id, entity_type, entity_id, field_name, source_url, source_kind,
      confidence, checked_at, excerpt, raw_value
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      entity_type = excluded.entity_type,
      entity_id = excluded.entity_id,
      field_name = excluded.field_name,
      source_url = excluded.source_url,
      source_kind = excluded.source_kind,
      confidence = excluded.confidence,
      checked_at = excluded.checked_at,
      excerpt = excluded.excerpt,
      raw_value = excluded.raw_value
  `);

  // Order rack_series so predecessors are inserted before successors
  const orderedSeries = [...submission.rack_series].sort((a, b) => {
    const aHasPred = a.predecessor_series_id !== undefined && a.predecessor_series_id !== null ? 1 : 0;
    const bHasPred = b.predecessor_series_id !== undefined && b.predecessor_series_id !== null ? 1 : 0;
    return aHasPred - bHasPred;
  });

  const runTransaction = db.transaction(() => {
    for (const brand of submission.brands) {
      upsertBrandStmt.run(
        brand.slug,
        brand.name,
        brand.country_code,
        JSON.stringify(brand.regions),
        brand.default_unit_system,
        brand.ingest_mode,
        brand.website_url,
        brand.has_affiliate ? 1 : 0,
        brand.affiliate_note ?? null,
        brand.summary ?? null,
        brand.last_verified_at,
      );
    }

    for (const series of orderedSeries) {
      upsertSeriesStmt.run(
        series.id,
        series.brand_slug,
        series.name,
        series.generation,
        series.tube_front_mm,
        series.tube_side_mm,
        series.tube_width_nominal,
        series.steel_gauge ?? null,
        series.wall_thickness_mm ?? null,
        series.hole_diameter_mm,
        series.hole_diameter_nominal,
        series.hole_clearance_mm,
        series.hole_spacing_main_mm,
        series.hole_spacing_bench_mm,
        series.hole_faces,
        series.has_keyhole_slots ? 1 : 0,
        series.keyhole_pin_mm,
        series.hardware_bolt_nominal ?? null,
        series.predecessor_series_id ?? null,
        series.confidence,
        series.source_url,
        series.source_kind,
        series.last_verified_at,
        series.notes ?? null,
      );
    }

    for (const model of submission.rack_models) {
      upsertModelStmt.run(
        model.slug,
        model.series_id,
        model.brand_slug,
        model.name,
        model.structure_type,
        model.availability,
        model.release_year ?? null,
        model.inside_width_mm,
        model.outside_width_mm,
        model.has_bottom_gusset ? 1 : 0,
        model.gusset_blocked_holes,
        model.is_proprietary_frame ? 1 : 0,
        model.weight_capacity_kg,
        model.anchor_required ? 1 : 0,
        model.summary_fact ?? null,
        model.missing_fields !== undefined ? JSON.stringify(model.missing_fields) : null,
        model.confidence,
        model.source_url,
        model.source_kind,
        model.last_verified_at,
        model.image_sha256 ?? null,
        model.image_public_path ?? null,
        model.image_alt ?? null,
      );
    }

    for (const variant of submission.rack_variants) {
      upsertVariantStmt.run(
        variant.id,
        variant.model_slug,
        variant.label,
        variant.height_mm,
        variant.height_nominal,
        variant.depth_mm,
        variant.depth_nominal,
        variant.footprint_depth_mm ?? null,
        JSON.stringify(variant.colors),
        variant.bundle_type,
        variant.msrp_cents,
        variant.currency,
        variant.product_url,
        variant.sku ?? null,
        variant.last_verified_at,
      );
    }

    for (const attachment of submission.attachments) {
      upsertAttachmentStmt.run(
        attachment.slug,
        attachment.brand_slug,
        attachment.name,
        attachment.category,
        attachment.mount_type,
        attachment.pin_diameter_mm,
        attachment.pin_diameter_nominal ?? null,
        attachment.pin_count,
        attachment.pin_center_span_mm,
        attachment.target_tube_front_mm,
        attachment.target_tube_side_mm,
        attachment.target_tube_nominal ?? null,
        attachment.target_inside_width_mm,
        attachment.requires_4_sided_holes ? 1 : 0,
        attachment.uhmw_lined ? 1 : 0,
        attachment.is_safety_critical ? 1 : 0,
        attachment.downgrade_single_pin_ok ? 1 : 0,
        attachment.weight_capacity_kg,
        attachment.msrp_cents,
        attachment.currency,
        JSON.stringify(attachment.regions),
        attachment.product_url,
        attachment.availability,
        attachment.confidence,
        attachment.source_url,
        attachment.source_kind,
        attachment.last_verified_at,
        attachment.notes ?? null,
        attachment.missing_fields !== undefined ? JSON.stringify(attachment.missing_fields) : null,
        attachment.image_sha256 ?? null,
        attachment.image_public_path ?? null,
        attachment.image_alt ?? null,
      );
    }

    for (const override of submission.compatibility_overrides) {
      upsertOverrideStmt.run(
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
        override.source_url,
        override.source_kind,
        override.last_verified_at,
      );
    }

    for (const source of submission.sources) {
      upsertSourceStmt.run(
        source.id,
        source.entity_type,
        source.entity_id,
        source.field_name,
        source.source_url,
        source.source_kind,
        source.confidence,
        source.checked_at,
        source.excerpt ?? null,
        source.raw_value ?? null,
      );
    }
  });

  runTransaction();

  return {
    brands: submission.brands.length,
    rack_series: submission.rack_series.length,
    rack_models: submission.rack_models.length,
    rack_variants: submission.rack_variants.length,
    attachments: submission.attachments.length,
    compatibility_overrides: submission.compatibility_overrides.length,
    sources: submission.sources.length,
  };
}

interface RawBrandRow {
  readonly slug: string;
  readonly name: string;
  readonly country_code: string;
  readonly regions_json: string;
  readonly default_unit_system: string;
  readonly ingest_mode: string;
  readonly website_url: string;
  readonly has_affiliate: number;
  readonly affiliate_note: string | null;
  readonly summary: string | null;
  readonly last_verified_at: string;
}

interface RawSeriesRow {
  readonly id: string;
  readonly brand_slug: string;
  readonly name: string;
  readonly generation: string;
  readonly tube_front_mm: number;
  readonly tube_side_mm: number;
  readonly tube_width_nominal: string;
  readonly steel_gauge: string | null;
  readonly wall_thickness_mm: number | null;
  readonly hole_diameter_mm: number;
  readonly hole_diameter_nominal: string;
  readonly hole_clearance_mm: number;
  readonly hole_spacing_main_mm: number;
  readonly hole_spacing_bench_mm: number | null;
  readonly hole_faces: number;
  readonly has_keyhole_slots: number;
  readonly keyhole_pin_mm: number | null;
  readonly hardware_bolt_nominal: string | null;
  readonly predecessor_series_id: string | null;
  readonly confidence: string;
  readonly source_url: string;
  readonly source_kind: string;
  readonly last_verified_at: string;
  readonly notes: string | null;
}

interface RawModelRow {
  readonly slug: string;
  readonly series_id: string;
  readonly brand_slug: string;
  readonly name: string;
  readonly structure_type: string;
  readonly availability: string;
  readonly release_year: number | null;
  readonly inside_width_mm: number | null;
  readonly outside_width_mm: number | null;
  readonly has_bottom_gusset: number;
  readonly gusset_blocked_holes: number;
  readonly is_proprietary_frame: number;
  readonly weight_capacity_kg: number | null;
  readonly anchor_required: number;
  readonly summary_fact: string | null;
  readonly missing_fields_json: string | null;
  readonly confidence: string;
  readonly source_url: string;
  readonly source_kind: string;
  readonly last_verified_at: string;
  readonly image_sha256: string | null;
  readonly image_public_path: string | null;
  readonly image_alt: string | null;
}

interface RawVariantRow {
  readonly id: string;
  readonly model_slug: string;
  readonly label: string;
  readonly height_mm: number;
  readonly height_nominal: string;
  readonly depth_mm: number;
  readonly depth_nominal: string;
  readonly footprint_depth_mm: number | null;
  readonly colors_json: string;
  readonly bundle_type: string;
  readonly msrp_cents: number | null;
  readonly currency: string;
  readonly product_url: string;
  readonly sku: string | null;
  readonly last_verified_at: string;
}

interface RawAttachmentRow {
  readonly slug: string;
  readonly brand_slug: string;
  readonly name: string;
  readonly category: string;
  readonly mount_type: string;
  readonly pin_diameter_mm: number | null;
  readonly pin_diameter_nominal: string | null;
  readonly pin_count: number;
  readonly pin_center_span_mm: number | null;
  readonly target_tube_front_mm: number | null;
  readonly target_tube_side_mm: number | null;
  readonly target_tube_nominal: string | null;
  readonly target_inside_width_mm: number | null;
  readonly requires_4_sided_holes: number;
  readonly uhmw_lined: number;
  readonly is_safety_critical: number;
  readonly downgrade_single_pin_ok: number;
  readonly weight_capacity_kg: number | null;
  readonly msrp_cents: number | null;
  readonly currency: string;
  readonly regions_json: string;
  readonly product_url: string;
  readonly availability: string;
  readonly confidence: string;
  readonly source_url: string;
  readonly source_kind: string;
  readonly last_verified_at: string;
  readonly notes: string | null;
  readonly missing_fields_json: string | null;
  readonly image_sha256: string | null;
  readonly image_public_path: string | null;
  readonly image_alt: string | null;
}

interface RawOverrideRow {
  readonly id: string;
  readonly rack_series_id: string;
  readonly rack_model_slug: string | null;
  readonly attachment_slug: string;
  readonly level: string;
  readonly reason_code: string;
  readonly recommended_shim_mm: number | null;
  readonly adapter_note: string | null;
  readonly safety_warning_code: string | null;
  readonly explanation: string;
  readonly confidence: string;
  readonly source_url: string;
  readonly source_kind: string;
  readonly last_verified_at: string;
}

interface RawSourceRow {
  readonly id: string;
  readonly entity_type: string;
  readonly entity_id: string;
  readonly field_name: string;
  readonly source_url: string;
  readonly source_kind: string;
  readonly confidence: string;
  readonly checked_at: string;
  readonly excerpt: string | null;
  readonly raw_value: string | null;
}

/**
 * 全量读出主库中的六大实体与来源记录，并经 Zod 验证确保数据结构严格一致。
 */
export function readFullCatalog(db: SqliteDatabase): InboxCatalogSubmission {
  const rawBrands = db.prepare("SELECT * FROM brands ORDER BY slug").all() as RawBrandRow[];
  const brands: Brand[] = rawBrands.map((row) =>
    BrandSchema.parse({
      slug: row.slug,
      name: row.name,
      country_code: row.country_code,
      regions: JSON.parse(row.regions_json) as Region[],
      default_unit_system: row.default_unit_system,
      ingest_mode: row.ingest_mode,
      website_url: row.website_url,
      has_affiliate: row.has_affiliate === 1,
      ...(row.affiliate_note !== null ? { affiliate_note: row.affiliate_note } : {}),
      ...(row.summary !== null ? { summary: row.summary } : {}),
      last_verified_at: row.last_verified_at,
    }),
  );

  const rawSeries = db.prepare("SELECT * FROM rack_series ORDER BY id").all() as RawSeriesRow[];
  const rack_series: RackSeries[] = rawSeries.map((row) =>
    RackSeriesSchema.parse({
      id: row.id,
      brand_slug: row.brand_slug,
      name: row.name,
      generation: row.generation,
      tube_front_mm: row.tube_front_mm,
      tube_side_mm: row.tube_side_mm,
      tube_width_nominal: row.tube_width_nominal,
      ...(row.steel_gauge !== null ? { steel_gauge: row.steel_gauge } : {}),
      ...(row.wall_thickness_mm !== null ? { wall_thickness_mm: row.wall_thickness_mm } : {}),
      hole_diameter_mm: row.hole_diameter_mm,
      hole_diameter_nominal: row.hole_diameter_nominal,
      hole_clearance_mm: row.hole_clearance_mm,
      hole_spacing_main_mm: row.hole_spacing_main_mm,
      hole_spacing_bench_mm: row.hole_spacing_bench_mm,
      hole_faces: row.hole_faces,
      has_keyhole_slots: row.has_keyhole_slots === 1,
      keyhole_pin_mm: row.keyhole_pin_mm,
      ...(row.hardware_bolt_nominal !== null ? { hardware_bolt_nominal: row.hardware_bolt_nominal } : {}),
      ...(row.predecessor_series_id !== null ? { predecessor_series_id: row.predecessor_series_id } : {}),
      confidence: row.confidence,
      source_url: row.source_url,
      source_kind: row.source_kind,
      last_verified_at: row.last_verified_at,
      ...(row.notes !== null ? { notes: row.notes } : {}),
    }),
  );

  const rawModels = db.prepare("SELECT * FROM rack_models ORDER BY slug").all() as RawModelRow[];
  const rack_models: RackModel[] = rawModels.map((row) => {
    const missingFields = parseMissingFieldsJson(row.missing_fields_json);
    return RackModelSchema.parse({
      slug: row.slug,
      series_id: row.series_id,
      brand_slug: row.brand_slug,
      name: row.name,
      structure_type: row.structure_type,
      availability: row.availability,
      ...(row.release_year !== null ? { release_year: row.release_year } : {}),
      inside_width_mm: row.inside_width_mm,
      outside_width_mm: row.outside_width_mm,
      has_bottom_gusset: row.has_bottom_gusset === 1,
      gusset_blocked_holes: row.gusset_blocked_holes,
      is_proprietary_frame: row.is_proprietary_frame === 1,
      weight_capacity_kg: row.weight_capacity_kg,
      anchor_required: row.anchor_required === 1,
      ...(row.summary_fact !== null ? { summary_fact: row.summary_fact } : {}),
      ...(missingFields !== undefined ? { missing_fields: missingFields } : {}),
      confidence: row.confidence,
      source_url: row.source_url,
      source_kind: row.source_kind,
      last_verified_at: row.last_verified_at,
      ...(row.image_sha256 !== null ? { image_sha256: row.image_sha256 } : {}),
      ...(row.image_public_path !== null ? { image_public_path: row.image_public_path } : {}),
      ...(row.image_alt !== null ? { image_alt: row.image_alt } : {}),
    });
  });

  const rawVariants = db.prepare("SELECT * FROM rack_variants ORDER BY id").all() as RawVariantRow[];
  const rack_variants: RackVariant[] = rawVariants.map((row) =>
    RackVariantSchema.parse({
      id: row.id,
      model_slug: row.model_slug,
      label: row.label,
      height_mm: row.height_mm,
      height_nominal: row.height_nominal,
      depth_mm: row.depth_mm,
      depth_nominal: row.depth_nominal,
      ...(row.footprint_depth_mm !== null ? { footprint_depth_mm: row.footprint_depth_mm } : {}),
      colors: JSON.parse(row.colors_json) as string[],
      bundle_type: row.bundle_type,
      msrp_cents: row.msrp_cents,
      currency: row.currency,
      product_url: row.product_url,
      ...(row.sku !== null ? { sku: row.sku } : {}),
      last_verified_at: row.last_verified_at,
    }),
  );

  const rawAttachments = db.prepare("SELECT * FROM attachments ORDER BY slug").all() as RawAttachmentRow[];
  const attachments: Attachment[] = rawAttachments.map((row) => {
    const missingFields = parseMissingFieldsJson(row.missing_fields_json);
    return AttachmentSchema.parse({
      slug: row.slug,
      brand_slug: row.brand_slug,
      name: row.name,
      category: row.category,
      mount_type: row.mount_type,
      pin_diameter_mm: row.pin_diameter_mm,
      ...(row.pin_diameter_nominal !== null ? { pin_diameter_nominal: row.pin_diameter_nominal } : {}),
      pin_count: row.pin_count,
      pin_center_span_mm: row.pin_center_span_mm,
      target_tube_front_mm: row.target_tube_front_mm,
      target_tube_side_mm: row.target_tube_side_mm,
      ...(row.target_tube_nominal !== null ? { target_tube_nominal: row.target_tube_nominal } : {}),
      target_inside_width_mm: row.target_inside_width_mm,
      requires_4_sided_holes: row.requires_4_sided_holes === 1,
      uhmw_lined: row.uhmw_lined === 1,
      is_safety_critical: row.is_safety_critical === 1,
      downgrade_single_pin_ok: row.downgrade_single_pin_ok === 1,
      weight_capacity_kg: row.weight_capacity_kg,
      msrp_cents: row.msrp_cents,
      currency: row.currency,
      regions: JSON.parse(row.regions_json) as Region[],
      product_url: row.product_url,
      availability: row.availability,
      confidence: row.confidence,
      source_url: row.source_url,
      source_kind: row.source_kind,
      last_verified_at: row.last_verified_at,
      ...(row.notes !== null ? { notes: row.notes } : {}),
      ...(missingFields !== undefined ? { missing_fields: missingFields } : {}),
      ...(row.image_sha256 !== null ? { image_sha256: row.image_sha256 } : {}),
      ...(row.image_public_path !== null ? { image_public_path: row.image_public_path } : {}),
      ...(row.image_alt !== null ? { image_alt: row.image_alt } : {}),
    });
  });

  const rawOverrides = db.prepare("SELECT * FROM compatibility_overrides ORDER BY id").all() as RawOverrideRow[];
  const compatibility_overrides: CompatibilityOverride[] = rawOverrides.map((row) =>
    CompatibilityOverrideSchema.parse({
      id: row.id,
      rack_series_id: row.rack_series_id,
      rack_model_slug: row.rack_model_slug,
      attachment_slug: row.attachment_slug,
      level: row.level,
      reason_code: row.reason_code,
      recommended_shim_mm: row.recommended_shim_mm,
      ...(row.adapter_note !== null ? { adapter_note: row.adapter_note } : {}),
      safety_warning_code: row.safety_warning_code,
      explanation: row.explanation,
      confidence: row.confidence,
      source_url: row.source_url,
      source_kind: row.source_kind,
      last_verified_at: row.last_verified_at,
    }),
  );

  const rawSources = db.prepare("SELECT * FROM sources ORDER BY id").all() as RawSourceRow[];
  const sources: SourceRecord[] = rawSources.map((row) =>
    SourceRecordSchema.parse({
      id: row.id,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      field_name: row.field_name,
      source_url: row.source_url,
      source_kind: row.source_kind,
      confidence: row.confidence,
      checked_at: row.checked_at,
      ...(row.excerpt !== null ? { excerpt: row.excerpt } : {}),
      ...(row.raw_value !== null ? { raw_value: row.raw_value } : {}),
    }),
  );

  return {
    brands,
    rack_series,
    rack_models,
    rack_variants,
    attachments,
    compatibility_overrides,
    sources,
  };
}

function queryCount(db: SqliteDatabase, sql: string): number {
  const row = db.prepare(sql).get() as { readonly count: number } | undefined;
  return row?.count ?? 0;
}

/**
 * 统计主库各表实体数量、分品牌完整度与图片覆盖率。
 */
export function getCatalogStatus(db: SqliteDatabase): CatalogStatusSummary {
  const by_brand = db
    .prepare(
      `SELECT
        b.slug,
        b.name,
        b.country_code,
        b.ingest_mode,
        (SELECT COUNT(*) FROM rack_series rs WHERE rs.brand_slug = b.slug) AS series_count,
        (SELECT COUNT(*) FROM rack_models rm WHERE rm.brand_slug = b.slug) AS model_count,
        (SELECT COUNT(*) FROM rack_variants rv INNER JOIN rack_models rm2 ON rm2.slug = rv.model_slug WHERE rm2.brand_slug = b.slug) AS variant_count,
        (SELECT COUNT(*) FROM attachments a WHERE a.brand_slug = b.slug) AS attachment_count,
        (SELECT COUNT(*) FROM compatibility_overrides co INNER JOIN rack_series rs2 ON rs2.id = co.rack_series_id WHERE rs2.brand_slug = b.slug) AS override_count
       FROM brands b
       ORDER BY b.slug`,
    )
    .all() as BrandStatusRow[];

  return {
    totals: {
      brands: queryCount(db, "SELECT COUNT(*) AS count FROM brands"),
      rack_series: queryCount(db, "SELECT COUNT(*) AS count FROM rack_series"),
      rack_models: queryCount(db, "SELECT COUNT(*) AS count FROM rack_models"),
      rack_variants: queryCount(db, "SELECT COUNT(*) AS count FROM rack_variants"),
      attachments: queryCount(db, "SELECT COUNT(*) AS count FROM attachments"),
      compatibility_overrides: queryCount(db, "SELECT COUNT(*) AS count FROM compatibility_overrides"),
      sources: queryCount(db, "SELECT COUNT(*) AS count FROM sources"),
      images: queryCount(db, "SELECT COUNT(*) AS count FROM images"),
      models_with_images: queryCount(db, "SELECT COUNT(*) AS count FROM rack_models WHERE image_sha256 IS NOT NULL"),
      attachments_with_images: queryCount(
        db,
        "SELECT COUNT(*) AS count FROM attachments WHERE image_sha256 IS NOT NULL",
      ),
    },
    by_brand,
  };
}

/**
 * 扫描超过阈值天数的来源与核验日期。
 */
export function findStaleSources(
  db: SqliteDatabase,
  options: { readonly maxAgeDays: number; readonly referenceDate?: Date },
): StaleSourceEntry[] {
  const nowMs = (options.referenceDate ?? new Date()).getTime();
  const msPerDay = 86_400_000;
  const stale: StaleSourceEntry[] = [];

  const rows = db
    .prepare(
      `SELECT entity_type, entity_id, field_name, checked_at, source_url FROM sources
       UNION ALL
       SELECT 'rack_series' AS entity_type, id AS entity_id, 'record' AS field_name, last_verified_at AS checked_at, source_url FROM rack_series
       UNION ALL
       SELECT 'rack_model' AS entity_type, slug AS entity_id, 'record' AS field_name, last_verified_at AS checked_at, source_url FROM rack_models
       UNION ALL
       SELECT 'rack_variant' AS entity_type, id AS entity_id, 'msrp_cents' AS field_name, last_verified_at AS checked_at, product_url AS source_url FROM rack_variants
       UNION ALL
       SELECT 'attachment' AS entity_type, slug AS entity_id, 'record' AS field_name, last_verified_at AS checked_at, source_url FROM attachments`,
    )
    .all() as {
    readonly entity_type: string;
    readonly entity_id: string;
    readonly field_name: string;
    readonly checked_at: string;
    readonly source_url: string;
  }[];

  for (const row of rows) {
    const checkedMs = Date.parse(`${row.checked_at}T00:00:00Z`);
    if (Number.isNaN(checkedMs)) {
      continue;
    }
    const ageDays = Math.floor((nowMs - checkedMs) / msPerDay);
    if (ageDays > options.maxAgeDays) {
      stale.push({
        entity_type: row.entity_type,
        entity_id: row.entity_id,
        field_name: row.field_name,
        checked_at: row.checked_at,
        age_days: ageDays,
        source_url: row.source_url,
      });
    }
  }

  return stale.sort((a, b) => b.age_days - a.age_days);
}

export interface EntityImageUpdateParams {
  readonly slug: string;
  readonly imageSha256: string | null;
  readonly imagePublicPath: string | null;
  readonly imageAlt: string | null;
}

/**
 * 更新指定深蹲架型号的图片引用字段（sha256、公开路径、alt 文本）。
 */
export function updateRackModelImage(db: SqliteDatabase, params: EntityImageUpdateParams): boolean {
  if (params.imageSha256 !== null && !SHA256_LOWER_HEX_REGEX.test(params.imageSha256)) {
    throw new Error(`imageSha256 must match /^[0-9a-f]{64}$/ (received: ${params.imageSha256})`);
  }
  const result = db
    .prepare(
      `UPDATE rack_models
       SET image_sha256 = ?, image_public_path = ?, image_alt = ?
       WHERE slug = ?`,
    )
    .run(params.imageSha256, params.imagePublicPath, params.imageAlt, params.slug);
  return result.changes > 0;
}

/**
 * 更新指定配件的图片引用字段（sha256、公开路径、alt 文本）。
 */
export function updateAttachmentImage(db: SqliteDatabase, params: EntityImageUpdateParams): boolean {
  if (params.imageSha256 !== null && !SHA256_LOWER_HEX_REGEX.test(params.imageSha256)) {
    throw new Error(`imageSha256 must match /^[0-9a-f]{64}$/ (received: ${params.imageSha256})`);
  }
  const result = db
    .prepare(
      `UPDATE attachments
       SET image_sha256 = ?, image_public_path = ?, image_alt = ?
       WHERE slug = ?`,
    )
    .run(params.imageSha256, params.imagePublicPath, params.imageAlt, params.slug);
  return result.changes > 0;
}
