"use client";

import { AlertTriangleIcon, ExternalLinkIcon, MinusCircleIcon, HelpCircleIcon } from "lucide-react";
import type { Locale, MissingFieldMeta, MissingReason } from "@powerrack/catalog";

import { Badge, Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui";
import { useTranslator } from "@/lib/i18n-context";

import { getCatalogCopy, getMissingReasonKey } from "./catalog-copy";

export interface MissingTriStateBadgeProps {
  readonly locale: Locale;
  readonly reason: MissingReason;
  readonly meta?: MissingFieldMeta | undefined;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function MissingTriStateBadge({ locale, reason, meta }: MissingTriStateBadgeProps) {
  const translator = useTranslator();
  const copy = getCatalogCopy(locale);
  const label = translator.t(getMissingReasonKey(reason));

  if (reason === "conflicting") {
    const conflicts = meta?.conflict_sources ?? [];
    return (
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className="inline-flex items-center">
            <Badge variant="warn" className="cursor-pointer hover:brightness-95">
              <AlertTriangleIcon className="size-3" aria-hidden="true" />
              <span>{label}</span>
            </Badge>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[280px] p-3.5 text-xs leading-4">
          <PopoverHeader>
            <PopoverTitle className="text-xs font-semibold text-status-warn-fg">
              {copy.source.conflictHeading}
            </PopoverTitle>
          </PopoverHeader>
          <p className="mt-1.5 text-muted-foreground">{meta?.note ?? copy.source.conflictHint}</p>
          {conflicts.length > 0 ? (
            <ul className="mt-2.5 space-y-2 border-t border-border pt-2.5">
              {conflicts.map((src, idx) => (
                <li key={`${src.url}-${String(idx)}`} className="rounded-md border border-border bg-secondary/40 p-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono font-medium text-foreground">{extractDomain(src.url)}</span>
                    <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                      {translator.formatDate(src.checked_at)}
                    </span>
                  </div>
                  {src.excerpt !== undefined ? <p className="mt-1 text-foreground">{src.excerpt}</p> : null}
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-foreground underline underline-offset-2"
                  >
                    <span>{copy.source.openSource}</span>
                    <ExternalLinkIcon className="size-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </PopoverContent>
      </Popover>
    );
  }

  if (reason === "not_applicable") {
    return (
      <Badge variant="muted" className="font-normal">
        <MinusCircleIcon className="size-3" aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="font-normal text-muted-foreground">
      <HelpCircleIcon className="size-3" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
