/**
 * Key combos: parsing the sources written in code ("mod+k", "?", "shift+z"),
 * matching them against keyboard events, and formatting them for display.
 */

export type Platform = "apple" | "other";

export interface KeyCombo {
  /** Lowercase `KeyboardEvent.key`, with the space bar written as "space". */
  readonly key: string;
  /** Meta on Apple platforms, Control elsewhere. */
  readonly mod: boolean;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
}

/** The part of a `KeyboardEvent` that combo matching reads. */
export interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  /** Physical key. Only consulted for Alt combos on Apple platforms. */
  code?: string;
}

type Modifier = "mod" | "ctrl" | "meta" | "alt" | "shift";

// Maps, not object literals: a lookup such as "constructor" must miss.
const MODIFIER_NAMES: ReadonlyMap<string, Modifier> = new Map([
  ["mod", "mod"],
  ["ctrl", "ctrl"],
  ["control", "ctrl"],
  ["meta", "meta"],
  ["cmd", "meta"],
  ["command", "meta"],
  ["alt", "alt"],
  ["option", "alt"],
  ["opt", "alt"],
  ["shift", "shift"],
]);

/** Other spellings, both in authored sources and in legacy `event.key` values. */
const KEY_ALIASES: ReadonlyMap<string, string> = new Map([
  [" ", "space"],
  ["spacebar", "space"],
  ["esc", "escape"],
  ["return", "enter"],
  ["del", "delete"],
  ["left", "arrowleft"],
  ["right", "arrowright"],
  ["up", "arrowup"],
  ["down", "arrowdown"],
  ["plus", "+"],
]);

interface NamedKey {
  readonly label: string;
  readonly aria: string;
}

const FUNCTION_KEYS = Array.from({ length: 12 }, (_, index) => `F${index + 1}`);

const NAMED_KEYS: ReadonlyMap<string, NamedKey> = new Map<string, NamedKey>([
  ["space", { label: "Space", aria: "Space" }],
  ["escape", { label: "Esc", aria: "Escape" }],
  ["enter", { label: "Enter", aria: "Enter" }],
  ["tab", { label: "Tab", aria: "Tab" }],
  ["backspace", { label: "Backspace", aria: "Backspace" }],
  ["delete", { label: "Delete", aria: "Delete" }],
  ["insert", { label: "Insert", aria: "Insert" }],
  ["home", { label: "Home", aria: "Home" }],
  ["end", { label: "End", aria: "End" }],
  ["pageup", { label: "Page Up", aria: "PageUp" }],
  ["pagedown", { label: "Page Down", aria: "PageDown" }],
  ["arrowleft", { label: "←", aria: "ArrowLeft" }],
  ["arrowright", { label: "→", aria: "ArrowRight" }],
  ["arrowup", { label: "↑", aria: "ArrowUp" }],
  ["arrowdown", { label: "↓", aria: "ArrowDown" }],
  ...FUNCTION_KEYS.map((name): [string, NamedKey] => [
    name.toLowerCase(),
    { label: name, aria: name },
  ]),
]);

const APPLE_PLATFORM = /mac|iphone|ipad|ipod/i;

/**
 * `platform` is preferred because it is harder to spoof than the user agent;
 * an empty string (some privacy modes) falls through to the user agent.
 */
export function detectPlatform(env: {
  platform?: string;
  userAgent?: string;
}): Platform {
  const source = env.platform || env.userAgent || "";
  return APPLE_PLATFORM.test(source) ? "apple" : "other";
}

function isSingleCharacter(key: string): boolean {
  return Array.from(key).length === 1;
}

/**
 * True for a single character without letter case: digits and punctuation.
 * Which of these need Shift depends on the keyboard layout ("?" is Shift+/ on
 * a US layout and Shift+ß on a German one), so the character itself is the
 * whole identity of the key and the Shift state carries no information.
 */
function ignoresShift(key: string): boolean {
  return isSingleCharacter(key) && key.toLowerCase() === key.toUpperCase();
}

function normalizeKey(key: string): string {
  const lower = key.toLowerCase();
  return KEY_ALIASES.get(lower) ?? lower;
}

function invalid(source: string, reason: string): Error {
  return new Error(`Invalid key combo "${source}": ${reason}.`);
}

/** Splits on "+", keeping a trailing "+" as the key so "mod++" works. */
function tokenize(source: string): string[] {
  const text = source.trim();
  if (text === "+") return ["+"];
  if (text.endsWith("++")) return [...text.slice(0, -2).split("+"), "+"];
  return text.split("+");
}

/**
 * Parses a combo source. A bad source is a programming error, so it throws
 * with the source in the message instead of returning a result object.
 */
