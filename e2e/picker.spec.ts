import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("M0/M1: Shell, Picker, and Color Detail", () => {
  test("home page renders picker controls and updates URL on color input", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Color Picker", level: 1 }),
    ).toBeVisible();

    const input = page.getByLabel("Color value");
    await input.fill("#ff6b35");
    await input.press("Enter");

    await expect(page).toHaveURL(/\?c=ff6b35/);
    await expect(
      page.getByRole("img", { name: "Current color #ff6b35" }),
    ).toBeVisible();
  });

  test("command palette and theme toggle work", async ({ page }) => {
    await page.goto("/");

    const themeButton = page.getByRole("button", { name: /^Theme:/ });
    await themeButton.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.getByRole("button", { name: "Commands" }).click();
    await expect(
      page.getByRole("dialog", { name: "Command palette" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Command palette" }),
    ).toBeHidden();
  });

  test("color detail page shows conversions, contrast, and picker link", async ({
    page,
  }) => {
    await page.goto("/color/ff6b35");

    await expect(
      page.getByRole("heading", { name: "#ff6b35", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(/vs White:/)).toBeVisible();
    await expect(page.getByText(/vs Black:/)).toBeVisible();

    await page.getByRole("link", { name: "Open in Picker" }).click();
    await expect(page).toHaveURL(/\/\?c=ff6b35/);
  });

  test("home and color detail pass axe accessibility checks", async ({
    page,
  }) => {
    await page.goto("/");
    const homeResults = await new AxeBuilder({ page }).analyze();
    expect(homeResults.violations).toEqual([]);

    await page.goto("/color/3b82f6");
    const detailResults = await new AxeBuilder({ page }).analyze();
    expect(detailResults.violations).toEqual([]);
  });
});
