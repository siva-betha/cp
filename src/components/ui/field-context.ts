"use client";

import { createContext, useContext } from "react";

/** What a Field hands to the control inside it. */
export interface FieldControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

export const FieldContext = createContext<FieldControlProps | null>(null);

interface OwnControlProps {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
}

/**
 * Merges a control's own id and ARIA props with those of the surrounding
 * Field, if there is one. The control's own values win, and its describedby
 * ids are kept in front of the Field's.
 */
export function useFieldControl<T extends OwnControlProps>(
  own: T,
): Pick<T, "aria-invalid"> & { id?: string; "aria-describedby"?: string } {
  const field = useContext(FieldContext);
  if (!field) {
    return {
      id: own.id,
      "aria-describedby": own["aria-describedby"],
      "aria-invalid": own["aria-invalid"],
    };
  }
  const describedBy = [own["aria-describedby"], field["aria-describedby"]]
    .filter(Boolean)
    .join(" ");
  return {
    id: own.id ?? field.id,
    "aria-describedby": describedBy === "" ? undefined : describedBy,
    "aria-invalid": own["aria-invalid"] ?? field["aria-invalid"],
  };
}
