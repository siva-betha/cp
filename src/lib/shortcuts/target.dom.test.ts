import { afterEach, describe, expect, it } from "vitest";

import { isInteractiveTarget, isTypingTarget } from "./target";

// Real elements: proves that a DOM element satisfies TargetLike without a
// cast and that the selectors are valid CSS.

function mount(html: string): Element {
  document.body.innerHTML = html;
  const target = document.querySelector("[data-target]");
  if (target === null) throw new Error("The fixture has no [data-target].");
  return target;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("isTypingTarget on DOM elements", () => {
  it.each([
    "<textarea data-target></textarea>",
    "<select data-target></select>",
    "<input data-target>",
    '<input data-target type="search">',
    '<div data-target role="textbox" tabindex="0"></div>',
    "<div data-target contenteditable></div>",
    '<div contenteditable="true"><p><span data-target></span></p></div>',
  ])("is true for %s", (html) => {
    expect(isTypingTarget(mount(html))).toBe(true);
  });

  it.each([
    '<input data-target type="range">',
    '<input data-target type="checkbox">',
    "<button data-target></button>",
    "<div data-target></div>",
    '<div contenteditable="true"><div contenteditable="false"><span data-target></span></div></div>',
  ])("is false for %s", (html) => {
    expect(isTypingTarget(mount(html))).toBe(false);
  });
});

describe("isInteractiveTarget on DOM elements", () => {
  it.each([
    "<button data-target></button>",
    '<a data-target href="/contrast">Contrast</a>',
    "<details><summary data-target>More</summary></details>",
    '<input data-target type="range">',
    '<div data-target role="slider" tabindex="0"></div>',
    "<dialog open><p data-target></p></dialog>",
    '<div role="dialog"><p data-target></p></div>',
    '<div role="alertdialog"><p data-target></p></div>',
    '<div role="menu"><div><span data-target></span></div></div>',
    '<ul role="listbox"><li data-target></li></ul>',
    '<svg><a data-target href="/picker"></a></svg>',
  ])("is true for %s", (html) => {
    expect(isInteractiveTarget(mount(html))).toBe(true);
  });

  it.each([
    "<div data-target></div>",
    "<a data-target>No destination</a>",
    "<dialog><p data-target></p></dialog>",
    '<div role="group"><p data-target></p></div>',
  ])("is false for %s", (html) => {
    expect(isInteractiveTarget(mount(html))).toBe(false);
  });

  it("is false for the document body", () => {
    expect(isInteractiveTarget(document.body)).toBe(false);
    expect(isTypingTarget(document.body)).toBe(false);
  });
});
