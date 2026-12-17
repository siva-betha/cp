import { type Color, decodeColorParam, encodeColorParam } from "@/lib/color";
import { isDefaultPickerColor } from "./model";

/** Query parameter that carries the picker's color, as in "/?c=ff6b35". */
export const PICKER_PARAM = "c";

export function readPickerColor(params: URLSearchParams): Color | null {
  const raw = params.get(PICKER_PARAM);
  return raw === null ? null : decodeColorParam(raw);
}

/** Writes the color, or removes the parameter for the default color so the plain URL stays plain. */
export function writePickerColor(color: Color, params: URLSearchParams): void {
  if (isDefaultPickerColor(color)) params.delete(PICKER_PARAM);
  else params.set(PICKER_PARAM, encodeColorParam(color));
}

/** Link that opens a color in the picker. */
export function pickerHref(color: Color): string {
  const params = new URLSearchParams();
  writePickerColor(color, params);
  const query = params.toString();
  return query === "" ? "/" : `/?${query}`;
}
