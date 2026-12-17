import { clsx, type ClassValue } from "clsx";

/**
 * Joins class names, skipping falsy values. It does not resolve conflicting
 * Tailwind utilities, so pass layout classes (width, margin, grid placement)
 * to a primitive rather than trying to override its own height or colors.
 */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
