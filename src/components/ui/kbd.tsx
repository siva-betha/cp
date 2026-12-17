import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export interface KbdProps extends ComponentProps<"kbd"> {
  /** "inverse" is for a key shown on an accent background, such as a tooltip. */
  variant?: "default" | "inverse";
}

export function Kbd({ variant = "default", className, ...props }: KbdProps) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border px-1 font-mono text-xs leading-none font-normal",
        variant === "default"
          ? "border-line bg-surface text-muted"
          : "border-on-accent/40 text-on-accent",
        className,
      )}
      {...props}
    />
  );
}
