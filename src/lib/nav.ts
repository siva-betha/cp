/**
 * The navigation registry. The header, the mobile menu and the command palette
 * all read from here. It lists only routes that exist: a milestone that adds a
 * route appends its item (and, if needed, its group and icon name) here.
 */

/** Every icon a nav item may use. Mapped to components in components/layout/nav-icons.ts. */
export const NAV_ICON_NAMES = [
  "pipette",
  "palette",
  "library",
  "compass",
  "bookmark",
  "image",
  "globe",
  "contrast",
  "eye",
  "layout",
  "layers",
  "blend",
  "download",
  "home",
] as const;

export type NavIconName = (typeof NAV_ICON_NAMES)[number];

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: NavIconName;
  keywords: readonly string[];
}

export interface NavGroup {
  id: string;
  label: string;
  items: readonly NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "picker",
    label: "Picker",
    items: [
      {
        href: "/",
        label: "Picker",
        description: "Pick, convert and copy any color",
        icon: "pipette",
        keywords: [
          "color",
          "colour",
          "pick",
          "picker",
          "convert",
          "hex",
          "rgb",
          "hsl",
          "oklch",
          "copy",
          "home",
        ],
      },
    ],
  },
  {
    id: "palettes",
    label: "Palettes",
    items: [
      {
        href: "/palette",
        label: "Generator",
        description: "Generate, lock, reorder and share palettes",
        icon: "palette",
        keywords: ["palette", "generator", "scheme", "harmonies", "mood"],
      },
      {
        href: "/palettes",
        label: "Curated",
        description: "Browse 200+ curated palettes by use and mood",
        icon: "library",
        keywords: ["curated", "library", "palettes", "inspiration"],
      },
      {
        href: "/explore",
        label: "Explore",
        description: "Browse CSS, Tailwind, Material and spectrum colors",
        icon: "compass",
        keywords: ["explore", "css", "tailwind", "material", "spectrum"],
      },
      {
        href: "/saved",
        label: "Saved",
        description: "Your favorite colors, palettes and projects",
        icon: "bookmark",
        keywords: ["saved", "favorites", "projects", "bookmarks"],
      },
      {
        href: "/image",
        label: "Image",
        description: "Extract a palette from any image locally",
        icon: "image",
        keywords: ["image", "photo", "extract", "kmeans", "upload"],
      },
      {
        href: "/website",
        label: "Website",
        description: "Extract colors and roles from a public URL",
        icon: "globe",
        keywords: ["website", "url", "extract", "scrape", "site"],
      },
    ],
  },
  {
    id: "tools",
    label: "Tools",
    items: [
      {
        href: "/contrast",
        label: "Contrast",
        description: "WCAG 2.2 and APCA contrast checker",
        icon: "contrast",
        keywords: ["contrast", "wcag", "apca", "accessibility", "a11y"],
      },
      {
        href: "/blindness",
        label: "Blindness",
        description: "Simulate color vision deficiencies",
        icon: "eye",
        keywords: ["blindness", "cvd", "protanopia", "deuteranopia", "tritanopia"],
      },
      {
        href: "/preview",
        label: "UI Preview",
        description: "Preview colors on dashboard, landing and mobile UI",
        icon: "layout",
        keywords: ["preview", "ui", "dashboard", "landing", "mobile"],
      },
      {
        href: "/system",
        label: "Design System",
        description: "Generate 50 to 950 OKLCH color scales",
        icon: "layers",
        keywords: ["system", "scale", "tokens", "oklch", "50-950"],
      },
      {
        href: "/gradient",
        label: "Gradient",
        description: "Create linear, radial, conic and mesh gradients",
        icon: "blend",
        keywords: ["gradient", "linear", "radial", "conic", "mesh"],
      },
      {
        href: "/export",
        label: "Export",
        description: "Export CSS, SCSS, Tailwind, JSON, SVG, PNG, PDF, ASE, GPL",
        icon: "download",
        keywords: ["export", "css", "tailwind", "pdf", "ase", "gpl", "svg"],
      },
      {
        href: "/interiors",
        label: "Interiors",
        description: "60-30-10 room preview and LRV estimate",
        icon: "home",
        keywords: ["interiors", "room", "lrv", "paint", "60-30-10"],
      },
    ],
  },
];

export function allNavItems(): NavItem[] {
  return NAV_GROUPS.flatMap((group) => group.items);
}

/**
 * Whether a nav item is the current page. The home item matches only the exact
 * path; every other item also matches the pages nested below it.
 */
export function isNavItemActive(href: string, pathname: string | null): boolean {
  if (pathname === null) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Whether any item of a group is the current page. */
export function isNavGroupActive(
  group: NavGroup,
  pathname: string | null,
): boolean {
  return group.items.some((item) => isNavItemActive(item.href, pathname));
}
