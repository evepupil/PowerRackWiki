import { z } from "zod";
import { ConfidenceLevelSchema, HttpsUrlSchema, IsoDateSchema, SourceKindSchema } from "../missing/tri-state";
import { SlugSchema } from "./brand";

export const COMPATIBILITY_LEVELS = [
  "L1_exact_fit",
  "L2_minor_play",
  "L3_adapter_required",
  "L4_incompatible",
] as const;
export type CompatibilityLevel = (typeof COMPATIBILITY_LEVELS)[number];
export const CompatibilityLevelSchema = z.enum(COMPATIBILITY_LEVELS);

export const COMPATIBILITY_REASON_CODES = [
  "exact_match",
  "tube_play_uhmw_shim",
  "pin_slop_minor",
  "adapter_sleeve_needed",
  "keyhole_slot_compatible",
  "single_pin_downgrade",
  "pin_larger_than_hole",
  "tube_too_tight",
  "hole_spacing_drift",
  "missing_4_sided_holes",
  "missing_keyhole_slots",
  "span_width_mismatch",
  "proprietary_frame",
  "gusset_hole_interference",
  "community_override",
] as const;
export type CompatibilityReasonCode = (typeof COMPATIBILITY_REASON_CODES)[number];
export const CompatibilityReasonCodeSchema = z.enum(COMPATIBILITY_REASON_CODES);

export const SAFETY_WARNING_CODES = [
  "safety_critical_play_verify_rating",
  "safety_critical_adapter_load_limit",
] as const;
export type SafetyWarningCode = (typeof SAFETY_WARNING_CODES)[number];
export const SafetyWarningCodeSchema = z.enum(SAFETY_WARNING_CODES);

export const CompatibilityOverrideSchema = z.object({
  id: SlugSchema,
  rack_series_id: SlugSchema,
  rack_model_slug: SlugSchema.nullable(),
  attachment_slug: SlugSchema,
  level: CompatibilityLevelSchema,
  reason_code: CompatibilityReasonCodeSchema,
  recommended_shim_mm: z.number().positive().max(10).nullable(),
  adapter_note: z.string().min(1).optional(),
  safety_warning_code: SafetyWarningCodeSchema.nullable(),
  explanation: z.string().min(1).max(600),
  confidence: ConfidenceLevelSchema,
  source_url: HttpsUrlSchema,
  source_kind: SourceKindSchema,
  last_verified_at: IsoDateSchema,
});
export type CompatibilityOverride = z.infer<typeof CompatibilityOverrideSchema>;

export const SOURCE_ENTITY_TYPES = [
  "brand",
  "rack_series",
  "rack_model",
  "rack_variant",
  "attachment",
  "compatibility_override",
] as const;
export type SourceEntityType = (typeof SOURCE_ENTITY_TYPES)[number];
export const SourceEntityTypeSchema = z.enum(SOURCE_ENTITY_TYPES);

export const SourceRecordSchema = z.object({
  id: z.string().min(1).max(160),
  entity_type: SourceEntityTypeSchema,
  entity_id: z.string().min(1).max(160),
  field_name: z.string().min(1).max(80),
  source_url: HttpsUrlSchema,
  source_kind: SourceKindSchema,
  confidence: ConfidenceLevelSchema,
  checked_at: IsoDateSchema,
  excerpt: z.string().min(1).optional(),
  raw_value: z.string().min(1).optional(),
});
export type SourceRecord = z.infer<typeof SourceRecordSchema>;
