import { z } from "zod";
import { isHex, type Hex } from "@/lib/color";
import { createPersistedStore } from "./persist";

export interface SavedPalette {
  id: string;
  name: string;
  colors: Hex[];
}

export interface Project {
  id: string;
  name: string;
  colors: Hex[];
  palettes: SavedPalette[];
}

const hexSchema = z.string().refine(isHex, "Invalid hex");

const savedPaletteSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  colors: z.array(hexSchema).min(2).max(10),
});

const projectSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  colors: z.array(hexSchema).max(60),
  palettes: z.array(savedPaletteSchema).max(40),
});

const persistedSchema = z.object({
  favoriteColors: z.array(hexSchema).max(200),
  favoritePalettes: z.array(savedPaletteSchema).max(100),
  projects: z.array(projectSchema).max(50),
});

type PersistedSlice = z.infer<typeof persistedSchema>;

interface SavedState extends PersistedSlice {
  toggleFavoriteColor: (hex: Hex) => void;
  savePalette: (name: string, colors: readonly Hex[]) => void;
  removePalette: (id: string) => void;
  createProject: (name: string) => void;
  deleteProject: (id: string) => void;
  addColorToProject: (projectId: string, hex: Hex) => void;
  addPaletteToProject: (
    projectId: string,
    name: string,
    colors: readonly Hex[],
  ) => void;
}

export const useSavedStore = createPersistedStore<SavedState, PersistedSlice>({
  name: "saved",
  version: 1,
  schema: persistedSchema,
  partialize: (state) => ({
    favoriteColors: state.favoriteColors,
    favoritePalettes: state.favoritePalettes,
    projects: state.projects,
  }),
  initial: (set, get) => ({
    favoriteColors: [],
    favoritePalettes: [],
    projects: [],
    toggleFavoriteColor: (hex) => {
      const current = get().favoriteColors;
      const exists = current.includes(hex);
      set({
        favoriteColors: exists
          ? current.filter((c) => c !== hex)
          : [hex, ...current],
      });
    },
    savePalette: (name, colors) => {
      const id = `pal-${crypto.randomUUID().slice(0, 8)}`;
      const entry: SavedPalette = {
        id,
        name: name.trim() || "Untitled palette",
        colors: [...colors],
      };
      set({ favoritePalettes: [entry, ...get().favoritePalettes] });
    },
    removePalette: (id) =>
      set({
        favoritePalettes: get().favoritePalettes.filter((p) => p.id !== id),
      }),
    createProject: (name) => {
      const id = `proj-${crypto.randomUUID().slice(0, 8)}`;
      const project: Project = {
        id,
        name: name.trim() || "Untitled project",
        colors: [],
        palettes: [],
      };
      set({ projects: [project, ...get().projects] });
    },
    deleteProject: (id) =>
      set({ projects: get().projects.filter((p) => p.id !== id) }),
    addColorToProject: (projectId, hex) =>
      set({
        projects: get().projects.map((p) =>
          p.id === projectId && !p.colors.includes(hex)
            ? { ...p, colors: [...p.colors, hex] }
            : p,
        ),
      }),
    addPaletteToProject: (projectId, name, colors) =>
      set({
        projects: get().projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                palettes: [
                  ...p.palettes,
                  {
                    id: `pal-${crypto.randomUUID().slice(0, 8)}`,
                    name: name.trim() || "Palette",
                    colors: [...colors],
                  },
                ],
              }
            : p,
        ),
      }),
  }),
});
