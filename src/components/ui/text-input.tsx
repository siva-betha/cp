"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { INPUT_CLASS } from "./control-styles";
import { useFieldControl } from "./field-context";

export interface TextInputProps extends ComponentProps<"input"> {
  /** Set the value in the mono face with tabular figures, for color values and code. */
  mono?: boolean;
}

export function TextInput({
  mono = false,
  className,
  type = "text",
  ...props
}: TextInputProps) {
  const field = useFieldControl(props);
  return (
    <input
      type={type}
      className={cn(INPUT_CLASS, mono && "tabular font-mono", className)}
      {...props}
      {...field}
    />
  );
}
