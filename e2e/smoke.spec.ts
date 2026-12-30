import { expect, test } from "@playwright/test";

test("homepage renders the KumoriTV discovery experience", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toBeVisible();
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
