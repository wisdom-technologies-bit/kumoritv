import { expect, test } from "@playwright/test";

test("homepage renders the KumoriTV discovery experience", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#main-content")).toBeVisible();
  await expect(page.getByRole("heading", { name: /kind of wonder/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /browse collection/i })).toBeVisible();
});

test("browse route loads and exposes catalogue content", async ({ page }) => {
  await page.goto("/browse");
  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByRole("heading").first()).toBeVisible();
});

test("unknown routes show the branded not-found page", async ({ page }) => {
  const response = await page.goto("/this-route-should-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: /this page wandered off/i })).toBeVisible();
});

test("short catalogue suggestions return an empty result", async ({ request }) => {
  const response = await request.get("/api/catalog/suggest?q=x");
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual({ items: [] });
});

test("skip link is keyboard reachable and targets the main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();
  await expect(skipLink).toHaveAttribute("href", "#main-content");
});

test("mobile navigation closes with Escape and restores focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.locator('button[aria-controls="kumori-primary-navigation"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Open navigation menu" })).toHaveAttribute("aria-expanded", "false");
});

for (const viewport of [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  test(`homepage layout fits the ${viewport.name} viewport`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    await expect(page.locator("main")).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  });
}
