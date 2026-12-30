import { expect, test } from "@playwright/test";
import { button, expectNoSidewaysScroll, openMenu, stateFor } from "./helpers";

test.use({ storageState: stateFor("owner") });

test("shows today's numbers on the dashboard", async ({ page }) => {
  await page.goto("/dashboard");
  for (const label of ["Appointments today", "Completed", "Pending", "Cancelled", "Visits today", "Patients", "Active doctors", "Received this month", "Pending payments"]) {
    await expect(page.locator("main dt").filter({ hasText: new RegExp(`^${label}$`) })).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "The day by doctor" })).toBeVisible();
  await page.getByRole("link", { name: "Open calendar" }).first().click();
  await expect(page).toHaveURL(/\/appointments$/);
});

test("collapses the sidebar, remembers it, and shows tooltips", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones use the drawer");
  await page.goto("/dashboard");
  const sidebar = page.getByRole("complementary", { name: "Sidebar" });
  await expect(sidebar.getByText("Appointments")).toBeVisible();
  await button(page, "Collapse sidebar").click();
  await expect.poll(async () => (await sidebar.boundingBox())?.width).toBeLessThan(80);
  await page.reload();
  await expect(button(page, "Expand sidebar")).toBeVisible();
  await sidebar.getByRole("link", { name: "Reports" }).hover();
  await expect(sidebar.getByText("Reports", { exact: true })).toHaveCSS("opacity", "1");
  await button(page, "Expand sidebar").click();
  await button(page, "Open Billing menu").click();
  await sidebar.getByRole("link", { name: "Services" }).click();
  await expect(page).toHaveURL(/\/billing\/services$/);
  await expect(sidebar.getByRole("link", { name: "Services" })).toHaveAttribute("aria-current", "page");
});

test("opens and closes the phone menu", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Desktop uses the sidebar");
  await page.goto("/dashboard");
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await openMenu(page, true);
  await expect(drawer).toBeVisible();
  await button(drawer, "Close menu").click();
  await expect(drawer).toBeHidden();
  await openMenu(page, true);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await openMenu(page, true);
  await page.mouse.click((page.viewportSize()?.width ?? 400) - 10, 300);
  await expect(drawer).toBeHidden();
  await (await openMenu(page, true)).getByRole("link", { name: "Patients" }).click();
  await expect(page).toHaveURL(/\/patients$/);
  await expect(drawer).toBeHidden();
});

const PAGES = ["labs", "labs/cases", "stock", "follow-ups", "lists", "billing/claims", "billing/transfers", "billing/expenses", "billing/payroll", "subscription", "dashboard", "appointments", "patients", "encounters", "prescriptions", "tasks", "billing", "billing/services", "doctors", "staff", "staff/roles", "locations", "reports", "notifications", "settings", "settings/forms", "settings/integrations", "settings/audit", "profile"];

test("every page loads directly, fits the screen and logs no errors", async ({ page }) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") problems.push(`${page.url()}: ${message.text()}`); });
  page.on("pageerror", (error) => problems.push(`${page.url()}: ${error.message}`));
  for (const path of PAGES) {
    await page.goto(`/${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await expectNoSidewaysScroll(page);
  }
  expect(problems).toEqual([]);
});

test("detail pages fit the screen and survive back and refresh", async ({ page }) => {
  for (const path of ["patients", "doctors", "encounters", "billing"]) {
    await page.goto(`/${path}`);
    await page.locator("main tbody a").first().click();
    await expect(page).toHaveURL(new RegExp(`/${path}/.{12,}`));
    const title = await page.getByRole("heading", { level: 1 }).textContent();
    await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
    await expectNoSidewaysScroll(page);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title ?? "");
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
  }
});

test("switching location filters lists and stays after refresh", async ({ page }) => {
  await page.goto("/encounters");
  const locationCells = page.locator("main tbody tr").filter({ hasText: "Harbor Clifton" });
  await expect(locationCells.first()).toBeVisible();
  await page.getByRole("button", { name: /Change (location|branch)/ }).click();
  await page.getByRole("menuitemradio", { name: "Harbor North" }).click();
  await expect(locationCells).toHaveCount(0);
  await expect(page.locator("main tbody tr").filter({ hasText: "Harbor North" }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /now Harbor North/ })).toBeVisible();
  await expect(page.locator("main tbody tr").filter({ hasText: "Harbor North" }).first()).toBeVisible();
  await expect(locationCells).toHaveCount(0);
});

test("reports change with the date range and download as CSV", async ({ page }) => {
  await page.goto("/reports");
  await button(page, "7 days").click();
  await page.getByRole("tab", { name: "Revenue" }).click();
  await expect(page.locator("main table")).toBeVisible();
  const download = page.waitForEvent("download");
  await button(page, "Download CSV").click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
});
