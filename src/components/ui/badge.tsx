import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "neutral" | "strong" | "success" | "error";

const VARIANTS: Record<BadgeVariant, string> = {
  neutral: "border-line bg-surface text-muted",
  strong: "border-accent bg-accent text-on-accent",
  success: "border-success text-success",
  error: "border-error text-error",
};

export interface BadgeProps extends ComponentProps<"span"> {
  /** Success and error are colored: always give them text (and ideally an icon) that says the same thing. */
  variant?: BadgeVariant;
}

export function Badge({
  variant = "neutral",
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-sm border px-1.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3 [&_svg]:shrink-0",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}
