"use client";

import type { ComponentProps, MouseEvent } from "react";
import {
  buttonVariants,
  type ButtonSize,
  type ButtonVariant,
} from "./button-variants";
import { Spinner } from "./spinner";
import { Tooltip } from "./tooltip";

export interface IconButtonProps extends Omit<
  ComponentProps<"button">,
  "aria-label"
> {
  /** The accessible name, also shown as the tooltip. */
  label: string;
  /** Keys shown in the tooltip, one Kbd per entry: `["Ctrl", "K"]`. */
  shortcut?: string | readonly string[];
  variant?: ButtonVariant;
  size?: ButtonSize;
  tooltipSide?: "top" | "right" | "bottom" | "left";
  /** Skip the tooltip when the name is already visible next to the button. */
  hideTooltip?: boolean;
  /** Replaces the icon with a spinner and ignores clicks. */
  loading?: boolean;
}

export function IconButton({
  label,
  shortcut,
  variant = "ghost",
  size = "md",
  tooltipSide,
  hideTooltip = false,
  loading = false,
  className,
  children,
  onClick,
  type = "button",
  ...props
}: IconButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  const button = (
    <button
      type={type}
      aria-label={label}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      data-loading={loading ? "" : undefined}
      className={buttonVariants({ variant, size, iconOnly: true, className })}
      onClick={handleClick}
      {...props}
    >
      {loading ? <Spinner /> : children}
    </button>
  );

  if (hideTooltip) return button;

  return (
    <Tooltip content={label} shortcut={shortcut} side={tooltipSide}>
      {button}
    </Tooltip>
  );
}
