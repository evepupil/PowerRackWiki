import * as React from "react";

import { cn } from "./cn";

export type InputProps = React.ComponentProps<"input">;

function Input({ className, type, ...props }: InputProps) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-lg border border-input bg-card px-3 py-1.5 text-sm leading-5 text-foreground transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground not-disabled:hover:border-[color-mix(in_oklch,var(--input),var(--foreground)_35%)] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-40 aria-invalid:border-status-l4-stroke aria-invalid:ring-2 aria-invalid:ring-status-l4-stroke/25 [&[type=number]]:tabular-nums",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
