import { cn } from "@/lib/cn";

export interface SkeletonProps {
  /** Give it the size of the content it stands in for, so nothing shifts when that arrives. */
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn("bg-hover animate-pulse rounded-md", className)}
    />
  );
}
