"use client";

import * as React from "react";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

type CheckboxProps = Omit<
  React.ComponentProps<"button">,
  "onChange" | "value"
> & {
  checked?: boolean | "indeterminate";
  onCheckedChange?: (checked: boolean) => void;
};

function Checkbox({
  className,
  checked = false,
  onCheckedChange,
  onClick,
  disabled,
  ...props
}: CheckboxProps) {
  const isChecked = checked === true;
  const isIndeterminate = checked === "indeterminate";

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isIndeterminate ? "mixed" : isChecked}
      data-slot="checkbox"
      data-state={
        isIndeterminate
          ? "indeterminate"
          : isChecked
            ? "checked"
            : "unchecked"
      }
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && !disabled) {
          onCheckedChange?.(!isChecked);
        }
      }}
      className={cn(
        "peer inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-neutral-300 bg-white shadow-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-not-allowed disabled:opacity-50",
        (isChecked || isIndeterminate) &&
          "border-neutral-900 bg-neutral-900 text-white",
        className,
      )}
      {...props}
    >
      {isIndeterminate ? (
        <Minus className="size-3 stroke-[2.5]" aria-hidden="true" />
      ) : isChecked ? (
        <Check className="size-3 stroke-[2.5]" aria-hidden="true" />
      ) : null}
    </button>
  );
}

export { Checkbox };
