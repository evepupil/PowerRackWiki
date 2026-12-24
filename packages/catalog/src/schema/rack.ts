import { z } from "zod";
import {
  ConfidenceLevelSchema,
  HttpsUrlSchema,
  IsoDateSchema,
  MissingFieldMetaSchema,
  SourceKindSchema,
} from "../missing/tri-state";
import { CurrencyCodeSchema, SlugSchema } from "./brand";

export const HOLE_FACES = [2, 4] as const;
export type HoleFaces = (typeof HOLE_FACES)[number];

export const STRUCTURE_TYPES = [
  "four_post",
  "six_post",
  "half_rack",
  "wall_mount",
  "flat_foot",
  "folding_wall",
] as const;
export type StructureType = (typeof STRUCTURE_TYPES)[number];
export const StructureTypeSchema = z.enum(STRUCTURE_TYPES);

export const AVAILABILITY_STATUSES = ["current", "discontinued", "upcoming"] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];
export const AvailabilityStatusSchema = z.enum(AVAILABILITY_STATUSES);

export const BUNDLE_TYPES = [
  "rack_only",
  "with_pullup",
  "with_lat_pulldown",
  "with_functional_trainer",
  "bundle",
] as const;
export type BundleType = (typeof BUNDLE_TYPES)[number];
export const BundleTypeSchema = z.enum(BUNDLE_TYPES);

export const Sha256HexSchema = z.string().regex(/^[0-9a-f]{64}$/, "SHA-256 must be 64 lowercase hex characters");

export const ProductImageMetaSchema = z.object({
  src: z.string().min(1),
  thumb_src: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string(),
  opaque: z.boolean(),
  background: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .nullable(),
});
export type ProductImageMeta = z.infer<typeof ProductImageMetaSchema>;

/**
 * 第 2 层：rack_series —— 兼容计算主键，存储精确毫米物理真值与世代号。
 */
export const RackSeriesSchema = z
  .object({
    id: SlugSchema,
    brand_slug: SlugSchema,
    name: z.string().min(1).max(160),
    generation: z.string().trim().min(1).max(60),
    tube_front_mm: z.number().min(30).max(120),
    tube_side_mm: z.number().min(30).max(120),
    tube_width_nominal: z.string().min(1).max(60),
    steel_gauge: z.string().min(1).max(40).optional(),
    wall_thickness_mm: z.number().min(1).max(12).optional(),
    hole_diameter_mm: z.number().min(10).max(35),
    hole_diameter_nominal: z.string().min(1).max(40),
    hole_clearance_mm: z.number().min(0).max(5),
    hole_spacing_main_mm: z.number().min(20).max(120),
    hole_spacing_bench_mm: z.number().min(10).max(100).nullable(),
    hole_faces: z.union([z.literal(2), z.literal(4)]),
    has_keyhole_slots: z.boolean(),
    keyhole_pin_mm: z.number().min(6).max(30).nullable(),
    hardware_bolt_nominal: z.string().min(1).max(40).optional(),
    predecessor_series_id: SlugSchema.nullable().optional(),
    confidence: ConfidenceLevelSchema,
    source_url: HttpsUrlSchema,
    source_kind: SourceKindSchema,
    last_verified_at: IsoDateSchema,
    notes: z.string().min(1).optional(),
  })
  .superRefine((series, ctx) => {
    if (series.has_keyhole_slots && series.keyhole_pin_mm === null) {
      ctx.addIssue({
        code: "custom",
        path: ["keyhole_pin_mm"],
        message: "keyhole_pin_mm must be set when has_keyhole_slots is true",
      });
    }
    if (!series.has_keyhole_slots && series.keyhole_pin_mm !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["keyhole_pin_mm"],
        message: "keyhole_pin_mm must be null when has_keyhole_slots is false",
      });
    }
    if (series.predecessor_series_id === series.id) {
      ctx.addIssue({
        code: "custom",
        path: ["predecessor_series_id"],
        message: "predecessor_series_id must not reference the series itself",
      });
    }
  });
export type RackSeries = z.infer<typeof RackSeriesSchema>;

/**
 * 第 3 层：rack_models —— 承载结构形态、内/外宽、平脚三角筋与专有框架属性。
 */
export const RackModelSchema = z
  .object({
    slug: SlugSchema,
    series_id: SlugSchema,
    brand_slug: SlugSchema,
    name: z.string().min(1).max(160),
    structure_type: StructureTypeSchema,
    availability: AvailabilityStatusSchema,
    release_year: z.number().int().min(1990).max(2100).nullable().optional(),
    inside_width_mm: z.number().min(700).max(1500).nullable(),
    outside_width_mm: z.number().min(800).max(1700).nullable(),
    has_bottom_gusset: z.boolean(),
    gusset_blocked_holes: z.number().int().min(0).max(12),
    is_proprietary_frame: z.boolean(),
    weight_capacity_kg: z.number().positive().max(5000).nullable(),
    anchor_required: z.boolean(),
    summary_fact: z.string().min(1).optional(),
    missing_fields: z.record(z.string(), MissingFieldMetaSchema).optional(),
    confidence: ConfidenceLevelSchema,
    source_url: HttpsUrlSchema,
    source_kind: SourceKindSchema,
    last_verified_at: IsoDateSchema,
    image_sha256: Sha256HexSchema.nullable().optional(),
    image_public_path: z.string().min(1).nullable().optional(),
    image_alt: z.string().min(1).nullable().optional(),
    image_meta: ProductImageMetaSchema.nullable().optional(),
  })
  .superRefine((model, ctx) => {
    if (
      model.inside_width_mm !== null &&
      model.outside_width_mm !== null &&
      model.outside_width_mm <= model.inside_width_mm
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["outside_width_mm"],
        message: "outside_width_mm must be greater than inside_width_mm",
      });
    }
    if (!model.has_bottom_gusset && model.gusset_blocked_holes > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["gusset_blocked_holes"],
        message: "gusset_blocked_holes must be 0 when has_bottom_gusset is false",
      });
    }
  });
export type RackModel = z.infer<typeof RackModelSchema>;

/**
 * 第 4 层：rack_variants —— 按高度 × 深度折叠颜色与套装变体，吸收 SKU 爆炸。
 */
export const RackVariantSchema = z.object({
  id: SlugSchema,
  model_slug: SlugSchema,
  label: z.string().min(1).max(160),
  height_mm: z.number().min(1500).max(3200),
  height_nominal: z.string().min(1).max(40),
  depth_mm: z.number().min(200).max(2500),
  depth_nominal: z.string().min(1).max(40),
  footprint_depth_mm: z.number().min(300).max(3000).nullable().optional(),
  colors: z.array(z.string().min(1)).min(1),
  bundle_type: BundleTypeSchema,
  msrp_cents: z.number().int().nonnegative().nullable(),
  currency: CurrencyCodeSchema,
  product_url: HttpsUrlSchema,
  sku: z.string().min(1).max(80).optional(),
  last_verified_at: IsoDateSchema,
});
export type RackVariant = z.infer<typeof RackVariantSchema>;
