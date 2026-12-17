import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TargetLike } from "@/lib/shortcuts/target";

import {
  commandCombos,
  commandStore,
  findShortcutConflicts,
  getCommands,
  getPaletteCommands,
  isCommandEnabled,
  registerCommands,
  resolveCommand,
  subscribeCommands,
  type Command,
  type ShortcutEvent,
} from "./command-store";

function command(id: string, extra: Partial<Command> = {}): Command {
  return { id, title: id, group: "Tools", run: () => {}, ...extra };
}

function press(key: string, extra: Partial<ShortcutEvent> = {}): ShortcutEvent {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...extra,
  };
}

function element(
  tag: string,
  attributes: Record<string, string> = {},
): TargetLike {
  return {
    tagName: tag.toUpperCase(),
    isContentEditable: false,
    getAttribute: (name) => attributes[name] ?? null,
    closest: () => null,
  };
}

const body = element("body");
const textField = element("input", { type: "text" });
const button = element("button");

function ids(): string[] {
  return getCommands().map((entry) => entry.id);
}

beforeEach(() => {
  commandStore.setState(commandStore.getInitialState(), true);
});

describe("registerCommands", () => {
  it("lists commands in registration order", () => {
    registerCommands([command("a"), command("b")]);
    registerCommands([command("c")]);
    expect(ids()).toEqual(["a", "b", "c"]);
  });

  it("removes exactly its own commands when unregistered", () => {
    const removeFirst = registerCommands([command("a"), command("b")]);
    const removeSecond = registerCommands([command("c")]);
    removeFirst();
    expect(ids()).toEqual(["c"]);
    removeSecond();
    expect(ids()).toEqual([]);
    expect(commandStore.getState().registrations).toEqual([]);
  });

  it("shadows an earlier command with the same id until unregistered", () => {
    const global = command("palette.randomize", { title: "Global" });
    const page = command("palette.randomize", { title: "Page" });
    registerCommands([global]);
    const removePage = registerCommands([page]);

    expect(getCommands()).toEqual([page]);
    removePage();
    expect(getCommands()).toEqual([global]);
  });

  it("keeps a stack per id, whatever order the layers are removed in", () => {
    const first = command("x", { title: "first" });
    const second = command("x", { title: "second" });
    const third = command("x", { title: "third" });
    registerCommands([first]);
    const removeSecond = registerCommands([second]);
    const removeThird = registerCommands([third]);

    expect(getCommands()).toEqual([third]);
    removeSecond();
    expect(getCommands()).toEqual([third]);
    removeThird();
    expect(getCommands()).toEqual([first]);
  });

  it("orders an overriding command by its own registration", () => {
    registerCommands([command("a"), command("b"), command("c")]);
    const override = command("b", { title: "override" });
    const remove = registerCommands([override]);
    expect(ids()).toEqual(["a", "c", "b"]);
    expect(getCommands()[2]).toBe(override);
    remove();
    expect(ids()).toEqual(["a", "b", "c"]);
  });

  it("ignores a second call to the unregister function", () => {
    const remove = registerCommands([command("a")]);
    registerCommands([command("b")]);
    remove();
    const listener = vi.fn();
    const unsubscribe = subscribeCommands(listener);
    remove();
    expect(ids()).toEqual(["b"]);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("rejects a malformed shortcut and registers nothing", () => {
    expect(() =>
      registerCommands([command("ok"), command("bad", { shortcut: "mod+" })]),
    ).toThrow('Invalid key combo "mod+"');
    expect(ids()).toEqual([]);
  });

  it("rejects the same id twice in one call", () => {
    expect(() => registerCommands([command("a"), command("a")])).toThrow(
      'Command "a" appears twice',
    );
    expect(ids()).toEqual([]);
  });

  it("does nothing for an empty list", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCommands(listener);
    const remove = registerCommands([]);
    remove();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});

describe("getCommands and subscribeCommands", () => {
  it("returns the same array until registrations change", () => {
    registerCommands([command("a")]);
    const before = getCommands();
    expect(getCommands()).toBe(before);
    expect(commandStore.getState().commands).toBe(before);

    registerCommands([command("b")]);
    expect(getCommands()).not.toBe(before);
    expect(before.map((entry) => entry.id)).toEqual(["a"]);
  });

  it("notifies on register and unregister, and stops after unsubscribing", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCommands(listener);

    const remove = registerCommands([command("a")]);
    expect(listener).toHaveBeenCalledTimes(1);
    remove();
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    registerCommands([command("b")]);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("includes hidden and disabled commands", () => {
    registerCommands([
      command("hidden", { hidden: true }),
      command("off", { enabled: () => false }),
    ]);
    expect(ids()).toEqual(["hidden", "off"]);
  });
});

describe("getPaletteCommands", () => {
  it("leaves out hidden and disabled commands", () => {
    registerCommands([
      command("shown"),
      command("hidden", { hidden: true }),
      command("off", { enabled: () => false }),
      command("on", { enabled: () => true }),
    ]);
    expect(getPaletteCommands().map((entry) => entry.id)).toEqual([
      "shown",
      "on",
    ]);
  });

  it("evaluates enabled on every call", () => {
    let available = false;
    registerCommands([command("undo", { enabled: () => available })]);
    expect(getPaletteCommands()).toEqual([]);
    available = true;
    expect(getPaletteCommands().map((entry) => entry.id)).toEqual(["undo"]);
  });
});

describe("isCommandEnabled and commandCombos", () => {
  it("treats a command without enabled as enabled", () => {
    expect(isCommandEnabled(command("a"))).toBe(true);
    expect(isCommandEnabled(command("a", { enabled: () => true }))).toBe(true);
    expect(isCommandEnabled(command("a", { enabled: () => false }))).toBe(
      false,
    );
  });

  it("parses one source, several sources or none", () => {
    expect(commandCombos(command("a"))).toEqual([]);
    expect(
      commandCombos(command("a", { shortcut: "?" })).map((c) => c.key),
    ).toEqual(["?"]);
    expect(
      commandCombos(command("a", { shortcut: ["mod+z", "mod+y"] })).map(
        (c) => c.key,
      ),
    ).toEqual(["z", "y"]);
    expect(() => commandCombos(command("a", { shortcut: ["l", ""] }))).toThrow(
      'Invalid key combo ""',
    );
  });
});

describe("resolveCommand", () => {
  it("returns the command whose shortcut matches", () => {
    const lock = command("lock", { shortcut: "l" });
    registerCommands([lock, command("help", { shortcut: "?" })]);
    expect(resolveCommand(press("l"), body, "other")).toBe(lock);
    expect(resolveCommand(press("x"), body, "other")).toBeNull();
  });

  it("works without a target", () => {
    const lock = command("lock", { shortcut: "l" });
    registerCommands([lock]);
    expect(resolveCommand(press("l"), null, "other")).toBe(lock);
  });

  it("ignores commands without a shortcut", () => {
    registerCommands([command("plain")]);
    expect(resolveCommand(press("p"), body, "other")).toBeNull();
  });

  it("resolves mod for the platform", () => {
    const open = command("palette.open", { shortcut: "mod+k" });
    registerCommands([open]);
    expect(resolveCommand(press("k", { metaKey: true }), body, "apple")).toBe(
      open,
    );
    expect(
      resolveCommand(press("k", { ctrlKey: true }), body, "apple"),
    ).toBeNull();
    expect(resolveCommand(press("k", { ctrlKey: true }), body, "other")).toBe(
      open,
    );
    expect(
      resolveCommand(press("k", { metaKey: true }), body, "other"),
    ).toBeNull();
  });

  it("matches any of several shortcuts", () => {
    const redo = command("redo", { shortcut: ["mod+shift+z", "mod+y"] });
    registerCommands([redo]);
    expect(
      resolveCommand(
        press("Z", { ctrlKey: true, shiftKey: true }),
        body,
        "other",
      ),
    ).toBe(redo);
    expect(resolveCommand(press("y", { ctrlKey: true }), body, "other")).toBe(
      redo,
    );
    expect(
      resolveCommand(press("z", { ctrlKey: true }), body, "other"),
    ).toBeNull();
  });

  it("fires nothing when the event was already handled", () => {
    registerCommands([command("lock", { shortcut: "l" })]);
    expect(
      resolveCommand(press("l", { defaultPrevented: true }), body, "other"),
    ).toBeNull();
  });

  it("fires nothing during IME composition", () => {
    registerCommands([command("lock", { shortcut: "l", allowInInputs: true })]);
    expect(
      resolveCommand(press("l", { isComposing: true }), textField, "other"),
    ).toBeNull();
  });

  it("fires nothing on key repeat", () => {
    registerCommands([command("random", { shortcut: "space" })]);
    expect(
      resolveCommand(press(" ", { repeat: true }), body, "other"),
    ).toBeNull();
    expect(
      resolveCommand(press(" ", { repeat: false }), body, "other"),
    ).not.toBeNull();
  });

  describe("while typing", () => {
    it("fires only commands that allow it", () => {
      const lock = command("lock", { shortcut: "l" });
      const open = command("palette.open", {
        shortcut: "mod+k",
        allowInInputs: true,
      });
      const save = command("save", { shortcut: "mod+s" });
      registerCommands([lock, open, save]);

      expect(resolveCommand(press("l"), textField, "other")).toBeNull();
      expect(
        resolveCommand(press("s", { ctrlKey: true }), textField, "other"),
      ).toBeNull();
      expect(
        resolveCommand(press("k", { ctrlKey: true }), textField, "other"),
      ).toBe(open);
      expect(resolveCommand(press("l"), body, "other")).toBe(lock);
    });

    it.each([
      ["textarea", element("textarea")],
      ["select", element("select")],
      ["contenteditable", { ...element("div"), isContentEditable: true }],
      ["role textbox", element("div", { role: "textbox" })],
      ["role combobox", element("button", { role: "combobox" })],
    ])("treats %s as a typing target", (_name, target) => {
      registerCommands([command("help", { shortcut: "?" })]);
      expect(
        resolveCommand(press("?", { shiftKey: true }), target, "other"),
      ).toBeNull();
    });

    it("falls through to an older command that allows inputs", () => {
      const older = command("older", {
        shortcut: "mod+k",
        allowInInputs: true,
      });
      registerCommands([older]);
      registerCommands([command("newer", { shortcut: "mod+k" })]);
      expect(
        resolveCommand(press("k", { ctrlKey: true }), textField, "other"),
      ).toBe(older);
    });

    it("still leaves Space, Enter and arrows to the field", () => {
      registerCommands([
        command("random", { shortcut: "space", allowInInputs: true }),
        command("escape", { shortcut: "escape", allowInInputs: true }),
      ]);
      expect(resolveCommand(press(" "), textField, "other")).toBeNull();
      expect(
        resolveCommand(press("Escape"), textField, "other"),
      ).not.toBeNull();
    });
  });

  describe("on an interactive target", () => {
    it.each([
      ["space", " "],
      ["enter", "Enter"],
      ["arrowleft", "ArrowLeft"],
      ["arrowright", "ArrowRight"],
      ["arrowup", "ArrowUp"],
      ["arrowdown", "ArrowDown"],
    ])("leaves a bare %s to the widget", (shortcut, key) => {
      const widgetKey = command("widget-key", { shortcut });
      registerCommands([widgetKey]);
      expect(resolveCommand(press(key), button, "other")).toBeNull();
      expect(resolveCommand(press(key), body, "other")).toBe(widgetKey);
    });

    it.each([
      ["link", element("a", { href: "/contrast" })],
      ["slider", element("div", { role: "slider" })],
      ["tab", element("div", { role: "tab" })],
      ["checkbox input", element("input", { type: "checkbox" })],
      ["range input", element("input", { type: "range" })],
      ["summary", element("summary")],
      ["inside a dialog", { ...element("div"), closest: () => element("div") }],
    ])("covers %s", (_name, target) => {
      registerCommands([command("random", { shortcut: "space" })]);
      expect(resolveCommand(press(" "), target, "other")).toBeNull();
    });

    it("still fires other bare keys", () => {
      const lock = command("lock", { shortcut: "l" });
      const help = command("help", { shortcut: "?" });
      const close = command("close", { shortcut: "escape" });
      registerCommands([lock, help, close]);
      expect(resolveCommand(press("l"), button, "other")).toBe(lock);
      expect(
        resolveCommand(press("?", { shiftKey: true }), button, "other"),
      ).toBe(help);
      expect(resolveCommand(press("Escape"), button, "other")).toBe(close);
    });

    it("still fires Space, Enter and arrows that carry a modifier", () => {
      const move = command("move", { shortcut: "shift+arrowright" });
      const submit = command("submit", { shortcut: "mod+enter" });
      registerCommands([move, submit]);
      expect(
        resolveCommand(
          press("ArrowRight", { shiftKey: true }),
          button,
          "other",
        ),
      ).toBe(move);
      expect(
        resolveCommand(press("Enter", { ctrlKey: true }), button, "other"),
      ).toBe(submit);
    });

    it("judges each shortcut of a command separately", () => {
      const random = command("random", { shortcut: ["space", "r"] });
      registerCommands([random]);
      expect(resolveCommand(press(" "), button, "other")).toBeNull();
      expect(resolveCommand(press("r"), button, "other")).toBe(random);
    });
  });

  describe("disabled commands", () => {
    it("skips a command whose enabled returns false", () => {
      let canUndo = false;
      const undo = command("undo", {
        shortcut: "mod+z",
        enabled: () => canUndo,
      });
      registerCommands([undo]);
      expect(
        resolveCommand(press("z", { ctrlKey: true }), body, "other"),
      ).toBeNull();
      canUndo = true;
      expect(resolveCommand(press("z", { ctrlKey: true }), body, "other")).toBe(
        undo,
      );
    });

    it("falls through to an older enabled command on the same shortcut", () => {
      const older = command("older", { shortcut: "l" });
      registerCommands([older]);
      registerCommands([
        command("newer", { shortcut: "l", enabled: () => false }),
      ]);
      expect(resolveCommand(press("l"), body, "other")).toBe(older);
    });

    it("does not ask commands that do not match", () => {
      const enabled = vi.fn(() => true);
      registerCommands([command("other", { shortcut: "o", enabled })]);
      resolveCommand(press("l"), body, "other");
      expect(enabled).not.toHaveBeenCalled();
    });
  });

  describe("when several commands match", () => {
    it("prefers the most recently registered", () => {
      const older = command("older", { shortcut: "l" });
      const newer = command("newer", { shortcut: "l" });
      registerCommands([older]);
      const removeNewer = registerCommands([newer]);
      expect(resolveCommand(press("l"), body, "other")).toBe(newer);
      removeNewer();
      expect(resolveCommand(press("l"), body, "other")).toBe(older);
    });

    it("prefers the later command within one registration", () => {
      const first = command("first", { shortcut: "l" });
      const second = command("second", { shortcut: "l" });
      registerCommands([first, second]);
      expect(resolveCommand(press("l"), body, "other")).toBe(second);
    });

    it("never fires a shadowed command", () => {
      registerCommands([command("random", { shortcut: "space" })]);
      const override = command("random", { shortcut: "r" });
      const remove = registerCommands([override]);

      expect(resolveCommand(press(" "), body, "other")).toBeNull();
      expect(resolveCommand(press("r"), body, "other")).toBe(override);
      remove();
      expect(resolveCommand(press(" "), body, "other")?.id).toBe("random");
    });

    it("does not fall back to a shadowed command when the override is disabled", () => {
      registerCommands([command("random", { shortcut: "space" })]);
      registerCommands([
        command("random", { shortcut: "space", enabled: () => false }),
      ]);
      expect(resolveCommand(press(" "), body, "other")).toBeNull();
    });
  });
});

describe("findShortcutConflicts", () => {
  it("finds nothing when every combo is distinct", () => {
    expect(
      findShortcutConflicts(
        [
          command("a", { shortcut: "l" }),
          command("b", { shortcut: "shift+l" }),
          command("c", { shortcut: "mod+l" }),
          command("d"),
        ],
        "other",
      ),
    ).toEqual([]);
  });

  it("reports each pair that shares a combo", () => {
    expect(
      findShortcutConflicts(
        [
          command("a", { shortcut: "l" }),
          command("b", { shortcut: ["x", "L"] }),
          command("c", { shortcut: "l" }),
        ],
        "other",
      ),
    ).toEqual([
      { combo: "l", ids: ["a", "b"] },
      { combo: "l", ids: ["a", "c"] },
      { combo: "l", ids: ["b", "c"] },
    ]);
  });

  it("depends on the platform", () => {
    const commands = [
      command("palette", { shortcut: "mod+k" }),
      command("link", { shortcut: "ctrl+k" }),
      command("clear", { shortcut: "meta+k" }),
    ];
    expect(findShortcutConflicts(commands, "other")).toEqual([
      { combo: "ctrl+k", ids: ["palette", "link"] },
    ]);
    expect(findShortcutConflicts(commands, "apple")).toEqual([
      { combo: "meta+k", ids: ["palette", "clear"] },
    ]);
  });

  it("treats different spellings of one combo as the same", () => {
    expect(
      findShortcutConflicts(
        [
          command("a", { shortcut: "esc" }),
          command("b", { shortcut: "Escape" }),
        ],
        "apple",
      ),
    ).toEqual([{ combo: "escape", ids: ["a", "b"] }]);
  });

  it("does not report a command against itself or its shadow", () => {
    expect(
      findShortcutConflicts(
        [
          command("a", { shortcut: ["mod+k", "ctrl+k"] }),
          command("a", { shortcut: "mod+k" }),
        ],
        "other",
      ),
    ).toEqual([]);
  });

  it("reports a pair once per shared combo", () => {
    expect(
      findShortcutConflicts(
        [
          command("a", { shortcut: ["z", "y"] }),
          command("b", { shortcut: ["z", "y"] }),
        ],
        "other",
      ),
    ).toEqual([
      { combo: "z", ids: ["a", "b"] },
      { combo: "y", ids: ["a", "b"] },
    ]);
  });

  it("throws on a malformed shortcut", () => {
    expect(() =>
      findShortcutConflicts([command("a", { shortcut: "mod+mod+k" })], "other"),
    ).toThrow('Invalid key combo "mod+mod+k"');
  });
});
