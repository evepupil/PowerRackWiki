"use client";

import * as React from "react";

import { cn } from "./cn";

export interface SegmentedControlOption<T extends string = string> {
  readonly value: T;
  readonly label: React.ReactNode;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
}

export interface SegmentedControlProps<T extends string = string> {
  readonly value: T;
  readonly onValueChange: (next: T) => void;
  readonly options: readonly SegmentedControlOption<T>[];
  readonly ariaLabel: string;
  readonly size?: "sm" | "default" | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly stackOnMobile?: boolean | undefined;
  readonly className?: string | undefined;
}

function SegmentedControl<T extends string = string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  size = "default",
  fullWidth = false,
  stackOnMobile = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-slot="segmented-control"
      data-size={size}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border border-input bg-secondary p-0.5 tabular-nums select-none",
        size === "sm" ? "h-8 text-xs leading-4" : "h-9 text-xs leading-4 sm:text-sm sm:leading-5",
        fullWidth && "w-full",
        stackOnMobile &&
          "flex h-auto w-full flex-col gap-1 rounded-2xl p-1 sm:inline-flex sm:h-9 sm:w-auto sm:flex-row sm:gap-0 sm:rounded-full sm:p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        const isDisabled = Boolean(option.disabled);
        return (
          <button
            key={option.value}
            type="button"
            disabled={isDisabled}
            aria-pressed={isActive}
            aria-label={option.ariaLabel}
            onClick={() => {
              if (!isDisabled && !isActive) {
                onValueChange(option.value);
              }
            }}
            className={cn(
              "inline-flex items-center justify-center rounded-full whitespace-nowrap transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-40",
              size === "sm" ? "h-[26px] px-2 sm:px-2.5" : "h-[30px] px-3",
              fullWidth && "flex-1",
              stackOnMobile &&
                "min-h-8 w-full rounded-xl px-3 py-1.5 text-center whitespace-normal sm:h-[30px] sm:min-h-0 sm:w-auto sm:rounded-full sm:py-0 sm:whitespace-nowrap",
              isActive
                ? "bg-card font-semibold text-foreground shadow-pill"
                : "font-medium text-muted-foreground not-disabled:hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export { SegmentedControl };
