"use client";

import { ExternalLinkIcon } from "lucide-react";
import type { ConfidenceLevel, Locale } from "@powerrack/catalog";

import { Badge, Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui";
import { useTranslator } from "@/lib/i18n-context";

import { getCatalogCopy, getConfidenceBadgeVariant } from "./catalog-copy";

export interface SourceFootnotePopoverProps {
  readonly locale: Locale;
  readonly sourceUrl: string;
  readonly confidence: ConfidenceLevel;
  readonly verifiedAt: string;
  readonly indexLabel?: string | number | undefined;
  readonly excerpt?: string | undefined;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function SourceFootnotePopover({
  locale,
  sourceUrl,
  confidence,
  verifiedAt,
  indexLabel = "i",
  excerpt,
}: SourceFootnotePopoverProps) {
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const domain = extractDomain(sourceUrl);
  const confidenceLabel = translator.t(`confidence.${confidence}`);
  const formattedDate = translator.formatDate(verifiedAt);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={copy.source.triggerAria}
          className="ml-1.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] leading-none font-semibold text-muted-foreground transition-colors hover:bg-foreground hover:text-background"
        >
          {String(indexLabel)}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[280px] p-3.5 text-xs leading-4">
        <PopoverHeader className="gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle className="truncate font-mono text-xs font-semibold text-foreground">{domain}</PopoverTitle>
            <Badge variant={getConfidenceBadgeVariant(confidence)} className="px-2 py-0 text-[11px]">
              {confidenceLabel}
            </Badge>
          </div>
        </PopoverHeader>

        <dl className="mt-2.5 space-y-1.5 border-t border-border pt-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">{copy.source.verifiedDate}</dt>
            <dd className="font-medium text-foreground tabular-nums">{formattedDate}</dd>
          </div>
          {excerpt !== undefined && excerpt.trim().length > 0 ? (
            <div className="pt-1">
              <dt className="text-muted-foreground">{copy.source.excerpt}</dt>
              <dd className="mt-0.5 text-foreground">{excerpt}</dd>
            </div>
          ) : null}
        </dl>

        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-secondary/60 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-secondary"
        >
          <span>{copy.source.openSource}</span>
          <ExternalLinkIcon className="size-3" aria-hidden="true" />
        </a>
      </PopoverContent>
    </Popover>
  );
}
