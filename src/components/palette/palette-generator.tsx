"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  GripVertical,
  Lock,
  Plus,
  Redo2,
  Share2,
  Shuffle,
  Trash2,
  Undo2,
  Unlock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { TextInput } from "@/components/ui/text-input";
import {
  HARMONIES,
  fromHex,
  parseColor,
  readableTextOn,
  toCss,
  toHex,
  type HarmonyId,
  type Hex,
} from "@/lib/color";
import {
  PALETTE_MOODS,
  createHistory,
  decodePaletteSlug,
  encodePaletteSlug,
  generatePalette,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
  type PaletteMood,
} from "@/lib/palette";
import { registerCommands } from "@/stores/command-store";
import { useSavedStore } from "@/stores/saved-store";

interface SwatchItem {
  id: string;
  hex: Hex;
  locked: boolean;
}

const DEFAULT_HEXES: readonly Hex[] = [
  "#264653",
  "#2a9d8f",
  "#e9c46a",
  "#f4a261",
  "#e76f51",
];

function makeInitialItems(hexes: readonly Hex[]): SwatchItem[] {
  return hexes.map((hex, i) => ({
    id: `swatch-${i}`,
    hex,
    locked: false,
  }));
}

function SortableSwatchCard({
  item,
  index,
  total,
  onToggleLock,
  onMove,
  onRemove,
  onEditHex,
}: {
  item: SwatchItem;
  index: number;
  total: number;
  onToggleLock: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onEditHex: (index: number, hex: Hex) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: item.id });
  const [draft, setDraft] = useState<string | null>(null);

  const color = fromHex(item.hex);
  const fg = readableTextOn(color);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    backgroundColor: toCss(color),
    color: fg,
  };

  function commitDraft(raw: string) {
    const parsed = parseColor(raw.trim());
    if (parsed) {
      onEditHex(index, toHex(parsed));
    }
    setDraft(null);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="border-line flex min-h-60 flex-col justify-between rounded-xl border p-3 sm:min-h-80"
    >
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label={`Reorder ${item.hex}`}
          className="inline-flex size-9 cursor-grab items-center justify-center rounded-md active:cursor-grabbing"
          style={{ color: fg }}
          {...attributes}
          {...listeners}
        >
          <GripVertical aria-hidden="true" className="size-4" />
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label={`Move ${item.hex} left`}
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
            className="inline-flex size-9 items-center justify-center rounded-md disabled:opacity-30"
            style={{ color: fg }}
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Move ${item.hex} right`}
            disabled={index === total - 1}
            onClick={() => onMove(index, index + 1)}
            className="inline-flex size-9 items-center justify-center rounded-md disabled:opacity-30"
            style={{ color: fg }}
          >
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
          {total > 2 ? (
            <button
              type="button"
              aria-label={`Remove ${item.hex}`}
              onClick={() => onRemove(index)}
              className="inline-flex size-9 items-center justify-center rounded-md"
              style={{ color: fg }}
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          aria-label={
            item.locked ? `Unlock ${item.hex}` : `Lock ${item.hex}`
          }
          aria-pressed={item.locked}
          onClick={() => onToggleLock(index)}
          className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-md px-2 text-xs font-medium"
          style={{
            color: fg,
            backgroundColor: "color-mix(in srgb, currentColor 12%, transparent)",
          }}
        >
          {item.locked ? (
            <Lock aria-hidden="true" className="size-3.5" />
          ) : (
            <Unlock aria-hidden="true" className="size-3.5" />
          )}
          <span>{item.locked ? "Locked" : "Lock"}</span>
        </button>

        <input
          aria-label={`Hex value for swatch ${index + 1}`}
          value={draft ?? item.hex}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== null) commitDraft(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft !== null) {
              e.preventDefault();
              commitDraft(draft);
            }
          }}
          className="font-mono tabular w-full rounded-md bg-transparent px-1.5 py-1 text-base font-semibold uppercase outline-none focus:ring-2"
          style={{ color: fg }}
        />

        <Link
          href={`/?c=${item.hex.slice(1)}`}
          className="text-xs underline opacity-85 hover:opacity-100"
          style={{ color: fg }}
        >
          Open in Picker
        </Link>
      </div>
    </div>
  );
}

export function PaletteGenerator() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("colors");
  const decodedParam = initialParam ? decodePaletteSlug(initialParam) : null;

  const [history, setHistory] = useState<HistoryState<SwatchItem[]>>(() =>
    createHistory(makeInitialItems(decodedParam ?? DEFAULT_HEXES)),
  );
  const [mood, setMood] = useState<PaletteMood>("any");
  const [harmonyMode, setHarmonyMode] = useState<HarmonyId | "auto">("auto");
  const [seedText, setSeedText] = useState("");
  const [copiedShare, setCopiedShare] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const savePalette = useSavedStore((s) => s.savePalette);

  const items = history.present;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const commitItems = useCallback((next: SwatchItem[]) => {
    setHistory((prev) => pushHistory(prev, next));
  }, []);

  const handleGenerate = useCallback(() => {
    const parsedSeed = seedText.trim() ? parseColor(seedText.trim()) : null;
    setHistory((prev) => {
      const current = prev.present;
      const nextHexes = generatePalette({
        count: current.length,
        mood,
        harmony: harmonyMode,
        seed: parsedSeed ? toHex(parsedSeed) : null,
        current: current.map((s) => s.hex),
        locked: current.map((s) => s.locked),
      });
      const next = current.map((s, i) => ({
        ...s,
        hex: nextHexes[i] ?? s.hex,
      }));
      return pushHistory(prev, next);
    });
  }, [harmonyMode, mood, seedText]);

  useEffect(() => {
    return registerCommands([
      {
        id: "palette.generate",
        title: "Generate new palette",
        group: "Palette",
        shortcut: "space",
        keywords: ["randomize", "shuffle", "colors"],
        run: handleGenerate,
      },
      {
        id: "palette.undo",
        title: "Undo palette change",
        group: "Palette",
        shortcut: "mod+z",
        run: () => setHistory((prev) => undoHistory(prev)),
      },
      {
        id: "palette.redo",
        title: "Redo palette change",
        group: "Palette",
        shortcut: "mod+shift+z",
        run: () => setHistory((prev) => redoHistory(prev)),
      },
    ]);
  }, [handleGenerate]);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    commitItems(arrayMove(items, oldIndex, newIndex));
  }

  function handleMove(from: number, to: number) {
    if (to < 0 || to >= items.length) return;
    commitItems(arrayMove(items, from, to));
  }

  function handleToggleLock(index: number) {
    commitItems(
      items.map((item, i) =>
        i === index ? { ...item, locked: !item.locked } : item,
      ),
    );
  }

  function handleRemove(index: number) {
    if (items.length <= 2) return;
    commitItems(items.filter((_, i) => i !== index));
  }

  function handleAdd() {
    if (items.length >= 10) return;
    const [extra] = generatePalette({
      count: 2,
      mood,
      harmony: harmonyMode,
    });
    const nextId = `swatch-${items.length}-${items.map((s) => s.hex.slice(1, 3)).join("")}`;
    commitItems([
      ...items,
      { id: nextId, hex: extra ?? "#64748b", locked: false },
    ]);
  }

  function handleEditHex(index: number, hex: Hex) {
    commitItems(
      items.map((item, i) => (i === index ? { ...item, hex } : item)),
    );
  }

  const slug = encodePaletteSlug(items.map((i) => i.hex));

  async function handleCopyShare() {
    const url = `${window.location.origin}/palette/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 1500);
    } catch {
      // Ignore clipboard errors.
    }
  }

  function handleSave() {
    savePalette(
      `Palette (${items[0]?.hex ?? ""})`,
      items.map((i) => i.hex),
    );
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1500);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="border-line bg-surface flex flex-wrap items-end justify-between gap-3 rounded-xl border p-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-muted text-xs font-medium">Mood</span>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value as PaletteMood)}
              className="border-line bg-canvas text-fg h-9 rounded-md border px-2.5 text-sm"
            >
              {PALETTE_MOODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-muted text-xs font-medium">Harmony</span>
            <select
              value={harmonyMode}
              onChange={(e) =>
                setHarmonyMode(e.target.value as HarmonyId | "auto")
              }
              className="border-line bg-canvas text-fg h-9 rounded-md border px-2.5 text-sm"
            >
              <option value="auto">Auto</option>
              {HARMONIES.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-muted text-xs font-medium">Seed (optional)</span>
            <TextInput
              mono
              value={seedText}
              onChange={(e) => setSeedText(e.target.value)}
              placeholder="#3b82f6"
              className="w-32"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <IconButton
            label="Undo"
            shortcut={["Ctrl", "Z"]}
            disabled={history.past.length === 0}
            onClick={() => setHistory((prev) => undoHistory(prev))}
          >
            <Undo2 aria-hidden="true" className="size-4" />
          </IconButton>
          <IconButton
            label="Redo"
            shortcut={["Ctrl", "Shift", "Z"]}
            disabled={history.future.length === 0}
            onClick={() => setHistory((prev) => redoHistory(prev))}
          >
            <Redo2 aria-hidden="true" className="size-4" />
          </IconButton>

          <Button
            variant="secondary"
            disabled={items.length >= 10}
            onClick={handleAdd}
          >
            <Plus aria-hidden="true" className="size-4" />
            <span>Add</span>
          </Button>

          <Button variant="secondary" onClick={handleSave}>
            {savedNotice ? (
              <Check aria-hidden="true" className="text-success size-4" />
            ) : (
              <Bookmark aria-hidden="true" className="size-4" />
            )}
            <span>{savedNotice ? "Saved" : "Save"}</span>
          </Button>

          <Button variant="secondary" onClick={handleCopyShare}>
            {copiedShare ? (
              <Check aria-hidden="true" className="text-success size-4" />
            ) : (
              <Share2 aria-hidden="true" className="size-4" />
            )}
            <span>{copiedShare ? "Copied link" : "Share"}</span>
          </Button>

          <Button variant="primary" onClick={handleGenerate}>
            <Shuffle aria-hidden="true" className="size-4" />
            <span>Generate</span>
          </Button>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={items.map((i) => i.id)}
          strategy={horizontalListSortingStrategy}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {items.map((item, index) => (
              <SortableSwatchCard
                key={item.id}
                item={item}
                index={index}
                total={items.length}
                onToggleLock={handleToggleLock}
                onMove={handleMove}
                onRemove={handleRemove}
                onEditHex={handleEditHex}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-muted">
          Press <kbd className="border-line rounded border px-1 font-mono">Space</kbd>{" "}
          to generate unlocked colors.
        </p>
        <Link
          href={`/palette/${slug}`}
          className="text-fg font-medium underline"
        >
          View shared palette page →
        </Link>
      </div>
    </div>
  );
}
