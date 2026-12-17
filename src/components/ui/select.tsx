"use client";

import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { INPUT_CLASS } from "./control-styles";
import { useFieldControl } from "./field-context";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends ComponentProps<"select"> {
  /** The choices. Leave it out to pass `<option>` elements as children instead. */
  options?: readonly SelectOption[];
  /** Class for the wrapper, which sets the width. `className` goes to the select itself. */
  wrapperClassName?: string;
}

/** A native select, so it uses the platform's own picker on phones. */
export function Select({
  options,
  wrapperClassName,
  className,
  children,
  ...props
}: SelectProps) {
  const field = useFieldControl(props);
  return (
    <span className={cn("relative inline-flex w-full min-w-0", wrapperClassName)}>
      <select
        className={cn(INPUT_CLASS, "cursor-pointer appearance-none pr-8", className)}
        {...props}
        {...field}
      >
        {options
          ? options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown
        aria-hidden
        className="text-muted pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2"
      />
    </span>
  );
}
