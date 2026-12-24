import { z } from "zod";
import { LocaleSchema } from "../i18n/locales.js";
import { AttachmentSchema } from "./attachment.js";
import { BrandSchema, SlugSchema } from "./brand.js";
import { CompatibilityOverrideSchema, SourceRecordSchema } from "./compatibility.js";
import { RackModelSchema, RackSeriesSchema, RackVariantSchema } from "./rack.js";

export const ModelPercentilesSchema = z.object({
  model_slug: SlugSchema,
  weight_capacity_percentile: z.number().min(0).max(100).nullable(),
  max_height_percentile: z.number().min(0).max(100).nullable(),
  max_depth_percentile: z.number().min(0).max(100).nullable(),
  min_price_percentile: z.number().min(0).max(100).nullable(),
  peer_count: z.number().int().nonnegative(),
});
export type ModelPercentiles = z.infer<typeof ModelPercentilesSchema>;

export const GenerationDiffFieldSchema = z.object({
  field: z.string().min(1),
  previous: z.string(),
  current: z.string(),
  compatibility_impact: z.enum(["breaking", "minor", "none"]),
});
export type GenerationDiffField = z.infer<typeof GenerationDiffFieldSchema>;

export const GenerationDiffSchema = z.object({
  brand_slug: SlugSchema,
  previous_series_id: SlugSchema,
  current_series_id: SlugSchema,
  previous_generation: z.string().min(1),
  current_generation: z.string().min(1),
  changes: z.array(GenerationDiffFieldSchema),
});
export type GenerationDiff = z.infer<typeof GenerationDiffSchema>;

/**
 * 入库/交稿数据包（支持 inbox 目录检查、事务入库与样板种子）。
 */
export const InboxCatalogSubmissionSchema = z.object({
  brands: z.array(BrandSchema),
  rack_series: z.array(RackSeriesSchema),
  rack_models: z.array(RackModelSchema),
  rack_variants: z.array(RackVariantSchema),
  attachments: z.array(AttachmentSchema),
  compatibility_overrides: z.array(CompatibilityOverrideSchema).default([]),
  sources: z.array(SourceRecordSchema).default([]),
});
export type InboxCatalogSubmission = z.infer<typeof InboxCatalogSubmissionSchema>;

/**
 * 导出给前端的语言无关物理真值主包（apps/site/src/data/catalog-core.json）。
 */
export const CatalogCoreBundleSchema = z.object({
  schema_version: z.literal(1),
  generated_at: z.iso.datetime(),
  brands: z.array(BrandSchema),
  rack_series: z.array(RackSeriesSchema),
  rack_models: z.array(RackModelSchema),
  rack_variants: z.array(RackVariantSchema),
  attachments: z.array(AttachmentSchema),
  compatibility_overrides: z.array(CompatibilityOverrideSchema),
  sources: z.array(SourceRecordSchema),
  derived: z.object({
    model_percentiles: z.record(z.string(), ModelPercentilesSchema),
    generation_diffs: z.array(GenerationDiffSchema),
  }),
});
export type CatalogCoreBundle = z.infer<typeof CatalogCoreBundleSchema>;

/**
 * 导出给前端的分语言轻量文案包（apps/site/src/data/i18n-<locale>.json）。
 */
export const I18nBundleSchema = z.object({
  locale: LocaleSchema,
  messages: z.record(z.string(), z.string()),
  source_hashes: z.record(z.string(), z.string()).optional(),
});
export type I18nBundle = z.infer<typeof I18nBundleSchema>;
