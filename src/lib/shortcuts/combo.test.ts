import { describe, expect, it } from "vitest";

import {
  ariaKeyShortcuts,
  comboSignature,
  detectPlatform,
  formatCombo,
  isBareKey,
  parseCombo,
  type KeyCombo,
} from "./combo";

function combo(
  key: string,
  held: Partial<Omit<KeyCombo, "key">> = {},
): KeyCombo {
  return {
    key,
    mod: false,
    ctrl: false,
    meta: false,
    alt: false,
    shift: false,
    ...held,
  };
}

describe("detectPlatform", () => {
  it.each([
    [{ platform: "MacIntel" }, "apple"],
    [{ platform: "macOS" }, "apple"],
    [{ platform: "iPhone" }, "apple"],
    [{ platform: "iPad" }, "apple"],
    [{ platform: "iPod touch" }, "apple"],
    [{ platform: "Win32" }, "other"],
    [{ platform: "Linux x86_64" }, "other"],
    [{ platform: "Linux armv8l" }, "other"],
    [{}, "other"],
  ] as const)("%o is %s", (env, expected) => {
    expect(detectPlatform(env)).toBe(expected);
  });

  it("falls back to the user agent when platform is missing or empty", () => {
    const mac =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
    const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0";
    expect(detectPlatform({ userAgent: mac })).toBe("apple");
    expect(detectPlatform({ platform: "", userAgent: mac })).toBe("apple");
    expect(detectPlatform({ userAgent: windows })).toBe("other");
    expect(
      detectPlatform({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)",
      }),
    ).toBe("apple");
  });

  it("trusts platform over the user agent", () => {
    expect(detectPlatform({ platform: "Win32", userAgent: "Macintosh" })).toBe(
      "other",
    );
  });
});

describe("parseCombo", () => {
  it.each([
    ["mod+k", combo("k", { mod: true })],
    ["mod+shift+z", combo("z", { mod: true, shift: true })],
    ["ctrl+alt+p", combo("p", { ctrl: true, alt: true })],
    ["space", combo("space")],
    ["?", combo("?")],
    ["l", combo("l")],
    ["escape", combo("escape")],
    ["arrowleft", combo("arrowleft")],
    ["shift+arrowright", combo("arrowright", { shift: true })],
    ["meta+enter", combo("enter", { meta: true })],
    ["1", combo("1")],
    ["mod+/", combo("/", { mod: true })],
    ["f2", combo("f2")],
  ])("parses %s", (source, expected) => {
    expect(parseCombo(source)).toEqual(expected);
  });

  it("ignores case, surrounding spaces and modifier order", () => {
    expect(parseCombo(" Shift + Mod + Z ")).toEqual(parseCombo("mod+shift+z"));
    expect(parseCombo("ArrowLeft")).toEqual(combo("arrowleft"));
    expect(parseCombo("K")).toEqual(combo("k"));
  });

  it.each([
    ["esc", "escape"],
    ["return", "enter"],
    ["spacebar", "space"],
    ["del", "delete"],
    ["left", "arrowleft"],
    ["right", "arrowright"],
    ["up", "arrowup"],
    ["down", "arrowdown"],
    ["plus", "+"],
  ])("normalizes the key name %s to %s", (source, key) => {
    expect(parseCombo(source).key).toBe(key);
  });

  it.each([
    ["control+k", { ctrl: true }],
    ["cmd+k", { meta: true }],
    ["command+k", { meta: true }],
    ["option+k", { alt: true }],
    ["opt+k", { alt: true }],
  ])("accepts the modifier alias in %s", (source, held) => {
    expect(parseCombo(source)).toEqual(combo("k", held));
  });

  it("reads a literal plus as the key", () => {
    expect(parseCombo("+")).toEqual(combo("+"));
    expect(parseCombo("mod++")).toEqual(combo("+", { mod: true }));
    expect(parseCombo("mod+plus")).toEqual(combo("+", { mod: true }));
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["mod+", "empty part"],
    ["+k", "empty part"],
    ["mod++k", "empty part"],
    ["shift", "must end with a key"],
    ["mod+shift", "must end with a key"],
    ["hyper+k", '"hyper" is not a modifier'],
    ["k+mod", "must end with a key"],
    ["mod+kk", '"kk" is not a known key'],
    ["constructor", '"constructor" is not a known key'],
    ["mod+mod+k", "declared twice"],
    ["ctrl+control+k", "declared twice"],
    ["mod+ctrl+k", "cannot be combined"],
    ["mod+meta+k", "cannot be combined"],
    ["shift+?", "shift cannot be declared"],
    ["mod+shift+1", "shift cannot be declared"],
  ])("rejects %j and names it", (source, reason) => {
    expect(() => parseCombo(source)).toThrow(
      `Invalid key combo ${JSON.stringify(source)}`,
    );
    expect(() => parseCombo(source)).toThrow(reason);
  });
});

