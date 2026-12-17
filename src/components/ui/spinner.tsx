import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SpinnerProps {
  /** Announced to screen readers. Leave it out when nearby text already says what is loading. */
  label?: string;
  className?: string;
}

export function Spinner({ label, className }: SpinnerProps) {
  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="inline-flex"
    >
      <LoaderCircle
        aria-hidden
        className={cn("size-4 animate-spin", className)}
      />
    </span>
  );
}
