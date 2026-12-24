import type { AttachmentCategory, StructureType } from "@powerrack/catalog";

import { cn } from "@/components/ui/cn";
import { ProductTile, type ProductImageMetaLike } from "./ProductTile";

export interface ImageStripItem {
  readonly key: string;
  readonly image?: ProductImageMetaLike | null | undefined;
  readonly fallbackSrc?: string | null | undefined;
  readonly fallbackKind?: "rack" | "attachment" | undefined;
  readonly fallbackStructureType?: StructureType | undefined;
  readonly fallbackAttachmentCategory?: AttachmentCategory | undefined;
}

export interface ImageStripProps {
  readonly items: readonly ImageStripItem[];
  readonly className?: string | undefined;
}

/**
 * wiki-tpl 9:4 three-up photo strip (`gap-[2px] rounded-xl overflow-hidden`),
 * shared by CountryCard and Brand cards.
 */
export function ImageStrip({ items, className }: ImageStripProps) {
  const shown = items.slice(0, 3);
  const cols = Math.max(1, shown.length);

  return (
    <div
      className={cn("grid aspect-[9/4] overflow-hidden rounded-xl bg-border/80 ring-1 ring-border/60", className)}
      style={{ gridTemplateColumns: `repeat(${String(cols)}, minmax(0, 1fr))`, gap: "2px" }}
    >
      {shown.length > 0 ? (
        shown.map((item) => (
          <ProductTile
            key={item.key}
            image={item.image}
            fallbackSrc={item.fallbackSrc}
            useThumb
            alt=""
            fit={shown.length === 1 ? "contain" : "card"}
            fallbackKind={item.fallbackKind ?? "rack"}
            fallbackStructureType={item.fallbackStructureType}
            fallbackAttachmentCategory={item.fallbackAttachmentCategory}
            className="h-full"
            imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
          />
        ))
      ) : (
        <ProductTile image={null} alt="" fit="contain" className="h-full" />
      )}
    </div>
  );
}
