import { expect, test, type Page } from "@playwright/test";
import { button, demoPassword, emailFor, expectNoSidewaysScroll, signIn, stateFor } from "./helpers";

const pick = (page: Page, group: string, choice: string) => page.getByRole("group", { name: group, exact: true }).getByText(choice, { exact: true }).click();
const look = (page: Page) => page.evaluate(() => {
  const style = getComputedStyle(document.documentElement);
  return { theme: document.documentElement.dataset.theme, size: style.fontSize, brand: style.getPropertyValue("--color-brand").trim(), font: getComputedStyle(document.body).fontFamily };
});

test.describe("saved choices", () => {
  // Each project changes its own account, so other tests keep the standard look.
  test("keeps the display choices of one person on the account", async ({ page, isMobile, browser }) => {
    const email = emailFor(isMobile ? "northdesk" : "manager");
    await signIn(page, email, demoPassword());
    await expect(page).toHaveURL(/\/dashboard$/);
    await button(page, "Account menu").click();
    await page.getByRole("menuitem", { name: "Display and sound" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Display and sound" })).toBeVisible();
    await button(page, "Use the standard look").click();
    await page.getByRole("dialog").getByRole("button", { name: "Use the standard look" }).click();
    await expect.poll(async () => (await look(page)).theme).toBe("light");
    const before = await look(page);

    await pick(page, "Theme", "Dark");
    await pick(page, "Text size", "Large");
    await pick(page, "Font", "Lexend");
    await page.getByTitle("Mulberry").click();
    await pick(page, "Sound for new notifications", "Wood");
    const saved = page.waitForResponse((response) => response.url().endsWith("/auth/preferences") && response.ok());
    await pick(page, "Menu position", "Bottom");
    await saved;
    const after = await look(page);
    expect(after).toMatchObject({ theme: "dark", size: "18px" });
    expect(after.brand).not.toBe(before.brand);
    expect(after.font).not.toBe(before.font);
    await expectNoSidewaysScroll(page);

    // Another device of the same person looks the same.
    const other = await browser.newPage();
    await signIn(other, email, demoPassword());
    await expect(other).toHaveURL(/\/dashboard$/);
    await expect.poll(() => look(other)).toEqual(after);
    // The sign-in page keeps the normal look.
    await other.goto("/login");
    expect((await look(other)).theme).toBeUndefined();
    await other.close();

    await button(page, "Use the standard look").click();
    const reset = page.waitForResponse((response) => response.url().endsWith("/auth/preferences") && response.ok());
    await page.getByRole("dialog").getByRole("button", { name: "Use the standard look" }).click();
    await reset;
    expect(await look(page)).toEqual(before);
  });
});

test.describe("layout and sound", () => {
  test.use({ storageState: stateFor("billing") });

  // Shows a layout without saving it to the shared account.
  const useLook = (page: Page, preferences: object) => page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json() as object), preferences } });
  });

  for (const [menu, header] of [["start", "top"], ["end", "bottom"], ["top", "top"], ["bottom", "bottom"]] as const) {
    test(`works with the menu at ${menu} and the bar at ${header}`, async ({ page, isMobile }) => {
      await useLook(page, { menu, header, size: "huge" });
      await page.goto("/dashboard");
      const bar = page.locator("header", { has: button(page, "Account menu") });
      const height = page.viewportSize()?.height ?? 0;
      const place = await bar.boundingBox();
      expect((place?.y ?? 0) > height / 2).toBe(header === "bottom");
      await button(page, "Account menu").click();
      await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Escape");
      if (isMobile) await button(page, "Open menu").click();
      const nav = page.getByRole("navigation", { name: "Main" });
      const box = await nav.boundingBox();
      if (!isMobile) expect({ start: (box?.x ?? 0) < 100, end: (box?.x ?? 0) > 900, top: (box?.y ?? 999) < 60, bottom: (box?.y ?? 0) > height - 200 }[menu]).toBe(true);
      await nav.getByRole("link", { name: "Billing", exact: true }).click();
      await expect(page).toHaveURL(/\/billing$/);
      await expectNoSidewaysScroll(page);
    });
  }

  test("plays a sound only when a new notification arrives", async ({ page }) => {
    let count = 2;
    await page.addInitScript(() => {
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function play(...args) { document.documentElement.dataset.tones = String(Number(document.documentElement.dataset.tones ?? 0) + 1); return start.apply(this, args); };
    });
    await page.clock.install();
    await page.route("**/api/notifications/unread-count", (route) => route.fulfill({ json: { count } , headers: { "access-control-allow-origin": route.request().headers().origin ?? "", "access-control-allow-credentials": "true" } }));
    await useLook(page, { sound: "chime" });
    await page.goto("/preferences");
    await expect(page.getByRole("link", { name: "Notifications, 2 unread" })).toBeVisible();
    await page.getByRole("heading", { level: 1 }).click();
    const tones = () => page.evaluate(() => document.documentElement.dataset.tones);
    expect(await tones()).toBeUndefined();
    count = 3;
    await page.clock.fastForward(61_000);
    await expect(page.getByRole("link", { name: "Notifications, 3 unread" })).toBeVisible();
    await expect.poll(tones).toBe("2");
    count = 1;
    await page.clock.fastForward(61_000);
    await expect(page.getByRole("link", { name: "Notifications, 1 unread" })).toBeVisible();
    expect(await tones()).toBe("2");
  });
});
