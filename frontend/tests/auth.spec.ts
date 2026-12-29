import { expect, test } from "@playwright/test";
import { button, demoPassword, emailFor, input, randomWord, signIn } from "./helpers";

test("signs in and out, and protects pages after signing out", async ({ page }) => {
  await signIn(page, emailFor("nurse"), demoPassword());
  await expect(page).toHaveURL(/\/dashboard$/);
  await button(page, "Account menu").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/patients");
  await expect(page).toHaveURL(/\/login/);
});

test("keeps the session out of reach of page scripts", async ({ page }) => {
  await signIn(page, emailFor("nurse"), demoPassword());
  await expect(page).toHaveURL(/\/dashboard$/);
  const cookie = (await page.context().cookies()).find((item) => item.name === "clinic_session");
  expect(cookie?.httpOnly).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain("clinic_session");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/token|session/i);
});

test("rejects wrong details without revealing which part was wrong", async ({ page }) => {
  await signIn(page, `${randomWord().toLowerCase()}@demo.test`, "Wrong-password-1");
  await expect(page.getByRole("alert").filter({ hasText: /email or password/i })).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("validates the sign-in form while typing", async ({ page }) => {
  await page.goto("/login");
  await button(page, "Sign in").click();
  await expect(page.getByText("Email is required")).toBeVisible();
  await expect(page.getByText("Password is required")).toBeVisible();
  await input(page, "Email").fill("not-an-email");
  await expect(page.getByText(/valid email/i)).toBeVisible();
  await input(page, "Email").fill("someone@demo.test");
  await expect(page.getByText(/valid email/i)).toBeHidden();
});

test("answers a reset request the same way for unknown addresses", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await input(page, "Email").fill(`${randomWord().toLowerCase()}@demo.test`);
  await button(page, "Send reset link").click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
});
