import { describe, expect, it } from "vitest";

import { isInteractiveTarget, isTypingTarget, type TargetLike } from "./target";

interface FakeOptions {
  type?: string;
  isContentEditable?: boolean;
  attributes?: Record<string, string>;
  /** What `closest` returns, keyed by a fragment of the selector. */
  ancestors?: Record<string, TargetLike>;
}

/** A stand-in element. Tag names are upper case, as the DOM reports them. */
function element(tag: string, options: FakeOptions = {}): TargetLike {
  const attributes = new Map(Object.entries(options.attributes ?? {}));
  const ancestors = Object.entries(options.ancestors ?? {});
  return {
    tagName: tag.toUpperCase(),
    type: options.type,
    isContentEditable: options.isContentEditable ?? false,
    getAttribute: (name) => attributes.get(name) ?? null,
    closest: (selector) =>
      ancestors.find(([fragment]) => selector.includes(fragment))?.[1] ?? null,
  };
}

describe("isTypingTarget", () => {
  it.each(["textarea", "select"])("is true for %s", (tag) => {
    expect(isTypingTarget(element(tag))).toBe(true);
  });

  it.each([
    "text",
    "search",
    "email",
    "url",
    "tel",
    "password",
    "number",
    "date",
    "TEXT",
  ])("is true for input type %s", (type) => {
    expect(isTypingTarget(element("input", { type }))).toBe(true);
  });

  it.each([
    "button",
    "checkbox",
    "radio",
    "range",
    "color",
    "file",
    "submit",
    "reset",
    "image",
    "RANGE",
  ])("is false for input type %s", (type) => {
    expect(isTypingTarget(element("input", { type }))).toBe(false);
  });

  it("treats an input without a type as a text field", () => {
    expect(isTypingTarget(element("input"))).toBe(true);
  });

  it("reads the type attribute when there is no type property", () => {
    expect(
      isTypingTarget(element("input", { attributes: { type: "checkbox" } })),
    ).toBe(false);
    expect(
      isTypingTarget(element("input", { attributes: { type: "email" } })),
    ).toBe(true);
  });

  it("is true for contenteditable content", () => {
    expect(isTypingTarget(element("div", { isContentEditable: true }))).toBe(
      true,
    );
    expect(isTypingTarget(element("div", { isContentEditable: false }))).toBe(
      false,
    );
  });

  it.each(["textbox", "searchbox", "combobox", "spinbutton", "TextBox"])(
    "is true for role %s",
    (role) => {
      expect(isTypingTarget(element("div", { attributes: { role } }))).toBe(
        true,
      );
    },
  );

  it("reads a role fallback list", () => {
    expect(
      isTypingTarget(
        element("div", { attributes: { role: "searchbox textbox" } }),
      ),
    ).toBe(true);
    expect(
      isTypingTarget(
        element("div", { attributes: { role: "  none   textbox " } }),
      ),
    ).toBe(true);
  });

  it.each(["div", "button", "a", "body", "summary"])(
    "is false for %s",
    (tag) => {
      expect(isTypingTarget(element(tag))).toBe(false);
    },
  );

  it.each(["button", "slider", "tab", "option"])(
    "is false for role %s",
    (role) => {
      expect(isTypingTarget(element("div", { attributes: { role } }))).toBe(
        false,
      );
    },
  );

  it("is false for an object with none of the fields", () => {
    expect(isTypingTarget({})).toBe(false);
    expect(isInteractiveTarget({})).toBe(false);
  });

  describe("without isContentEditable (SVG elements, jsdom)", () => {
    function bare(
      attributes: Record<string, string>,
      host?: TargetLike,
    ): TargetLike {
      return {
        tagName: "DIV",
        getAttribute: (name) => attributes[name] ?? null,
        closest: (selector) =>
          selector === "[contenteditable]" ? (host ?? null) : null,
      };
    }

    it.each(["", "true", "plaintext-only", "TRUE"])(
      'is true when contenteditable is "%s"',
      (value) => {
        const self = bare({ contenteditable: value });
        expect(isTypingTarget({ ...self, closest: () => self })).toBe(true);
      },
    );

    it("inherits from the nearest element that sets the attribute", () => {
      const editableHost = bare({ contenteditable: "true" });
      const lockedHost = bare({ contenteditable: "false" });
      expect(isTypingTarget(bare({}, editableHost))).toBe(true);
      expect(isTypingTarget(bare({}, lockedHost))).toBe(false);
      expect(isTypingTarget(bare({}))).toBe(false);
    });

    it("reads its own attribute when closest is unavailable", () => {
      expect(
        isTypingTarget({
          tagName: "DIV",
          getAttribute: (name) => (name === "contenteditable" ? "" : null),
        }),
      ).toBe(true);
      expect(
        isTypingTarget({
          tagName: "DIV",
          getAttribute: (name) => (name === "contenteditable" ? "false" : null),
        }),
      ).toBe(false);
    });

    it("ignores a closest result that is not an element", () => {
      expect(
        isTypingTarget({ tagName: "DIV", closest: () => "not an element" }),
      ).toBe(false);
      expect(
        isTypingTarget({
          tagName: "DIV",
          closest: () => ({ getAttribute: 1 }),
        }),
      ).toBe(false);
    });
  });
});

