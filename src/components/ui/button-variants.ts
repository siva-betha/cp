import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md font-medium whitespace-nowrap select-none transition-colors disabled:pointer-events-none disabled:opacity-50 data-loading:cursor-progress [&_svg]:shrink-0";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent/85 active:bg-accent/75",
  secondary: "border-line bg-raised text-fg hover:bg-hover border",
  ghost: "text-fg hover:bg-hover",
  danger: "bg-error text-on-accent hover:bg-error/85 active:bg-error/75",
};

const TEXT_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-sm pointer-coarse:min-h-11 [&_svg]:size-4",
  md: "h-9 gap-2 px-3 text-sm pointer-coarse:min-h-11 [&_svg]:size-4",
  lg: "h-11 gap-2 px-4 text-base [&_svg]:size-5",
};

const ICON_SIZES: Record<ButtonSize, string> = {
  sm: "size-8 pointer-coarse:size-11 [&_svg]:size-4",
  md: "size-9 pointer-coarse:size-11 [&_svg]:size-5",
  lg: "size-11 [&_svg]:size-5",
};

export interface ButtonVariantOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Square, for a button that holds only an icon. */
  iconOnly?: boolean;
  className?: string;
}

/**
 * The class names of a Button. Use it to give a link the look of a button in
 * a Server Component, where importing the Button itself would add client code.
 */
export function buttonVariants({
  variant = "secondary",
  size = "md",
  iconOnly = false,
  className,
}: ButtonVariantOptions = {}): string {
  return cn(
    BASE,
    VARIANTS[variant],
    iconOnly ? ICON_SIZES[size] : TEXT_SIZES[size],
    className,
  );
}
