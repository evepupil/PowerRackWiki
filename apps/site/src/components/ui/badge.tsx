import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "./cn";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap transition-colors [&>svg]:pointer-events-none [&>svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        brand: "border-transparent bg-brand text-brand-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "border-border bg-card text-foreground",
        muted: "border-border bg-muted text-muted-foreground",
        /* 四级兼容与空间体检语义徽章（配合 CheckCircle2 / AlertTriangle / Wrench / XCircle 双编码） */
        l1: "border-status-l1-stroke/50 bg-status-l1-bg text-status-l1-fg",
        safe: "border-status-l1-stroke/50 bg-status-l1-bg text-status-l1-fg",
        l2: "border-dashed border-status-l2-stroke/70 bg-status-l2-bg text-status-l2-fg",
        warn: "border-dashed border-status-l2-stroke/70 bg-status-l2-bg text-status-l2-fg",
        l3: "border-dashed border-status-l3-stroke/70 bg-status-l3-bg text-status-l3-fg",
        adapter: "border-dashed border-status-l3-stroke/70 bg-status-l3-bg text-status-l3-fg",
        l4: "border-status-l4-stroke/60 bg-status-l4-bg text-status-l4-fg",
        danger: "border-status-l4-stroke/60 bg-status-l4-bg text-status-l4-fg",
        dimension: "border-dimension-stroke/50 bg-dimension-bg text-dimension-fg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type BadgeProps = React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    readonly asChild?: boolean | undefined;
  };

function Badge({ className, variant = "default", asChild = false, ...props }: BadgeProps) {
  const Comp = asChild ? Slot.Root : "span";

  return (
    <Comp
      data-slot="badge"
      data-variant={variant ?? "default"}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
