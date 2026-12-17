"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { FolderPlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { TextInput } from "@/components/ui/text-input";
import { fromHex, parseColor, readableTextOn, toCss, toHex } from "@/lib/color";
import { encodePaletteSlug } from "@/lib/palette";
import { usePersistHydrated } from "@/stores/persist";
import { useSavedStore } from "@/stores/saved-store";

export function SavedClient() {
  const hydrated = usePersistHydrated(useSavedStore);
  const favoriteColors = useSavedStore((s) => s.favoriteColors);
  const favoritePalettes = useSavedStore((s) => s.favoritePalettes);
  const projects = useSavedStore((s) => s.projects);
  const toggleFavoriteColor = useSavedStore((s) => s.toggleFavoriteColor);
  const removePalette = useSavedStore((s) => s.removePalette);
  const createProject = useSavedStore((s) => s.createProject);
  const deleteProject = useSavedStore((s) => s.deleteProject);
  const addColorToProject = useSavedStore((s) => s.addColorToProject);

  const [newProjectName, setNewProjectName] = useState("");
  const [newColorText, setNewColorText] = useState("");
  const [projectColorInput, setProjectColorInput] = useState<
    Record<string, string>
  >({});

  function handleAddFavoriteColor(event: FormEvent) {
    event.preventDefault();
    const parsed = parseColor(newColorText.trim());
    if (!parsed) return;
    toggleFavoriteColor(toHex(parsed));
    setNewColorText("");
  }

  function handleCreateProject(event: FormEvent) {
    event.preventDefault();
    if (!newProjectName.trim()) return;
    createProject(newProjectName);
    setNewProjectName("");
  }

  if (!hydrated) {
    return (
      <p className="text-muted text-sm">Loading saved collections...</p>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="fav-colors-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="fav-colors-heading" className="text-lg font-semibold">
            Favorite Colors ({favoriteColors.length})
          </h2>
          <form onSubmit={handleAddFavoriteColor} className="flex gap-2">
            <TextInput
              mono
              value={newColorText}
              onChange={(e) => setNewColorText(e.target.value)}
              placeholder="#3b82f6"
              aria-label="Add favorite color"
              className="w-36"
            />
            <Button type="submit" size="sm" variant="secondary">
              Add
            </Button>
          </form>
        </div>

        {favoriteColors.length === 0 ? (
          <p className="text-muted text-sm">
            No favorite colors yet. Add one above or save from the picker.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {favoriteColors.map((hex) => {
              const color = fromHex(hex);
              return (
                <div
                  key={hex}
                  className="border-line flex items-center justify-between rounded-lg border p-2"
                  style={{
                    backgroundColor: toCss(color),
                    color: readableTextOn(color),
                  }}
                >
                  <Link
                    href={`/?c=${hex.slice(1)}`}
                    className="font-mono tabular text-xs font-semibold underline"
                  >
                    {hex}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${hex} from favorites`}
                    onClick={() => toggleFavoriteColor(hex)}
                    className="inline-flex size-8 items-center justify-center rounded-md"
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="fav-palettes-heading" className="flex flex-col gap-3">
        <h2 id="fav-palettes-heading" className="text-lg font-semibold">
          Saved Palettes ({favoritePalettes.length})
        </h2>
        {favoritePalettes.length === 0 ? (
          <p className="text-muted text-sm">
            No saved palettes yet. Save palettes from the{" "}
            <Link href="/palette" className="text-fg underline">
              Generator
            </Link>{" "}
            or{" "}
            <Link href="/palettes" className="text-fg underline">
              Curated Library
            </Link>
            .
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {favoritePalettes.map((pal) => {
              const slug = encodePaletteSlug(pal.colors);
              return (
                <div
                  key={pal.id}
                  className="border-line bg-surface flex flex-col gap-3 rounded-xl border p-3"
                >
                  <div className="border-line flex h-16 overflow-hidden rounded-lg border">
                    {pal.colors.map((hex, i) => (
                      <Link
                        key={`${pal.id}-${i}`}
                        href={`/?c=${hex.slice(1)}`}
                        className="flex flex-1 items-end justify-center p-1 font-mono text-[10px]"
                        style={{
                          backgroundColor: toCss(fromHex(hex)),
                          color: readableTextOn(fromHex(hex)),
                        }}
                      >
                        <span className="tabular">{hex}</span>
                      </Link>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {pal.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <Link
                        href={`/palette?colors=${slug}`}
                        className="border-line bg-raised hover:bg-hover inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-medium"
                      >
                        Open
                      </Link>
                      <IconButton
                        label={`Delete ${pal.name}`}
                        size="sm"
                        onClick={() => removePalette(pal.id)}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </IconButton>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="projects-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projects-heading" className="text-lg font-semibold">
            Projects ({projects.length})
          </h2>
          <form onSubmit={handleCreateProject} className="flex gap-2">
            <TextInput
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="New project name..."
              aria-label="New project name"
              className="w-48"
            />
            <Button type="submit" size="sm" variant="primary">
              <FolderPlus aria-hidden="true" className="size-4" />
              <span>Create</span>
            </Button>
          </form>
        </div>

        {projects.length === 0 ? (
          <p className="text-muted text-sm">
            Group colors and palettes into projects stored locally in your
            browser.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="border-line bg-surface flex flex-col gap-3 rounded-xl border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold">{proj.name}</h3>
                  <div className="flex items-center gap-2">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = parseColor(
                          (projectColorInput[proj.id] ?? "").trim(),
                        );
                        if (!parsed) return;
                        addColorToProject(proj.id, toHex(parsed));
                        setProjectColorInput((prev) => ({
                          ...prev,
                          [proj.id]: "",
                        }));
                      }}
                      className="flex gap-1.5"
                    >
                      <TextInput
                        mono
                        value={projectColorInput[proj.id] ?? ""}
                        onChange={(e) =>
                          setProjectColorInput((prev) => ({
                            ...prev,
                            [proj.id]: e.target.value,
                          }))
                        }
                        placeholder="#hex"
                        aria-label={`Add color to ${proj.name}`}
                        className="w-28"
                      />
                      <Button type="submit" size="sm" variant="secondary">
                        Add color
                      </Button>
                    </form>
                    <IconButton
                      label={`Delete project ${proj.name}`}
                      size="sm"
                      onClick={() => deleteProject(proj.id)}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </IconButton>
                  </div>
                </div>

                {proj.colors.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {proj.colors.map((hex) => (
                      <Link
                        key={hex}
                        href={`/?c=${hex.slice(1)}`}
                        className="border-line flex min-h-11 items-end rounded-md border p-1.5 font-mono text-xs"
                        style={{
                          backgroundColor: toCss(fromHex(hex)),
                          color: readableTextOn(fromHex(hex)),
                        }}
                      >
                        <span className="tabular">{hex}</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted text-xs">No colors in this project yet.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
