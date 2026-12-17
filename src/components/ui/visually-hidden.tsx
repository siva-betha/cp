import type { ComponentProps } from "react";
import { VisuallyHidden as VisuallyHiddenPrimitive } from "radix-ui";

export type VisuallyHiddenProps = ComponentProps<
  typeof VisuallyHiddenPrimitive.Root
>;

export function VisuallyHidden(props: VisuallyHiddenProps) {
  return <VisuallyHiddenPrimitive.Root {...props} />;
}
