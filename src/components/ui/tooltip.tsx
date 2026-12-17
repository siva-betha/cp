"use client";

import type { ReactElement, ReactNode } from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";
import { Kbd } from "./kbd";

export interface TooltipProviderProps {
  children: ReactNode;
  /** Milliseconds before a tooltip opens on hover. */
  delayDuration?: number;
  /** Moving to another trigger within this time opens its tooltip at once. */
  skipDelayDuration?: number;
}

export function TooltipProvider({
  children,
  delayDuration = 400,
  skipDelayDuration = 300,
}: TooltipProviderProps) {
  return (
    <TooltipPrimitive.Provider
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
    >
      {children}
    </TooltipPrimitive.Provider>
  );
}

export interface TooltipProps {
  /** Tooltip text. Nothing is shown when it is empty. */
  content: ReactNode;
  /** Keys shown after the text, one Kbd per entry: `["Ctrl", "K"]`. */
  shortcut?: string | readonly string[];
  /** The element the tooltip describes. It must accept a ref and DOM props. */
  children: ReactElement;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function Tooltip({
  content,
  shortcut,
  children,
  side = "top",
  align = "center",
  sideOffset = 6,
  open,
  defaultOpen,
  onOpenChange,
  className,
}: TooltipProps) {
  if (content === null || content === undefined || content === "") {
    return children;
  }

  const keys =
    shortcut === undefined
      ? []
      : typeof shortcut === "string"
        ? [shortcut]
        : shortcut;

  return (
    <TooltipPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          className={cn(
            "bg-accent text-on-accent animate-fade-in z-70 flex max-w-64 items-center gap-2 rounded-md px-2 py-1 text-xs select-none",
            className,
          )}
        >
          {content}
          {keys.length > 0 ? (
            <span className="flex items-center gap-0.5">
              {keys.map((key) => (
                <Kbd key={key} variant="inverse">
                  {key}
                </Kbd>
              ))}
            </span>
          ) : null}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
