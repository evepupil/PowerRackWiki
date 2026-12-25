import { z } from "zod";
import { LOCALES, REGIONS, UNIT_SYSTEMS } from "./locale-constants";

export * from "./locale-constants";

export const LocaleSchema = z.enum(LOCALES);
export const UnitSystemSchema = z.enum(UNIT_SYSTEMS);
export const RegionSchema = z.enum(REGIONS);
