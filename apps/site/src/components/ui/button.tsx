import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2Icon } from "lucide-react";
import { Slot } from "radix-ui";

import { cn } from "./cn";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm leading-5 font-medium whitespace-nowrap transition-all duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/40 not-disabled:active:not-aria-[haspopup]:translate-y-px disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 aria-invalid:border-status-l4-stroke aria-invalid:ring-2 aria-invalid:ring-status-l4-stroke/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        brand: "bg-brand text-brand-foreground not-disabled:hover:brightness-92",
        default: "bg-primary text-primary-foreground not-disabled:hover:opacity-90",
        secondary:
          "bg-secondary text-secondary-foreground not-disabled:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_7%)] aria-expanded:bg-secondary",
        outline:
          "border-input bg-card text-foreground not-disabled:hover:border-foreground not-disabled:hover:bg-muted aria-expanded:bg-muted",
        ghost: "text-foreground not-disabled:hover:bg-muted aria-expanded:bg-muted",
        destructive:
          "border-status-l4-stroke/45 bg-status-l4-bg text-status-l4-fg not-disabled:hover:brightness-95 focus-visible:border-status-l4-stroke focus-visible:ring-status-l4-stroke/25",
        link: "text-primary underline-offset-4 not-disabled:hover:underline",
      },
      size: {
        default: "h-9 gap-1.5 px-3.5",
        xs: "h-6 gap-1 rounded-md px-2 text-xs leading-4 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-md px-2.5 text-xs leading-4 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-4 text-sm leading-5",
        pill: "h-9 gap-1.5 rounded-full px-4 text-sm leading-5",
        icon: "size-9",
        "icon-sm": "size-8 rounded-md",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    readonly asChild?: boolean | undefined;
    readonly loading?: boolean | undefined;
  };

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  const isDisabled = Boolean(disabled) || Boolean(loading);

  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "default"}
      data-size={size ?? "default"}
      data-loading={loading ? "" : undefined}
      aria-busy={loading || undefined}
      {...(!asChild && isDisabled ? { disabled: true } : {})}
      {...(asChild && isDisabled ? { "aria-disabled": true } : {})}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {!asChild && loading ? (
        <>
          <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