describe("isInteractiveTarget", () => {
  it("is true for every typing target", () => {
    expect(isInteractiveTarget(element("textarea"))).toBe(true);
    expect(isInteractiveTarget(element("select"))).toBe(true);
    expect(isInteractiveTarget(element("input", { type: "text" }))).toBe(true);
    expect(
      isInteractiveTarget(element("div", { isContentEditable: true })),
    ).toBe(true);
    expect(
      isInteractiveTarget(element("div", { attributes: { role: "combobox" } })),
    ).toBe(true);
  });

  it.each(["checkbox", "radio", "range", "color", "button", "submit"])(
    "is true for input type %s",
    (type) => {
      expect(isInteractiveTarget(element("input", { type }))).toBe(true);
    },
  );

  it.each(["button", "summary"])("is true for %s", (tag) => {
    expect(isInteractiveTarget(element(tag))).toBe(true);
  });

  it("is true for a link only when it has an href", () => {
    expect(
      isInteractiveTarget(element("a", { attributes: { href: "/picker" } })),
    ).toBe(true);
    expect(
      isInteractiveTarget(element("a", { attributes: { href: "" } })),
    ).toBe(true);
    expect(isInteractiveTarget(element("a"))).toBe(false);
  });

  it.each([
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
    "Slider",
  ])("is true for role %s", (role) => {
    expect(isInteractiveTarget(element("div", { attributes: { role } }))).toBe(
      true,
    );
  });

  it.each(["presentation", "img", "group", "region", "tabpanel"])(
    "is false for role %s",
    (role) => {
      expect(
        isInteractiveTarget(element("div", { attributes: { role } })),
      ).toBe(false);
    },
  );

  it.each(["div", "body", "main", "p", "details"])("is false for %s", (tag) => {
    expect(isInteractiveTarget(element(tag))).toBe(false);
  });

  it.each([
    "dialog[open]",
    '[role="dialog"]',
    '[role="alertdialog"]',
    '[role="menu"]',
    '[role="listbox"]',
  ])("is true inside %s", (fragment) => {
    const inside = element("div", {
      ancestors: { [fragment]: element("div") },
    });
    expect(isInteractiveTarget(inside)).toBe(true);
    expect(isTypingTarget(inside)).toBe(false);
  });

  it("does not count a closed native dialog", () => {
    const selectors: string[] = [];
    const target: TargetLike = {
      tagName: "DIV",
      closest: (selector) => {
        selectors.push(selector);
        return null;
      },
    };
    expect(isInteractiveTarget(target)).toBe(false);
    const containerSelector = selectors.find((selector) =>
      selector.includes("dialog"),
    );
    expect(containerSelector).toContain("dialog[open]");
    expect(containerSelector).not.toMatch(/(^|,\s*)dialog(\s*,|$)/);
  });
});
