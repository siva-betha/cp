import type { MetadataRoute } from "next";
import { CURATED_PALETTES } from "@/data/palettes";
import { CSS_NAMED_COLORS } from "@/lib/color";
import { allNavItems } from "@/lib/nav";
import { encodePaletteSlug } from "@/lib/palette";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: MetadataRoute.Sitemap = allNavItems().map((item) => ({
    url: `${SITE_URL}${item.href}`,
    changeFrequency: "weekly",
    priority: item.href === "/" ? 1 : 0.8,
  }));

  const namedColors: MetadataRoute.Sitemap = CSS_NAMED_COLORS.map((c) => ({
    url: `${SITE_URL}/color/${c.hex.slice(1)}`,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const palettes: MetadataRoute.Sitemap = CURATED_PALETTES.slice(0, 64).map(
    (p) => ({
      url: `${SITE_URL}/palette/${encodePaletteSlug(p.colors)}`,
      changeFrequency: "monthly",
      priority: 0.5,
    }),
  );

  return [...routes, ...namedColors, ...palettes];
}
