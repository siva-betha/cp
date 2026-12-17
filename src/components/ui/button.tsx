"use client";

import type { ComponentProps, MouseEvent } from "react";
import { Slot } from "radix-ui";
import {
  buttonVariants,
  type ButtonSize,
  type ButtonVariant,
} from "./button-variants";
import { Spinner } from "./spinner";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Render the single child element (for example a Link) with the button's look. */
  asChild?: boolean;
  /**
   * Shows a spinner and ignores clicks. The button stays focusable so keyboard
   * focus is not thrown back to the page while the work runs.
   */
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  asChild = false,
  loading = false,
  className,
  children,
  onClick,
  type,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <Comp
      type={asChild ? type : (type ?? "button")}
      className={buttonVariants({ variant, size, className })}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      data-loading={loading ? "" : undefined}
      onClick={handleClick}
      {...props}
    >
      {loading ? <Spinner /> : null}
      <Slot.Slottable>{children}</Slot.Slottable>
    </Comp>
  );
}