export function parseCombo(source: string): KeyCombo {
  if (source.trim() === "") throw invalid(source, "it is empty");

  const tokens = tokenize(source).map((token) => token.trim().toLowerCase());
  if (tokens.some((token) => token === "")) {
    throw invalid(source, "it has an empty part");
  }

  const key = normalizeKey(tokens.at(-1) ?? "");
  if (MODIFIER_NAMES.has(key)) {
    throw invalid(source, `it must end with a key, not the modifier "${key}"`);
  }
  if (!isSingleCharacter(key) && !NAMED_KEYS.has(key)) {
    throw invalid(source, `"${key}" is not a known key`);
  }

  const held = new Set<Modifier>();
  for (const token of tokens.slice(0, -1)) {
    const modifier = MODIFIER_NAMES.get(token);
    if (modifier === undefined) {
      throw invalid(source, `"${token}" is not a modifier`);
    }
    if (held.has(modifier)) {
      throw invalid(source, `"${modifier}" is declared twice`);
    }
    held.add(modifier);
  }

  if (held.has("mod") && (held.has("ctrl") || held.has("meta"))) {
    throw invalid(
      source,
      '"mod" already stands for ctrl or meta, so it cannot be combined with them',
    );
  }
  if (held.has("shift") && ignoresShift(key)) {
    throw invalid(
      source,
      `shift cannot be declared with "${key}" because the character it produces depends on the keyboard layout; write the produced character instead`,
    );
  }

  return {
    key,
    mod: held.has("mod"),
    ctrl: held.has("ctrl"),
    meta: held.has("meta"),
    alt: held.has("alt"),
    shift: held.has("shift"),
  };
}

function wantsCtrl(combo: KeyCombo, platform: Platform): boolean {
  return combo.ctrl || (combo.mod && platform === "other");
}

function wantsMeta(combo: KeyCombo, platform: Platform): boolean {
  return combo.meta || (combo.mod && platform === "apple");
}

/** True when the combo is a key on its own, with no modifier at all. */
export function isBareKey(combo: KeyCombo): boolean {
  return !(combo.mod || combo.ctrl || combo.meta || combo.alt || combo.shift);
}

function keyFromCode(code: string | undefined): string | null {
  if (code === undefined) return null;
  const match = /^(?:Key([A-Z])|Digit(\d))$/.exec(code);
  const character = match?.[1] ?? match?.[2];
  return character === undefined ? null : character.toLowerCase();
}

/**
 * Exact match: every modifier the combo does not declare must be up. The one
 * exception is Shift for digits and punctuation, see `ignoresShift`.
 */
export function matchesCombo(
  combo: KeyCombo,
  event: KeyEventLike,
  platform: Platform,
): boolean {
  // Browser autofill dispatches keydown events that have no `key` at all.
  if (typeof event.key !== "string") return false;
  if (event.ctrlKey !== wantsCtrl(combo, platform)) return false;
  if (event.metaKey !== wantsMeta(combo, platform)) return false;
  if (event.altKey !== combo.alt) return false;

  const shiftMatches = event.shiftKey === combo.shift;
  if (normalizeKey(event.key) === combo.key) {
    return shiftMatches || ignoresShift(combo.key);
  }

  // Option on macOS turns letters and digits into other characters (Option+P
  // is "π"), so an Alt combo would never match by `key` there. The physical
  // key is the only thing left to compare, and for it the Shift state is
  // meaningful. Elsewhere Alt leaves `key` alone, and Ctrl+Alt is how AltGr
  // types characters such as "ą", which must not be read as Ctrl+Alt+A.
  return (
    platform === "apple" &&
    combo.alt &&
    shiftMatches &&
    keyFromCode(event.code) === combo.key
  );
}

function keyLabel(key: string): string {
  return NAMED_KEYS.get(key)?.label ?? key.toUpperCase();
}

/**
 * Keys to show for a combo, one entry per keycap: ["⌘", "K"] on Apple
 * platforms and ["Ctrl", "K"] elsewhere.
 */
export function formatCombo(combo: KeyCombo, platform: Platform): string[] {
  const ctrl = wantsCtrl(combo, platform);
  const meta = wantsMeta(combo, platform);
  // Apple's own menus order modifiers Control, Option, Shift, Command.
  const modifiers =
    platform === "apple"
      ? [ctrl && "⌃", combo.alt && "⌥", combo.shift && "⇧", meta && "⌘"]
      : [
          ctrl && "Ctrl",
          combo.alt && "Alt",
          combo.shift && "Shift",
          meta && "Meta",
        ];
  const shown = modifiers.filter((part): part is string => part !== false);
  return [...shown, keyLabel(combo.key)];
}

function ariaKey(key: string): string {
  // "+" separates the parts of an aria-keyshortcuts value, so it is spelled out.
  if (key === "+") return "Plus";
  return NAMED_KEYS.get(key)?.aria ?? key.toUpperCase();
}

/** One shortcut in the `aria-keyshortcuts` format, such as "Control+K". */
export function ariaKeyShortcuts(combo: KeyCombo, platform: Platform): string {
  const parts = [
    wantsCtrl(combo, platform) && "Control",
    combo.alt && "Alt",
    combo.shift && "Shift",
    wantsMeta(combo, platform) && "Meta",
  ].filter((part): part is string => part !== false);
  return [...parts, ariaKey(combo.key)].join("+");
}

/**
 * A stable identity for the key press a combo stands for on one platform:
 * "mod+k" and "ctrl+k" both give "ctrl+k" off Apple platforms. Two combos
 * with the same signature are triggered by the same key press.
 */
export function comboSignature(combo: KeyCombo, platform: Platform): string {
  const parts = [
    wantsCtrl(combo, platform) && "ctrl",
    combo.alt && "alt",
    combo.shift && "shift",
    wantsMeta(combo, platform) && "meta",
  ].filter((part): part is string => part !== false);
  return [...parts, combo.key === "+" ? "plus" : combo.key].join("+");
}
