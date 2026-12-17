import { describe, expect, it } from "vitest";
import {
  NAV_GROUPS,
  NAV_ICON_NAMES,
  allNavItems,
  isNavGroupActive,
  isNavItemActive,
} from "./nav";

describe("nav registry", () => {
  it("has unique group ids", () => {
    const ids = NAV_GROUPS.map((group) => group.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has no empty group", () => {
    for (const group of NAV_GROUPS) {
      expect(group.items.length, group.id).toBeGreaterThan(0);
      expect(group.label.trim(), group.id).not.toBe("");
    }
  });

  it("has unique hrefs", () => {
    const hrefs = allNavItems().map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("uses root-relative hrefs without a trailing slash, query or hash", () => {
    for (const { href } of allNavItems()) {
      expect(href, href).toMatch(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
    }
  });

  it("gives every item a label, a description and a known icon", () => {
    for (const item of allNavItems()) {
      expect(item.label.trim(), item.href).not.toBe("");
      expect(item.description.trim(), item.href).not.toBe("");
      expect(NAV_ICON_NAMES, item.href).toContain(item.icon);
    }
  });

  it("keeps keywords lowercase and unique per item", () => {
    for (const item of allNavItems()) {
      expect(new Set(item.keywords).size, item.href).toBe(item.keywords.length);
      for (const keyword of item.keywords) {
        expect(keyword, item.href).toBe(keyword.toLowerCase().trim());
      }
    }
  });

  it("lists the picker at the home route", () => {
    const home = allNavItems().find((item) => item.href === "/");
    expect(home?.label).toBe("Picker");
    expect(home?.description).toBe("Pick, convert and copy any color");
  });

  it("allNavItems flattens the groups in order", () => {
    const expected = NAV_GROUPS.reduce((count, g) => count + g.items.length, 0);
    expect(allNavItems()).toHaveLength(expected);
  });
});

describe("isNavItemActive", () => {
  it("matches the home item only on the exact path", () => {
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/", "/contrast")).toBe(false);
  });

  it("matches other items on their path and the pages below it", () => {
    expect(isNavItemActive("/palette", "/palette")).toBe(true);
    expect(isNavItemActive("/palette", "/palette/abc-def")).toBe(true);
    expect(isNavItemActive("/palette", "/palettes")).toBe(false);
    expect(isNavItemActive("/palette", "/")).toBe(false);
  });

  it("is never active while the path is unknown", () => {
    expect(isNavItemActive("/", null)).toBe(false);
  });
});

describe("isNavGroupActive", () => {
  const group = {
    id: "tools",
    label: "Tools",
    items: [
      {
        href: "/contrast",
        label: "Contrast",
        description: "Check contrast",
        icon: "pipette",
        keywords: [],
      },
      {
        href: "/gradient",
        label: "Gradient",
        description: "Build a gradient",
        icon: "pipette",
        keywords: [],
      },
    ],
  } as const;

  it("is active when any of its items is the current page", () => {
    expect(isNavGroupActive(group, "/gradient")).toBe(true);
    expect(isNavGroupActive(group, "/")).toBe(false);
    expect(isNavGroupActive(group, null)).toBe(false);
  });
});
