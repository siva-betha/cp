/**
 * Structural checks on the element a key event was aimed at. They decide
 * whether a global shortcut would steal a key the element needs itself.
 */

/** The part of a DOM `Element` these checks read. Any element satisfies it. */
export interface TargetLike {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  getAttribute?(name: string): string | null;
  closest?(selector: string): unknown;
}

const NON_TEXT_INPUT_TYPES: ReadonlySet<string> = new Set([
  "button",
  "checkbox",
  "radio",
  "range",
  "color",
  "file",
  "submit",
  "reset",
  "image",
]);

const TYPING_ROLES: ReadonlySet<string> = new Set([
  "textbox",
  "searchbox",
  "combobox",
  "spinbutton",
]);

const INTERACTIVE_ROLES: ReadonlySet<string> = new Set([
  "button",
  "link",
  "slider",
  "tab",
  "menuitem",
  "menuitemradio",
  "menuitemcheckbox",
  "option",
  "switch",
  "checkbox",
  "radio",
]);

const EDITABLE_VALUES: ReadonlySet<string> = new Set([
  "",
  "true",
  "plaintext-only",
]);

// A closed native dialog is still in the tree, so it needs [open]. Elements
// that carry the ARIA roles are only focusable while they are shown.
const OPEN_CONTAINER_SELECTOR =
  'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

function tagOf(target: TargetLike): string {
  return target.tagName?.toLowerCase() ?? "";
}

function attribute(target: TargetLike, name: string): string | null {
  return target.getAttribute?.(name) ?? null;
}

function hasRole(target: TargetLike, roles: ReadonlySet<string>): boolean {
  const value = attribute(target, "role");
  if (value === null) return false;
  // The attribute is a fallback list ("switch checkbox").
  return value
    .toLowerCase()
    .split(/\s+/)
    .some((role) => roles.has(role));
}

function readAttribute(node: unknown, name: string): string | null {
  if (typeof node !== "object" || node === null) return null;
  const getAttribute: unknown = Reflect.get(node, "getAttribute");
  if (typeof getAttribute !== "function") return null;
  const value: unknown = Reflect.apply(getAttribute, node, [name]);
  return typeof value === "string" ? value : null;
}

function isEditable(target: TargetLike): boolean {
  if (target.isContentEditable !== undefined) return target.isContentEditable;
  // SVG elements and jsdom have no isContentEditable, so resolve the
  // inherited state by hand: the nearest element that sets the attribute decides.
  const host = target.closest?.("[contenteditable]") ?? target;
  const value = readAttribute(host, "contenteditable");
  return value !== null && EDITABLE_VALUES.has(value.toLowerCase());
}

function inputType(target: TargetLike): string {
  const type = target.type ?? attribute(target, "type") ?? "";
  return type.toLowerCase();
}

/** True when keys pressed on the target are text input or type-ahead. */
export function isTypingTarget(target: TargetLike): boolean {
  const tag = tagOf(target);
  if (tag === "textarea" || tag === "select") return true;
  if (tag === "input") return !NON_TEXT_INPUT_TYPES.has(inputType(target));
  return isEditable(target) || hasRole(target, TYPING_ROLES);
}

/**
 * True when the target handles Space, Enter or the arrow keys itself, so a
 * bare shortcut on one of those keys must leave the event alone.
 */
export function isInteractiveTarget(target: TargetLike): boolean {
  if (isTypingTarget(target)) return true;

  const tag = tagOf(target);
  if (tag === "input" || tag === "button" || tag === "summary") return true;
  if (tag === "a" && attribute(target, "href") !== null) return true;
  if (hasRole(target, INTERACTIVE_ROLES)) return true;

  const container: unknown = target.closest?.(OPEN_CONTAINER_SELECTOR);
  return container !== null && container !== undefined;
}