describe("isBareKey", () => {
  it("is true only without any modifier", () => {
    expect(isBareKey(parseCombo("space"))).toBe(true);
    expect(isBareKey(parseCombo("?"))).toBe(true);
    expect(isBareKey(parseCombo("shift+space"))).toBe(false);
    expect(isBareKey(parseCombo("mod+k"))).toBe(false);
    expect(isBareKey(parseCombo("ctrl+k"))).toBe(false);
    expect(isBareKey(parseCombo("meta+k"))).toBe(false);
    expect(isBareKey(parseCombo("alt+k"))).toBe(false);
  });
});

describe("formatCombo", () => {
  it.each([
    ["mod+k", ["⌘", "K"], ["Ctrl", "K"]],
    ["mod+shift+z", ["⇧", "⌘", "Z"], ["Ctrl", "Shift", "Z"]],
    ["ctrl+alt+p", ["⌃", "⌥", "P"], ["Ctrl", "Alt", "P"]],
    ["meta+k", ["⌘", "K"], ["Meta", "K"]],
    ["?", ["?"], ["?"]],
    ["l", ["L"], ["L"]],
    ["space", ["Space"], ["Space"]],
    ["escape", ["Esc"], ["Esc"]],
    ["arrowleft", ["←"], ["←"]],
    ["arrowright", ["→"], ["→"]],
    ["arrowup", ["↑"], ["↑"]],
    ["arrowdown", ["↓"], ["↓"]],
    ["shift+arrowright", ["⇧", "→"], ["Shift", "→"]],
    ["mod+enter", ["⌘", "Enter"], ["Ctrl", "Enter"]],
    ["pageup", ["Page Up"], ["Page Up"]],
    ["f2", ["F2"], ["F2"]],
    ["mod++", ["⌘", "+"], ["Ctrl", "+"]],
  ])("formats %s", (source, apple, other) => {
    expect(formatCombo(parseCombo(source), "apple")).toEqual(apple);
    expect(formatCombo(parseCombo(source), "other")).toEqual(other);
  });

  it("orders all four Apple modifiers as the system menus do", () => {
    expect(
      formatCombo(
        combo("k", { ctrl: true, alt: true, shift: true, meta: true }),
        "apple",
      ),
    ).toEqual(["⌃", "⌥", "⇧", "⌘", "K"]);
    expect(
      formatCombo(
        combo("k", { ctrl: true, alt: true, shift: true, meta: true }),
        "other",
      ),
    ).toEqual(["Ctrl", "Alt", "Shift", "Meta", "K"]);
  });
});

describe("ariaKeyShortcuts", () => {
  it.each([
    ["mod+k", "Meta+K", "Control+K"],
    ["mod+shift+z", "Shift+Meta+Z", "Control+Shift+Z"],
    ["ctrl+alt+p", "Control+Alt+P", "Control+Alt+P"],
    ["?", "?", "?"],
    ["l", "L", "L"],
    ["space", "Space", "Space"],
    ["escape", "Escape", "Escape"],
    ["arrowleft", "ArrowLeft", "ArrowLeft"],
    ["shift+arrowright", "Shift+ArrowRight", "Shift+ArrowRight"],
    ["pagedown", "PageDown", "PageDown"],
    ["f2", "F2", "F2"],
    ["mod++", "Meta+Plus", "Control+Plus"],
  ])("writes %s", (source, apple, other) => {
    expect(ariaKeyShortcuts(parseCombo(source), "apple")).toBe(apple);
    expect(ariaKeyShortcuts(parseCombo(source), "other")).toBe(other);
  });
});

describe("comboSignature", () => {
  it("resolves mod per platform", () => {
    expect(comboSignature(parseCombo("mod+k"), "apple")).toBe("meta+k");
    expect(comboSignature(parseCombo("mod+k"), "other")).toBe("ctrl+k");
  });

  it("is the same for different spellings of one key press", () => {
    expect(comboSignature(parseCombo("Shift+Control+Z"), "other")).toBe(
      comboSignature(parseCombo("mod+shift+z"), "other"),
    );
    expect(comboSignature(parseCombo("cmd+k"), "apple")).toBe(
      comboSignature(parseCombo("mod+k"), "apple"),
    );
    expect(comboSignature(parseCombo("esc"), "apple")).toBe("escape");
  });

  it("differs when the key press differs", () => {
    expect(comboSignature(parseCombo("ctrl+k"), "apple")).not.toBe(
      comboSignature(parseCombo("mod+k"), "apple"),
    );
    expect(comboSignature(parseCombo("z"), "other")).not.toBe(
      comboSignature(parseCombo("shift+z"), "other"),
    );
    expect(comboSignature(parseCombo("mod++"), "other")).toBe("ctrl+plus");
  });
});
