import { z } from "zod";
import { type Color, decodeColorParam, encodeColorParam } from "@/lib/color";
import { createPersistedStore } from "./persist";

export const MAX_RECENT_COLORS = 24;

interface RecentColorsState {
  /** Most recent first, each in the URL parameter encoding. */
  colors: string[];
  add: (color: Color) => void;
  remove: (param: string) => void;
  clear: () => void;
}

const schema = z.object({
  // Entries that no longer decode are dropped when read, so old or tampered
  // data can never reach the picker.
  colors: z
    .array(z.string().max(120))
    .transform((list) =>
      list.filter((param) => decodeColorParam(param) !== null).slice(0, MAX_RECENT_COLORS),
    ),
});

/** Colors the visitor picked recently. Kept in this browser only. */
export const useRecentColorsStore = createPersistedStore<
  RecentColorsState,
  Pick<RecentColorsState, "colors">
>({
  name: "recent-colors",
  version: 1,
  schema,
  partialize: (state) => ({ colors: state.colors }),
  initial: (set, get) => ({
    colors: [],
    add: (color) => {
      const param = encodeColorParam(color);
      const rest = get().colors.filter((entry) => entry !== param);
      set({ colors: [param, ...rest].slice(0, MAX_RECENT_COLORS) });
    },
    remove: (param) => set({ colors: get().colors.filter((entry) => entry !== param) }),
    clear: () => set({ colors: [] }),
  }),
});
