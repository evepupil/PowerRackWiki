import Link from "next/link";

import { cn } from "@/components/ui/cn";
import { ImageStrip, type ImageStripItem } from "./ImageStrip";

export interface CountryCardProps {
  readonly href: string;
  readonly name: string;
  /** Concise summary line, e.g. '52 racks · Rogue, REP, Titan' */
  readonly summaryLine: string;
  readonly showcase: readonly ImageStripItem[];
  readonly className?: string | undefined;
}

/**
 * wiki-tpl country entry card: 3-photo ImageStrip + country name + 'N racks · Brand 1, Brand 2'.
 */
export function CountryCard({ href, name, summaryLine, showcase, className }: CountryCardProps) {
  return (
    <article className={cn("group relative", className)}>
      <ImageStrip items={showcase} />
      <h3 className="mt-3 text-[15px] leading-5 font-medium text-foreground">
        <Link href={href} className="after:absolute after:inset-0 after:rounded-xl">
          {name}
        </Link>
      </h3>
      <p className="truncate text-sm leading-5 text-muted-foreground">{summaryLine}</p>
    </article>
  );
}
