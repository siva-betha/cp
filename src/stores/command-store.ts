import { createStore } from "zustand/vanilla";

import {
  comboSignature,
  isBareKey,
  matchesCombo,
  parseCombo,
  type KeyCombo,
  type KeyEventLike,
  type Platform,
} from "@/lib/shortcuts/combo";
import {
  isInteractiveTarget,
  isTypingTarget,
  type TargetLike,
} from "@/lib/shortcuts/target";

export type CommandGroup =
  "Navigation" | "Color" | "Palette" | "Tools" | "View" | "Help";

export interface Command {
  /** Unique, such as "palette.randomize". */
  id: string;
  /** Shown in the command palette. */
  title: string;
  group: CommandGroup;
  keywords?: readonly string[];
  /** Combo source or sources, see `parseCombo`. */
  shortcut?: string | readonly string[];
  /** Fire even while the user is typing. Only sensible with a modifier. */
  allowInInputs?: boolean;
  run: () => void;
  /** Checked when listing and when dispatching. */
  enabled?: () => boolean;
  /** Shortcut only, not listed in the palette. */
  hidden?: boolean;
}

/** One registered command with its shortcuts parsed once, up front. */
export interface CommandRegistration {
  readonly command: Command;
  readonly combos: readonly KeyCombo[];
}

export interface CommandState {
  /** Every registration in registration order, shadowed ones included. */
  readonly registrations: readonly CommandRegistration[];
  /**
   * The active command per id, ordered by when each was registered. The array
   * is replaced only when registrations change, so it is safe as a
   * `useSyncExternalStore` snapshot or a `useStore` selector result.
   */
  readonly commands: readonly Command[];
}

/** A key event as the dispatcher sees it. A DOM `KeyboardEvent` satisfies it. */
export type ShortcutEvent = KeyEventLike & {
  repeat?: boolean;
  isComposing?: boolean;
  defaultPrevented?: boolean;
};

export interface ShortcutConflict {
  /** The shared key press, as `comboSignature` writes it. */
  readonly combo: string;
  /** The two command ids, in the order the commands were given. */
  readonly ids: readonly [string, string];
}

// Focused widgets use these keys themselves: Space and Enter activate a
// button, the arrows move a slider, a tab list or a menu.
const WIDGET_KEYS: ReadonlySet<string> = new Set([
  "space",
  "enter",
  "arrowleft",
  "arrowright",
  "arrowup",
  "arrowdown",
]);

export const commandStore = createStore<CommandState>(() => ({
  registrations: [],
  commands: [],
}));

/** The combos a command declares. Throws on a malformed source. */
export function commandCombos(command: Command): KeyCombo[] {
  const { shortcut } = command;
  if (shortcut === undefined) return [];
  const sources = typeof shortcut === "string" ? [shortcut] : shortcut;
  return sources.map(parseCombo);
}

export function isCommandEnabled(command: Command): boolean {
  return command.enabled?.() ?? true;
}

/**
 * The registration that currently answers for each id, newest first. A later
 * registration of an id shadows the earlier ones until it is unregistered.
 */
function activeNewestFirst(
  registrations: readonly CommandRegistration[],
): CommandRegistration[] {
  const seen = new Set<string>();
  const active: CommandRegistration[] = [];
  for (const registration of [...registrations].reverse()) {
    if (seen.has(registration.command.id)) continue;
    seen.add(registration.command.id);
    active.push(registration);
  }
  return active;
}

function stateFor(registrations: readonly CommandRegistration[]): CommandState {
  const commands = activeNewestFirst(registrations)
    .reverse()
    .map((registration) => registration.command);
  return { registrations, commands };
}

/**
 * Registers commands and returns a function that removes exactly these
 * registrations. Shortcuts are parsed here, so a malformed combo throws at
 * registration instead of at the first key press.
 */
export function registerCommands(commands: readonly Command[]): () => void {
  const ids = new Set<string>();
  const added = commands.map((command): CommandRegistration => {
    if (ids.has(command.id)) {
      throw new Error(
        `Command "${command.id}" appears twice in one registerCommands call.`,
      );
    }
    ids.add(command.id);
    return { command, combos: commandCombos(command) };
  });
  if (added.length === 0) return () => {};

  commandStore.setState(
    (state) => stateFor([...state.registrations, ...added]),
    true,
  );

  const mine = new Set(added);
  let registered = true;
  return () => {
    // Effect cleanups can run more than once; the second call is a no-op.
    if (!registered) return;
    registered = false;
    commandStore.setState(
      (state) =>
        stateFor(state.registrations.filter((entry) => !mine.has(entry))),
      true,
    );
  };
}

/**
 * The active command per id, in registration order, including hidden and
 * disabled ones. The same array is returned until registrations change.
 */
export function getCommands(): readonly Command[] {
  return commandStore.getState().commands;
}

/**
 * What the command palette lists right now: active commands that are neither
 * hidden nor disabled. `enabled` is evaluated on every call, so the result is
 * a fresh array and must not be used as a `useSyncExternalStore` snapshot.
 */
export function getPaletteCommands(): Command[] {
  return getCommands().filter(
    (command) => command.hidden !== true && isCommandEnabled(command),
  );
}

/** Calls the listener whenever commands are registered or unregistered. */
export function subscribeCommands(listener: () => void): () => void {
  return commandStore.subscribe(listener);
}

/**
 * Picks the command a key press should run, or null when the key press
 * belongs to the page. Running the command and calling `preventDefault` is
 * left to the caller.
 */
export function resolveCommand(
  event: ShortcutEvent,
  target: TargetLike | null,
  platform: Platform,
): Command | null {
  if (event.defaultPrevented === true || event.isComposing === true) {
    return null;
  }
  if (event.repeat === true) return null;

  const typing = target !== null && isTypingTarget(target);
  const interactive = target !== null && isInteractiveTarget(target);

  const { registrations } = commandStore.getState();
  for (const { command, combos } of activeNewestFirst(registrations)) {
    if (typing && command.allowInInputs !== true) continue;

    const matched = combos.some(
      (combo) =>
        matchesCombo(combo, event, platform) &&
        !(interactive && isBareKey(combo) && WIDGET_KEYS.has(combo.key)),
    );
    if (matched && isCommandEnabled(command)) return command;
  }
  return null;
}

/**
 * Pairs of commands that declare the same key press on one platform. Two
 * entries with the same id are a shadowing pair, not a conflict.
 */
export function findShortcutConflicts(
  commands: readonly Command[],
  platform: Platform,
): ShortcutConflict[] {
  const owners = new Map<string, string[]>();
  const conflicts: ShortcutConflict[] = [];

  for (const command of commands) {
    const signatures = new Set(
      commandCombos(command).map((combo) => comboSignature(combo, platform)),
    );
    for (const signature of signatures) {
      const ids = owners.get(signature) ?? [];
      if (ids.includes(command.id)) continue;
      for (const id of ids) {
        conflicts.push({ combo: signature, ids: [id, command.id] });
      }
      owners.set(signature, [...ids, command.id]);
    }
  }
  return conflicts;
}
