import { z } from "zod";
import { RegionSchema } from "../i18n/locales";
import {
  ConfidenceLevelSchema,
  HttpsUrlSchema,
  IsoDateSchema,
  MissingFieldMetaSchema,
  SourceKindSchema,
} from "../missing/tri-state";
import { CurrencyCodeSchema, SlugSchema } from "./brand";
import { AvailabilityStatusSchema, ProductImageMetaSchema, Sha256HexSchema } from "./rack";

export const ATTACHMENT_CATEGORIES = [
  "j_cup",
  "spotter_arms",
  "safety_straps",
  "dip_attachment",
  "landmine",
  "weight_horn",
  "jammer_arms",
  "leg_roller",
] as const;
export type AttachmentCategory = (typeof ATTACHMENT_CATEGORIES)[number];
export const AttachmentCategorySchema = z.enum(ATTACHMENT_CATEGORIES);

export const MOUNT_TYPES = [
  "pin_only",
  "wrap_3_side",
  "wrap_4_side",
  "bolt_on",
  "keyhole",
  "span_crossmember",
  "proprietary",
] as const;
export type MountType = (typeof MOUNT_TYPES)[number];
export const MountTypeSchema = z.enum(MOUNT_TYPES);

export const AttachmentSchema = z
  .object({
    slug: SlugSchema,
    brand_slug: SlugSchema,
    name: z.string().min(1).max(160),
    category: AttachmentCategorySchema,
    mount_type: MountTypeSchema,
    pin_diameter_mm: z.number().min(6).max(35).nullable(),
    pin_diameter_nominal: z.string().min(1).max(40).optional(),
    pin_count: z.number().int().min(0).max(8),
    pin_center_span_mm: z.number().positive().max(1000).nullable(),
    target_tube_front_mm: z.number().min(30).max(120).nullable(),
    target_tube_side_mm: z.number().min(30).max(120).nullable(),
    target_tube_nominal: z.string().min(1).max(60).optional(),
    target_inside_width_mm: z.number().min(700).max(1500).nullable(),
    requires_4_sided_holes: z.boolean(),
    uhmw_lined: z.boolean(),
    is_safety_critical: z.boolean(),
    downgrade_single_pin_ok: z.boolean(),
    weight_capacity_kg: z.number().positive().max(3000).nullable(),
    msrp_cents: z.number().int().nonnegative().nullable(),
    currency: CurrencyCodeSchema,
    regions: z.array(RegionSchema).min(1),
    product_url: HttpsUrlSchema,
    availability: AvailabilityStatusSchema,
    confidence: ConfidenceLevelSchema,
    source_url: HttpsUrlSchema,
    source_kind: SourceKindSchema,
    last_verified_at: IsoDateSchema,
    notes: z.string().min(1).optional(),
    missing_fields: z.record(z.string(), MissingFieldMetaSchema).optional(),
    image_sha256: Sha256HexSchema.nullable().optional(),
    image_public_path: z.string().min(1).nullable().optional(),
    image_alt: z.string().min(1).nullable().optional(),
    image_meta: ProductImageMetaSchema.nullable().optional(),
  })
  .superRefine((attachment, ctx) => {
    if (attachment.pin_count >= 2 && attachment.pin_center_span_mm === null) {
      ctx.addIssue({
        code: "custom",
        path: ["pin_center_span_mm"],
        message: "pin_center_span_mm is required when pin_count >= 2",
      });
    }
    if (attachment.pin_count >= 1 && attachment.pin_diameter_mm === null) {
      ctx.addIssue({
        code: "custom",
        path: ["pin_diameter_mm"],
        message: "pin_diameter_mm is required when pin_count >= 1",
      });
    }
    if (attachment.mount_type === "span_crossmember" && attachment.target_inside_width_mm === null) {
      ctx.addIssue({
        code: "custom",
        path: ["target_inside_width_mm"],
        message: "target_inside_width_mm is required for span_crossmember attachments",
      });
    }
    if (attachment.is_safety_critical && attachment.downgrade_single_pin_ok) {
      ctx.addIssue({
        code: "custom",
        path: ["downgrade_single_pin_ok"],
        message: "Safety-critical attachments must never allow single-pin downgrade",
      });
    }
  });

export type Attachment = z.infer<typeof AttachmentSchema>;
