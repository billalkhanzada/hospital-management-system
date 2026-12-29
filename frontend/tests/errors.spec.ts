import { expect, test } from "@playwright/test";
import { button, dialog, input, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("reception") });
const PATIENTS = /\/api\/patients(\?|$)/;

test("explains a lost connection and recovers with Try again", async ({ page }) => {
  await page.route(PATIENTS, (route) => route.abort());
  await page.goto("/patients");
  await expect(page.getByText("No connection to the clinic server")).toBeVisible();
  await page.unroute(PATIENTS);
  await button(page, "Try again").click();
  await expect(page.locator("main tbody tr").first()).toBeVisible();
});

test("explains a server failure without technical details", async ({ page }) => {
  await page.route(PATIENTS, (route) => route.fulfill({ status: 500, json: { code: "INTERNAL", message: "Something went wrong. Please try again." }, headers: { "access-control-allow-origin": process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100", "access-control-allow-credentials": "true" } }));
  await page.goto("/patients");
  await expect(page.getByText("This could not be loaded")).toBeVisible();
});

test("keeps typed data when saving fails", async ({ page }) => {
  await page.goto("/patients");
  await button(page, "Register patient").click();
  const form = dialog(page, "Register patient");
  await input(form, "First name").fill("Test");
  await input(form, "Last name").fill("Offline");
  await form.getByLabel("Date of birth").fill("1980-01-01");
  await select(form, "Gender").selectOption("Male");
  await input(form, "Phone").fill("+1 555 555 0199");
  await select(form, "Home location").selectOption("Harbor Central");
  await page.route(PATIENTS, (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await button(form, "Register patient").click();
  await expect(form.getByRole("alert").filter({ hasText: "cannot be reached" })).toBeVisible();
  await expect(input(form, "Last name")).toHaveValue("Offline");
});

test("shows a clear message for records and pages that do not exist", async ({ page }) => {
  await page.goto("/patients/00000000-0000-0000-0000-000000000000");
  await expect(page.getByText("This record was not found")).toBeVisible();
  await page.goto("/no-such-page");
  await expect(page.getByRole("link", { name: /dashboard/i })).toBeVisible();
});

test("asks to sign in again when the session ends", async ({ page }) => {
  await page.goto("/patients");
  await expect(page.locator("main tbody tr").first()).toBeVisible();
  await page.context().clearCookies();
  await page.getByRole("searchbox").fill("Ali");
  await expect(page).toHaveURL(/\/login\?expired=1/);
  await expect(page.getByText("Your session ended")).toBeVisible();
});
