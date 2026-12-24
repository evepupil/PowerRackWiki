import { z } from "zod";
import { RegionSchema, UnitSystemSchema } from "../i18n/locales.js";
import { HttpsUrlSchema, IsoDateSchema } from "../missing/tri-state.js";

export const SlugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case");

export const INGEST_MODES = ["shopify_json", "shopify_plus_page", "manual_verified"] as const;
export type IngestMode = (typeof INGEST_MODES)[number];
export const IngestModeSchema = z.enum(INGEST_MODES);

export const COUNTRY_CODES = [
  "US",
  "CA",
  "DE",
  "SE",
  "GB",
  "CN",
  "AU",
  "JP",
  "FR",
  "ES",
  "IT",
  "NL",
  "PL",
  "TW",
] as const;
export type CountryCode = (typeof COUNTRY_CODES)[number];
export const CountryCodeSchema = z.enum(COUNTRY_CODES);

export const CURRENCY_CODES = ["USD", "EUR", "GBP", "JPY", "CAD", "AUD"] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];
export const CurrencyCodeSchema = z.enum(CURRENCY_CODES);

export const BrandSchema = z.object({
  slug: SlugSchema,
  name: z.string().min(1).max(120),
  country_code: CountryCodeSchema,
  regions: z.array(RegionSchema).min(1),
  default_unit_system: UnitSystemSchema,
  ingest_mode: IngestModeSchema,
  website_url: HttpsUrlSchema,
  has_affiliate: z.boolean(),
  affiliate_note: z.string().min(1).optional(),
  summary: z.string().min(1).optional(),
  last_verified_at: IsoDateSchema,
});

export type Brand = z.infer<typeof BrandSchema>;
