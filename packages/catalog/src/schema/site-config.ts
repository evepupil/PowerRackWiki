import { z } from "zod";
import { LocaleSchema, RegionSchema, UnitSystemSchema } from "../i18n/locales.js";
import { HttpsUrlSchema } from "../missing/tri-state.js";
import { CountryCodeSchema, IngestModeSchema, SlugSchema } from "./brand.js";

export const SiteConfigSchema = z.object({
  siteName: z.string().min(1),
  siteUrl: HttpsUrlSchema,
  workerName: z.string().min(1),
  defaultLocale: LocaleSchema,
  locales: z.array(LocaleSchema).min(1),
  defaultUnitSystem: UnitSystemSchema,
  brandColors: z.object({
    light: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    dark: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }),
  staleSpecThresholdDays: z.number().int().positive(),
  stalePriceThresholdDays: z.number().int().positive(),
  contactEmail: z.email().optional(),
  turnstileSiteKey: z.string().optional(),
  gaMeasurementId: z.string().optional(),
});
export type SiteConfig = z.infer<typeof SiteConfigSchema>;

export const BrandSourceEntrySchema = z.object({
  slug: SlugSchema,
  name: z.string().min(1),
  country_code: CountryCodeSchema,
  regions: z.array(RegionSchema).min(1),
  default_unit_system: UnitSystemSchema,
  ingest_mode: IngestModeSchema,
  website_url: HttpsUrlSchema,
  shopify_domain: z.string().min(1).optional(),
  alias_domains: z.array(z.string().min(1)).optional(),
  product_keywords: z.array(z.string().min(1)).optional(),
  has_affiliate: z.boolean(),
  notes: z.string().min(1).optional(),
});
export type BrandSourceEntry = z.infer<typeof BrandSourceEntrySchema>;
export const BrandsSourcesConfigSchema = z.array(BrandSourceEntrySchema).min(1);

export const RetailerEntrySchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  regions: z.array(RegionSchema).min(1),
  domains: z.array(z.string().min(1)),
  priority: z.number().int().positive(),
  affiliate_param_name: z.string().min(1),
  affiliate_tag: z.string(),
  affiliate_url_template: z.string().min(1).optional(),
  brand_slugs: z.array(SlugSchema).optional(),
  disclosure_label: z.string().min(1).optional(),
});
export type RetailerEntry = z.infer<typeof RetailerEntrySchema>;
export const RetailersConfigSchema = z.array(RetailerEntrySchema).min(1);

export const CuratedVsEntrySchema = z.object({
  pair_slug: SlugSchema,
  entity_type: z.enum(["rack_model", "attachment"]),
  left_slug: SlugSchema,
  right_slug: SlugSchema,
  title: z.string().min(1),
  highlight_reason: z.string().min(1),
  priority: z.number().int().positive(),
});
export type CuratedVsEntry = z.infer<typeof CuratedVsEntrySchema>;
export const CuratedVsConfigSchema = z.array(CuratedVsEntrySchema);

export const GuideSectionSchema = z.object({
  heading: z.string().min(1),
  body: z.string().min(1),
});

export const GuideEntrySchema = z.object({
  slug: SlugSchema,
  title: z.string().min(1),
  summary: z.string().min(1),
  target_intent: z.string().min(1),
  related_rack_slugs: z.array(SlugSchema),
  related_attachment_slugs: z.array(SlugSchema),
  sections: z.array(GuideSectionSchema).min(1),
});
export type GuideEntry = z.infer<typeof GuideEntrySchema>;
export const GuidesConfigSchema = z.array(GuideEntrySchema);

export const GlossaryEntrySchema = z.object({
  term_id: SlugSchema,
  term: z.string().min(1),
  short_definition: z.string().min(1),
  engineering_detail: z.string().min(1),
  example_metric: z.string().min(1).optional(),
  example_imperial: z.string().min(1).optional(),
});
export type GlossaryEntry = z.infer<typeof GlossaryEntrySchema>;
export const GlossaryConfigSchema = z.array(GlossaryEntrySchema);
