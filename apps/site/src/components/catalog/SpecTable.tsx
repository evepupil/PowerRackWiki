"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CheckIcon, ChevronDownIcon, PlusIcon, ShareIcon } from "lucide-react";
import type {
  Attachment,
  ConfidenceLevel,
  Locale,
  MissingFieldMeta,
  MissingReason,
  RackModel,
  RackSeries,
  SourceRecord,
} from "@powerrack/catalog";

import { Badge, cn } from "@/components/ui";
import { useUnits } from "@/lib/unit-context";

import { getCatalogCopy } from "./catalog-copy";
import { MissingTriStateBadge } from "./MissingTriStateBadge";
import { SourceFootnotePopover } from "./SourceFootnotePopover";

interface SpecRowItem {
  readonly key: string;
  readonly label: string;
  readonly value: ReactNode;
  readonly sourceUrl?: string | undefined;
  readonly confidence?: ConfidenceLevel | undefined;
  readonly verifiedAt?: string | undefined;
  readonly excerpt?: string | undefined;
}

interface SpecGroup {
  readonly title: string;
  readonly rows: readonly SpecRowItem[];
}

export interface RackSpecTableProps {
  readonly locale: Locale;
  readonly model: RackModel;
  readonly series: RackSeries;
  readonly sources?: readonly SourceRecord[] | undefined;
}

export interface AttachmentSpecTableProps {
  readonly locale: Locale;
  readonly attachment: Attachment;
  readonly sources?: readonly SourceRecord[] | undefined;
}

export interface DetailActionBarProps {
  readonly locale: Locale;
  readonly compareHref?: string | undefined;
  readonly compareLabel?: string | undefined;
}

const ACTION_COPY: Record<Locale, { readonly share: string; readonly copied: string; readonly compare: string }> = {
  en: { share: "Share", copied: "Copied", compare: "Compare" },
  de: { share: "Teilen", copied: "Kopiert", compare: "Vergleichen" },
  fr: { share: "Partager", copied: "Copié", compare: "Comparer" },
  es: { share: "Compartir", copied: "Copiado", compare: "Comparar" },
  ja: { share: "共有", copied: "コピー済", compare: "比較" },
  zh: { share: "分享", copied: "已复制", compare: "对比" },
};

/**
 * Title-row right-side Share (copy URL) + Compare action buttons matching grinderwiki product-desktop.png.
 */
