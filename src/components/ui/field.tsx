"use client";

import { useId, useMemo, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { FieldContext, type FieldControlProps } from "./field-context";
import { Label } from "./label";
import { VisuallyHidden } from "./visually-hidden";

export interface FieldProps {
  label: ReactNode;
  /** Keep the label for screen readers only, when the layout already makes the purpose obvious. */
  labelHidden?: boolean;
  /** Helper text shown under the control. */
  hint?: ReactNode;
  /** Error text. When set, the control is marked invalid. */
  error?: ReactNode;
  /**
   * The control. TextInput, NumberInput and Select pick up the id and ARIA
   * props by themselves; for any other control pass a function and spread
   * the props it receives.
   */
  children: ReactNode | ((control: FieldControlProps) => ReactNode);
  /** Overrides the generated control id. */
  id?: string;
  className?: string;
}

export function Field({
  label,
  labelHidden = false,
  hint,
  error,
  children,
  id,
  className,
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const hasHint = hint !== undefined && hint !== null && hint !== false;
  const hasError = error !== undefined && error !== null && error !== false;

  const control = useMemo<FieldControlProps>(() => {
    const describedBy = [hasError ? errorId : null, hasHint ? hintId : null]
      .filter(Boolean)
      .join(" ");
    return {
      id: controlId,
      ...(describedBy === "" ? {} : { "aria-describedby": describedBy }),
      ...(hasError ? { "aria-invalid": true as const } : {}),
    };
  }, [controlId, errorId, hintId, hasError, hasHint]);

  const labelElement = <Label htmlFor={controlId}>{label}</Label>;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {labelHidden ? (
        <VisuallyHidden asChild>{labelElement}</VisuallyHidden>
      ) : (
        labelElement
      )}
      <FieldContext.Provider value={control}>
        {typeof children === "function" ? children(control) : children}
      </FieldContext.Provider>
      {hasHint ? (
        <p id={hintId} className="text-muted text-xs">
          {hint}
        </p>
      ) : null}
      {hasError ? (
        <p id={errorId} className="text-error flex items-start gap-1 text-xs">
          <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
