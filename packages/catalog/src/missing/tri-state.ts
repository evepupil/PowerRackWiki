import { z } from "zod";

export const MISSING_REASONS = ["undisclosed", "conflicting", "not_applicable"] as const;
export type MissingReason = (typeof MISSING_REASONS)[number];

export const CONFIDENCE_LEVELS = ["official_spec", "caliper_measured", "community_verified", "estimated"] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

export const SOURCE_KINDS = ["official", "caliper", "retailer", "community"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export const MissingReasonSchema = z.enum(MISSING_REASONS);
export const ConfidenceLevelSchema = z.enum(CONFIDENCE_LEVELS);
export const SourceKindSchema = z.enum(SOURCE_KINDS);

export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format");

export const HttpsUrlSchema = z.url().refine((value) => value.startsWith("https://"), "URL must start with https://");

export const SourceEvidenceSchema = z.object({
  url: HttpsUrlSchema,
  kind: SourceKindSchema,
  checked_at: IsoDateSchema,
  excerpt: z.string().min(1).optional(),
  confidence: ConfidenceLevelSchema.optional(),
});
export type SourceEvidence = z.infer<typeof SourceEvidenceSchema>;

export const MissingFieldMetaSchema = z
  .object({
    reason: MissingReasonSchema,
    note: z.string().min(1).optional(),
    conflict_sources: z.array(SourceEvidenceSchema).optional(),
  })
  .superRefine((meta, ctx) => {
    if (meta.reason === "conflicting" && (meta.conflict_sources === undefined || meta.conflict_sources.length < 2)) {
      ctx.addIssue({
        code: "custom",
        path: ["conflict_sources"],
        message: "Conflicting missing state requires at least two conflict_sources entries",
      });
    }
  });
export type MissingFieldMeta = z.infer<typeof MissingFieldMetaSchema>;

export interface PresentFieldValue<T> {
  readonly status: "present";
  readonly value: T;
  readonly raw_text?: string;
  readonly confidence: ConfidenceLevel;
  readonly source: SourceEvidence;
}

export interface MissingFieldValue {
  readonly status: "missing";
  readonly reason: MissingReason;
  readonly note?: string;
  readonly conflict_sources?: readonly SourceEvidence[];
}

export type TriStateField<T> = PresentFieldValue<T> | MissingFieldValue;

/**
 * 来源优先级：official > caliper > retailer > community（数值越大优先级越高）。
 */
const SOURCE_KIND_PRIORITY: Record<SourceKind, number> = {
  official: 4,
  caliper: 3,
  retailer: 2,
  community: 1,
};

export function getSourcePriority(kind: SourceKind): number {
  return SOURCE_KIND_PRIORITY[kind];
}

export function compareSourcePriority(left: SourceKind, right: SourceKind): number {
  return getSourcePriority(right) - getSourcePriority(left);
}

export function pickHighestPrioritySource(sources: readonly SourceEvidence[]): SourceEvidence | undefined {
  if (sources.length === 0) {
    return undefined;
  }
  const sorted = [...sources].sort((a, b) => {
    const priorityDiff = compareSourcePriority(a.kind, b.kind);
    if (priorityDiff !== 0) {
      return priorityDiff;
    }
    return b.checked_at.localeCompare(a.checked_at);
  });
  return sorted[0];
}

export function presentField<T>(
  value: T,
  confidence: ConfidenceLevel,
  source: SourceEvidence,
  rawText?: string,
): PresentFieldValue<T> {
  if (rawText !== undefined) {
    return { status: "present", value, raw_text: rawText, confidence, source };
  }
  return { status: "present", value, confidence, source };
}

export function missingField(
  reason: MissingReason,
  options?: {
    readonly note?: string;
    readonly conflict_sources?: readonly SourceEvidence[];
  },
): MissingFieldValue {
  if (reason === "conflicting" && (options?.conflict_sources === undefined || options.conflict_sources.length < 2)) {
    throw new Error("Conflicting missing field requires at least two conflict_sources");
  }
  const result: {
    status: "missing";
    reason: MissingReason;
    note?: string;
    conflict_sources?: readonly SourceEvidence[];
  } = {
    status: "missing",
    reason,
  };
  if (options?.note !== undefined) {
    result.note = options.note;
  }
  if (options?.conflict_sources !== undefined) {
    result.conflict_sources = options.conflict_sources;
  }
  return result;
}

export function isPresentField<T>(field: TriStateField<T>): field is PresentFieldValue<T> {
  return field.status === "present";
}

export function isMissingField<T>(field: TriStateField<T>): field is MissingFieldValue {
  return field.status === "missing";
}
