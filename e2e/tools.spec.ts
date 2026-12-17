import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ROUTES = [
  ["/palette", "Palette Generator"],
  ["/palettes", "Curated Palettes"],
  ["/explore", "Explore Colors"],
  ["/saved", "Saved"],
  ["/image", "Palette from Image"],
  ["/website", "Palette from Website"],
  ["/contrast", "Contrast Checker"],
  ["/blindness", "Color Blindness Simulator"],
  ["/preview", "UI Preview"],
  ["/system", "Design System Builder"],
  ["/gradient", "Gradient Maker"],
  ["/export", "Export Palette"],
  ["/interiors", "Interiors & LRV"],
] as const;

test.describe("M2-M6: Tool routes & accessibility", () => {
  for (const [path, heading] of ROUTES) {
    test(`${path} renders heading and passes axe`, async ({ page }) => {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: heading, level: 1 }),
      ).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});
