import { describe, expect, it } from "vitest";

import { matchesCombo, parseCombo, type KeyEventLike } from "./combo";

function press(
  key: string,
  held: Partial<Omit<KeyEventLike, "key">> = {},
): KeyEventLike {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...held,
  };
}

describe("matchesCombo", () => {
  it("maps mod to Meta on Apple platforms and Control elsewhere", () => {
    const modK = parseCombo("mod+k");
    expect(matchesCombo(modK, press("k", { metaKey: true }), "apple")).toBe(
      true,
    );
    expect(matchesCombo(modK, press("k", { ctrlKey: true }), "apple")).toBe(
      false,
    );
    expect(matchesCombo(modK, press("k", { ctrlKey: true }), "other")).toBe(
      true,
    );
    expect(matchesCombo(modK, press("k", { metaKey: true }), "other")).toBe(
      false,
    );
  });

  it("keeps explicit ctrl and meta the same on both platforms", () => {
    const ctrlK = parseCombo("ctrl+k");
    const metaK = parseCombo("meta+k");
    for (const platform of ["apple", "other"] as const) {
      expect(matchesCombo(ctrlK, press("k", { ctrlKey: true }), platform)).toBe(
        true,
      );
      expect(matchesCombo(ctrlK, press("k", { metaKey: true }), platform)).toBe(
        false,
      );
      expect(matchesCombo(metaK, press("k", { metaKey: true }), platform)).toBe(
        true,
      );
      expect(matchesCombo(metaK, press("k", { ctrlKey: true }), platform)).toBe(
        false,
      );
    }
  });

  it("rejects any modifier the combo does not declare", () => {
    const plain = parseCombo("l");
    expect(matchesCombo(plain, press("l"), "other")).toBe(true);
    expect(matchesCombo(plain, press("l", { ctrlKey: true }), "other")).toBe(
      false,
    );
    expect(matchesCombo(plain, press("l", { metaKey: true }), "other")).toBe(
      false,
    );
    expect(matchesCombo(plain, press("l", { altKey: true }), "other")).toBe(
      false,
    );
    expect(matchesCombo(plain, press("L", { shiftKey: true }), "other")).toBe(
      false,
    );

    const modK = parseCombo("mod+k");
    expect(
      matchesCombo(
        modK,
        press("K", { ctrlKey: true, shiftKey: true }),
        "other",
      ),
    ).toBe(false);
    expect(
      matchesCombo(modK, press("k", { ctrlKey: true, altKey: true }), "other"),
    ).toBe(false);
    expect(
      matchesCombo(modK, press("k", { ctrlKey: true, metaKey: true }), "other"),
    ).toBe(false);
  });

  it("requires every modifier the combo declares", () => {
    const redo = parseCombo("mod+shift+z");
    expect(
      matchesCombo(
        redo,
        press("Z", { ctrlKey: true, shiftKey: true }),
        "other",
      ),
    ).toBe(true);
    expect(matchesCombo(redo, press("z", { ctrlKey: true }), "other")).toBe(
      false,
    );
    expect(matchesCombo(redo, press("Z", { shiftKey: true }), "other")).toBe(
      false,
    );

    const ctrlAltP = parseCombo("ctrl+alt+p");
    expect(
      matchesCombo(
        ctrlAltP,
        press("p", { ctrlKey: true, altKey: true }),
        "other",
      ),
    ).toBe(true);
    expect(matchesCombo(ctrlAltP, press("p", { ctrlKey: true }), "other")).toBe(
      false,
    );
  });

  it("compares letters without regard to case", () => {
    // Caps Lock reports an uppercase key without Shift.
    expect(matchesCombo(parseCombo("l"), press("L"), "other")).toBe(true);
    expect(
      matchesCombo(
        parseCombo("shift+z"),
        press("z", { shiftKey: true }),
        "other",
      ),
    ).toBe(true);
  });

  it("requires Shift for a letter combo that declares it", () => {
    const shiftZ = parseCombo("shift+z");
    expect(matchesCombo(shiftZ, press("Z", { shiftKey: true }), "other")).toBe(
      true,
    );
    expect(matchesCombo(shiftZ, press("z"), "other")).toBe(false);
  });

  it('matches "?" whatever the Shift state is', () => {
    const help = parseCombo("?");
    expect(matchesCombo(help, press("?", { shiftKey: true }), "other")).toBe(
      true,
    );
    expect(matchesCombo(help, press("?"), "other")).toBe(true);
    expect(matchesCombo(help, press("?", { shiftKey: true }), "apple")).toBe(
      true,
    );
    expect(matchesCombo(help, press("/"), "other")).toBe(false);
    expect(
      matchesCombo(
        help,
        press("?", { shiftKey: true, ctrlKey: true }),
        "other",
      ),
    ).toBe(false);
  });

  it("ignores Shift for digits, which need it on some layouts", () => {
    const one = parseCombo("1");
    expect(matchesCombo(one, press("1"), "other")).toBe(true);
    expect(matchesCombo(one, press("1", { shiftKey: true }), "other")).toBe(
      true,
    );
    expect(matchesCombo(one, press("!", { shiftKey: true }), "other")).toBe(
      false,
    );
  });

  it("matches named keys and the space bar", () => {
    expect(matchesCombo(parseCombo("space"), press(" "), "other")).toBe(true);
    expect(matchesCombo(parseCombo("space"), press("Spacebar"), "other")).toBe(
      true,
    );
    expect(
      matchesCombo(
        parseCombo("space"),
        press(" ", { shiftKey: true }),
        "other",
      ),
    ).toBe(false);
    expect(matchesCombo(parseCombo("escape"), press("Escape"), "other")).toBe(
      true,
    );
    expect(matchesCombo(parseCombo("escape"), press("Esc"), "other")).toBe(
      true,
    );
    expect(
      matchesCombo(parseCombo("arrowleft"), press("ArrowLeft"), "other"),
    ).toBe(true);
    expect(
      matchesCombo(parseCombo("arrowleft"), press("ArrowRight"), "other"),
    ).toBe(false);
    expect(
      matchesCombo(
        parseCombo("shift+arrowright"),
        press("ArrowRight", { shiftKey: true }),
        "other",
      ),
    ).toBe(true);
    expect(
      matchesCombo(
        parseCombo("shift+arrowright"),
        press("ArrowRight"),
        "other",
      ),
    ).toBe(false);
    expect(
      matchesCombo(parseCombo("+"), press("+", { shiftKey: true }), "other"),
    ).toBe(true);
  });

  it("falls back to the physical key for Alt combos on Apple platforms", () => {
    const altP = parseCombo("alt+p");
    // Option+P on macOS produces "π".
    expect(
      matchesCombo(altP, press("π", { altKey: true, code: "KeyP" }), "apple"),
    ).toBe(true);
    expect(
      matchesCombo(altP, press("π", { altKey: true, code: "KeyO" }), "apple"),
    ).toBe(false);
    expect(matchesCombo(altP, press("π", { altKey: true }), "apple")).toBe(
      false,
    );
    expect(
      matchesCombo(
        altP,
        press("∏", { altKey: true, shiftKey: true, code: "KeyP" }),
        "apple",
      ),
    ).toBe(false);
    expect(
      matchesCombo(
        parseCombo("alt+1"),
        press("¡", { altKey: true, code: "Digit1" }),
        "apple",
      ),
    ).toBe(true);
  });

  it("does not read an AltGr character as a Ctrl+Alt combo", () => {
    // AltGr reports Control and Alt; AltGr+A types "ą" on a Polish layout.
    const ctrlAltA = parseCombo("ctrl+alt+a");
    const altGrA = press("ą", { ctrlKey: true, altKey: true, code: "KeyA" });
    expect(matchesCombo(ctrlAltA, altGrA, "other")).toBe(false);
    expect(
      matchesCombo(
        ctrlAltA,
        press("a", { ctrlKey: true, altKey: true, code: "KeyA" }),
        "other",
      ),
    ).toBe(true);
  });

  it("never matches an event without a key", () => {
    const autofill = {
      ...press("l"),
      key: undefined,
    } as unknown as KeyEventLike;
    expect(matchesCombo(parseCombo("l"), autofill, "other")).toBe(false);
  });

  it("never uses the physical key without Alt", () => {
    // On a Dvorak layout the key labelled K sits at the QWERTY V position.
    expect(
      matchesCombo(
        parseCombo("mod+k"),
        press("v", { metaKey: true, code: "KeyK" }),
        "apple",
      ),
    ).toBe(false);
  });
});