export function DetailActionBar({ locale, compareHref, compareLabel }: DetailActionBarProps) {
  const [copied, setCopied] = useState(false);
  const copy = ACTION_COPY[locale];

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(url);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
      <button
        type="button"
        onClick={() => void handleShare()}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-foreground underline-offset-4 transition-colors hover:bg-secondary"
      >
        {copied ? (
          <CheckIcon className="size-4" strokeWidth={2} aria-hidden="true" />
        ) : (
          <ShareIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span className="underline">{copied ? copy.copied : copy.share}</span>
      </button>

      {compareHref ? (
        <Link
          href={compareHref}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-foreground underline-offset-4 transition-colors hover:bg-secondary"
        >
          <PlusIcon className="size-4" strokeWidth={2} aria-hidden="true" />
          <span className="underline">{compareLabel ?? copy.compare}</span>
        </Link>
      ) : null}
    </div>
  );
}

function findFieldSource(
  sources: readonly SourceRecord[] | undefined,
  fieldNames: readonly string[],
): SourceRecord | undefined {
  if (sources === undefined || sources.length === 0) {
    return undefined;
  }
  for (const name of fieldNames) {
    const found = sources.find((s) => s.field_name === name);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

function renderMissingOrValue(
  locale: Locale,
  value: ReactNode | null,
  missingMeta: MissingFieldMeta | undefined,
  fallbackReason: MissingReason = "undisclosed",
): ReactNode {
  if (value !== null) {
    return value;
  }
  return <MissingTriStateBadge locale={locale} reason={missingMeta?.reason ?? fallbackReason} meta={missingMeta} />;
}

/**
 * Clean 2-column grouped specification table matching wiki-tpl & grinderwiki:
 * - Subtle hairline dividers between rows and groups
 * - Numbered source footnote popovers inline with labels
 * - Responsive mobile collapsible groups (all content kept in DOM for SEO)
 */
function SpecGroupsSection({ locale, groups }: { readonly locale: Locale; readonly groups: readonly SpecGroup[] }) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    groups.forEach((g, idx) => {
      init[g.title] = idx === 0;
    });
    return init;
  });

  const numberedGroups = groups.reduce<{
    readonly counter: number;
    readonly items: readonly {
      readonly title: string;
      readonly rows: readonly (SpecRowItem & { readonly footnoteIndex: number | undefined })[];
    }[];
  }>(
    (acc, group) => {
      let nextCounter = acc.counter;
      const mappedRows = group.rows.map((row) => {
        const hasSource = row.sourceUrl !== undefined && row.confidence !== undefined && row.verifiedAt !== undefined;
        if (hasSource) {
          nextCounter += 1;
          return { ...row, footnoteIndex: nextCounter };
        }
        return { ...row, footnoteIndex: undefined };
      });
      return {
        counter: nextCounter,
        items: [...acc.items, { title: group.title, rows: mappedRows }],
      };
    },
    { counter: 0, items: [] },
  ).items;

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !(prev[title] ?? false) }));
  };

  return (
    <div className="divide-y divide-border rounded-2xl border border-border bg-card">
      {numberedGroups.map((group) => {
        const isOpenMobile = openGroups[group.title] ?? false;
        return (
          <section key={group.title} className="px-4 py-4 sm:px-6 sm:py-6">
            <button
              type="button"
              onClick={() => toggleGroup(group.title)}
              aria-expanded={isOpenMobile}
              className="flex w-full items-center justify-between gap-3 text-left sm:pointer-events-none"
            >
              <h3 className="font-heading text-base leading-6 font-semibold text-foreground sm:text-lg">
                {group.title}
              </h3>
              <ChevronDownIcon
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform duration-200 sm:hidden",
                  isOpenMobile && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>

            <dl
              className={cn(
                "mt-3 grid grid-cols-1 gap-x-8 sm:mt-4 sm:grid",
                group.rows.length > 2 ? "sm:grid-cols-2" : "sm:grid-cols-2",
                !isOpenMobile && "hidden sm:grid",
              )}
            >
              {group.rows.map((row) => {
                const hasSource =
                  row.sourceUrl !== undefined && row.confidence !== undefined && row.verifiedAt !== undefined;
                return (
                  <div
                    key={row.key}
                    className="flex items-baseline justify-between gap-4 border-b border-border/70 py-3 last:border-b-0 sm:last:border-b"
                  >
                    <dt className="flex min-w-0 items-center text-sm text-muted-foreground">
                      <span>{row.label}</span>
                      {hasSource &&
                      row.sourceUrl !== undefined &&
                      row.confidence !== undefined &&
                      row.verifiedAt !== undefined ? (
                        <SourceFootnotePopover
                          locale={locale}
                          sourceUrl={row.sourceUrl}
                          confidence={row.confidence}
                          verifiedAt={row.verifiedAt}
                          indexLabel={row.footnoteIndex}
                          excerpt={row.excerpt}
                        />
                      ) : null}
                    </dt>
                    <dd className="shrink-0 text-right text-sm font-medium text-foreground tabular-nums">
                      {row.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}
    </div>
  );
}

export function RackSpecTable({ locale, model, series, sources }: RackSpecTableProps) {
  const units = useUnits();
  const copy = getCatalogCopy(locale);
  const missing = model.missing_fields ?? {};

  const resolveSrc = (
    fields: readonly string[],
    fallback: { url: string; confidence: ConfidenceLevel; date: string },
  ) => {
    const matched = findFieldSource(sources, fields);
    if (matched !== undefined) {
      return {
        sourceUrl: matched.source_url,
        confidence: matched.confidence,
        verifiedAt: matched.checked_at,
        excerpt: matched.excerpt ?? matched.raw_value,
      };
    }
    return {
      sourceUrl: fallback.url,
      confidence: fallback.confidence,
      verifiedAt: fallback.date,
    };
  };

  const seriesFallback = { url: series.source_url, confidence: series.confidence, date: series.last_verified_at };
  const modelFallback = { url: model.source_url, confidence: model.confidence, date: model.last_verified_at };

  const groups: SpecGroup[] = [
    {
      title: copy.spec.groupPhysical,
      rows: [
        {
          key: "tube_cross_section",
          label: copy.spec.tubeCrossSection,
          value: (
            <span className="font-mono text-[13px]">
              {units.formatTube(series.tube_front_mm, series.tube_side_mm, series.tube_width_nominal)}
            </span>
          ),
          ...resolveSrc(["tube_front_mm", "tube_side_mm", "tube_size_mm"], seriesFallback),
        },
        {
          key: "hole_diameter",
          label: copy.spec.holeDiameter,
          value: (
            <span className="font-mono text-[13px]">
              {units.isMetric
                ? units.formatHole(series.hole_diameter_mm)
                : `${units.formatHole(series.hole_diameter_mm)} (${String(series.hole_diameter_mm)} mm)`}
            </span>
          ),
          ...resolveSrc(["hole_diameter_mm"], seriesFallback),
        },
        {
          key: "hole_clearance",
          label: copy.spec.holeClearance,
          value: <span className="font-mono text-[13px]">+{series.hole_clearance_mm.toFixed(2)} mm</span>,
          ...resolveSrc(["hole_clearance_mm"], seriesFallback),
        },
        {
          key: "hole_spacing_main",
          label: copy.spec.holeSpacingMain,
          value: (
            <span className="font-mono text-[13px]">
              {units.isMetric
                ? units.formatHoleSpacing(series.hole_spacing_main_mm, null)
                : `${units.formatHoleSpacing(series.hole_spacing_main_mm, null)} (${String(series.hole_spacing_main_mm)} mm)`}
            </span>
          ),
          ...resolveSrc(["hole_spacing_main_mm"], seriesFallback),
        },
        {
          key: "hole_spacing_bench",
          label: copy.spec.holeSpacingBench,
          value:
            series.hole_spacing_bench_mm !== null ? (
              <span className="font-mono text-[13px]">
                {units.isMetric
                  ? units.formatLength(series.hole_spacing_bench_mm)
                  : `${units.formatLength(series.hole_spacing_bench_mm)} (${String(series.hole_spacing_bench_mm)} mm)`}
              </span>
            ) : (
              <span className="text-muted-foreground">{copy.spec.uniformSpacing}</span>
            ),
          ...resolveSrc(["hole_spacing_bench_mm"], seriesFallback),
        },
        {
          key: "hole_faces",
          label: copy.spec.holeFaces,
          value: series.hole_faces === 4 ? copy.common.fourSidedHoles : copy.common.twoSidedHoles,
          ...resolveSrc(["hole_faces"], seriesFallback),
        },
        {
          key: "keyhole_slots",
          label: copy.spec.keyholeSlots,
          value:
            series.has_keyhole_slots && series.keyhole_pin_mm !== null ? (
              <span className="font-mono text-[13px]">
                {copy.common.yes} ({units.formatHole(series.keyhole_pin_mm)})
              </span>
            ) : (
              <span className="text-muted-foreground">{copy.common.no}</span>
            ),
          ...resolveSrc(["has_keyhole_slots", "keyhole_pin_mm"], seriesFallback),
        },
        {
          key: "steel_gauge",
          label: copy.spec.steelGauge,
          value: renderMissingOrValue(
            locale,
            series.steel_gauge !== undefined
              ? `${series.steel_gauge}${series.wall_thickness_mm !== undefined && !series.steel_gauge.toLowerCase().includes(`${String(series.wall_thickness_mm)}mm`) && !series.steel_gauge.toLowerCase().includes(`${series.wall_thickness_mm.toFixed(1)}mm`) ? ` (${String(series.wall_thickness_mm)} mm)` : ""}`
              : series.wall_thickness_mm !== undefined
                ? `${String(series.wall_thickness_mm)} mm`
                : null,
            missing["steel_gauge"],
          ),
          ...resolveSrc(["steel_gauge", "wall_thickness_mm"], seriesFallback),
        },
        {
          key: "hardware_bolt",
          label: copy.spec.hardwareBolt,
          value: renderMissingOrValue(locale, series.hardware_bolt_nominal ?? null, missing["hardware_bolt_nominal"]),
        },
      ],
    },
    {
      title: copy.spec.groupStructure,
      rows: [
        {
          key: "structure_type",
          label: copy.spec.structureType,
          value: copy.structureTypes[model.structure_type],
          ...resolveSrc(["structure_type"], modelFallback),
        },
        {
          key: "inside_width",
          label: copy.spec.insideWidth,
          value: renderMissingOrValue(
            locale,
            model.inside_width_mm !== null ? units.formatLength(model.inside_width_mm) : null,
            missing["inside_width_mm"],
          ),
          ...resolveSrc(["inside_width_mm"], modelFallback),
        },
        {
          key: "outside_width",
          label: copy.spec.outsideWidth,
          value: renderMissingOrValue(
            locale,
            model.outside_width_mm !== null ? units.formatLength(model.outside_width_mm) : null,
            missing["outside_width_mm"],
          ),
          ...resolveSrc(["outside_width_mm"], modelFallback),
        },
        {
          key: "release_year",
          label: copy.spec.releaseYear,
          value: renderMissingOrValue(
            locale,
            model.release_year !== undefined && model.release_year !== null ? String(model.release_year) : null,
            missing["release_year"],
          ),
        },
      ],
    },
    {
      title: copy.spec.groupLoadSafety,
      rows: [
        {
          key: "weight_capacity",
          label: copy.spec.weightCapacity,
          value: renderMissingOrValue(
            locale,
            model.weight_capacity_kg !== null ? units.formatWeight(model.weight_capacity_kg) : null,
            missing["weight_capacity_kg"],
          ),
          ...resolveSrc(["weight_capacity_kg"], modelFallback),
        },
        {
          key: "anchor_required",
          label: copy.spec.anchorRequired,
          value: model.anchor_required ? (
            <Badge variant="warn">{copy.common.anchorRequired}</Badge>
          ) : (
            <span>{copy.common.freeStanding}</span>
          ),
          ...resolveSrc(["anchor_required"], modelFallback),
        },
      ],
    },
    {
      title: copy.spec.groupCompatibility,
      rows: [
        {
          key: "bottom_gusset",
          label: copy.spec.bottomGusset,
          value: model.has_bottom_gusset ? (
            <Badge variant="warn">
              {copy.spec.blockedBottomHoles}: {String(model.gusset_blocked_holes)}
            </Badge>
          ) : (
            <span className="text-muted-foreground">{copy.spec.noneBlocked}</span>
          ),
          ...resolveSrc(["has_bottom_gusset", "gusset_blocked_holes"], modelFallback),
        },
        {
          key: "proprietary_frame",
          label: copy.spec.proprietaryFrame,
          value: model.is_proprietary_frame ? (
            <Badge variant="l4">{copy.common.proprietaryFrame}</Badge>
          ) : (
            <span>{copy.common.yes}</span>
          ),
        },
      ],
    },
  ];

  return <SpecGroupsSection locale={locale} groups={groups} />;
}

export function AttachmentSpecTable({ locale, attachment, sources }: AttachmentSpecTableProps) {
  const units = useUnits();
  const copy = getCatalogCopy(locale);
  const missing = attachment.missing_fields ?? {};

  const fallback = {
    url: attachment.source_url,
    confidence: attachment.confidence,
    date: attachment.last_verified_at,
  };

  const resolveSrc = (fields: readonly string[]) => {
    const matched = findFieldSource(sources, fields);
    if (matched !== undefined) {
      return {
        sourceUrl: matched.source_url,
        confidence: matched.confidence,
        verifiedAt: matched.checked_at,
        excerpt: matched.excerpt ?? matched.raw_value,
      };
    }
    return {
      sourceUrl: fallback.url,
      confidence: fallback.confidence,
      verifiedAt: fallback.date,
    };
  };

  const groups: SpecGroup[] = [
    {
      title: copy.spec.groupPhysical,
      rows: [
        {
          key: "category",
          label: copy.spec.category,
          value: copy.attachmentCategories[attachment.category],
        },
        {
          key: "mount_type",
          label: copy.spec.mountType,
          value: copy.mountTypes[attachment.mount_type],
          ...resolveSrc(["mount_type"]),
        },
        {
          key: "target_upright",
          label: copy.spec.targetUpright,
          value: renderMissingOrValue(
            locale,
            attachment.target_tube_front_mm !== null && attachment.target_tube_side_mm !== null ? (
              <span className="font-mono text-[13px]">
                {units.formatTube(
                  attachment.target_tube_front_mm,
                  attachment.target_tube_side_mm,
                  attachment.target_tube_nominal,
                )}
              </span>
            ) : null,
            missing["target_tube_front_mm"],
            attachment.mount_type === "pin_only" ? "not_applicable" : "undisclosed",
          ),
          ...resolveSrc(["target_tube_front_mm", "target_tube_side_mm"]),
        },
        {
          key: "pin_diameter",
          label: copy.spec.pinDiameter,
          value: renderMissingOrValue(
            locale,
            attachment.pin_diameter_mm !== null ? (
              <span className="font-mono text-[13px]">
                {units.isMetric
                  ? units.formatHole(attachment.pin_diameter_mm)
                  : `${units.formatHole(attachment.pin_diameter_mm)} (${String(attachment.pin_diameter_mm)} mm)`}
              </span>
            ) : null,
            missing["pin_diameter_mm"],
            attachment.pin_count === 0 ? "not_applicable" : "undisclosed",
          ),
          ...resolveSrc(["pin_diameter_mm"]),
        },
        {
          key: "pin_count",
          label: copy.spec.pinCount,
          value: String(attachment.pin_count),
          ...resolveSrc(["pin_count"]),
        },
        {
          key: "pin_center_span",
          label: copy.spec.pinCenterSpan,
          value: renderMissingOrValue(
            locale,
            attachment.pin_center_span_mm !== null ? (
              <span className="font-mono text-[13px]">
                {units.isMetric
                  ? units.formatLength(attachment.pin_center_span_mm)
                  : `${units.formatLength(attachment.pin_center_span_mm)} (${String(attachment.pin_center_span_mm)} mm)`}
              </span>
            ) : null,
            missing["pin_center_span_mm"],
            attachment.pin_count < 2 ? "not_applicable" : "undisclosed",
          ),
          ...resolveSrc(["pin_center_span_mm"]),
        },
        {
          key: "target_inside_width",
          label: copy.spec.targetInsideWidth,
          value: renderMissingOrValue(
            locale,
            attachment.target_inside_width_mm !== null ? units.formatLength(attachment.target_inside_width_mm) : null,
            missing["target_inside_width_mm"],
            attachment.mount_type !== "span_crossmember" ? "not_applicable" : "undisclosed",
          ),
        },
      ],
    },
    {
      title: copy.spec.groupLoadSafety,
      rows: [
        {
          key: "weight_capacity",
          label: copy.spec.weightCapacity,
          value: renderMissingOrValue(
            locale,
            attachment.weight_capacity_kg !== null ? units.formatWeight(attachment.weight_capacity_kg) : null,
            missing["weight_capacity_kg"],
          ),
          ...resolveSrc(["weight_capacity_kg"]),
        },
        {
          key: "safety_critical",
          label: copy.spec.safetyCritical,
          value: attachment.is_safety_critical ? (
            <Badge variant="warn">{copy.common.yes}</Badge>
          ) : (
            <span className="text-muted-foreground">{copy.common.no}</span>
          ),
        },
        {
          key: "uhmw_lined",
          label: copy.spec.uhmwLined,
          value: attachment.uhmw_lined ? (
            <span>{copy.common.yes}</span>
          ) : (
            <span className="text-muted-foreground">{copy.common.no}</span>
          ),
        },
        {
          key: "requires_4_sided",
          label: copy.spec.requires4Sided,
          value: attachment.requires_4_sided_holes ? copy.common.yes : copy.common.no,
        },
        {
          key: "single_pin_downgrade",
          label: copy.spec.singlePinDowngrade,
          value: attachment.downgrade_single_pin_ok ? copy.common.yes : copy.common.no,
        },
        {
          key: "regions",
          label: copy.spec.availableRegions,
          value: <span className="font-mono text-xs">{attachment.regions.join(" · ")}</span>,
        },
      ],
    },
  ];

  return <SpecGroupsSection locale={locale} groups={groups} />;
}
