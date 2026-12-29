import fs from "node:fs";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

export const ROLES = ["owner", "reception", "doctor", "billing"] as const;
export type Role = (typeof ROLES)[number];

export const stateFor = (role: Role): string => path.join(__dirname, "..", ".auth", `${role}.json`);
export const emailFor = (name: string): string => `${name}@demo.test`;

// Reads the local demo password so it is never written in a test.
export const demoPassword = (): string => {
  if (process.env.SEED_PASSWORD) return process.env.SEED_PASSWORD;
  const text = fs.readFileSync(path.join(__dirname, "../../backend/.env"), "utf8");
  const match = /^SEED_PASSWORD="?([^"\r\n]+)/m.exec(text);
  if (!match?.[1]) throw new Error("SEED_PASSWORD is missing in backend/.env");
  return match[1];
};

// A random word, so tests can run at the same time and again later.
export const randomWord = (): string => `Qa${Array.from({ length: 9 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join("")}`;

type Scope = Page | Locator;
export const input = (scope: Scope, name: string): Locator => scope.getByRole("textbox", { name, exact: true });
export const select = (scope: Scope, name: string): Locator => scope.getByRole("combobox", { name, exact: true });
export const button = (scope: Scope, name: string): Locator => scope.getByRole("button", { name, exact: true });
export const dialog = (page: Page, name: string | RegExp): Locator => page.getByRole("dialog", { name });
export const row = (page: Page, text: string): Locator => page.locator("main tr").filter({ hasText: text });

// A day between two weeks and ten months ahead, so bookings rarely meet.
export const futureDay = (): string => new Date(Date.now() + (14 + Math.floor(Math.random() * 280)) * 86_400_000).toISOString().slice(0, 10);

export const signIn = async (page: Page, email: string, password: string): Promise<void> => {
  await page.goto("/login");
  await input(page, "Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await button(page, "Sign in").click();
};

export const openMenu = async (page: Page, isMobile: boolean): Promise<Locator> => {
  if (isMobile) await button(page, "Open menu").click();
  return page.getByRole("navigation", { name: "Main" });
};

export const expectToast = (page: Page, message: string): Promise<void> => expect(page.getByRole("region", { name: "Messages" }).getByText(message)).toBeVisible();

// Registers a patient through the form and returns the new record.
export const registerPatient = async (page: Page): Promise<{ name: string; url: string; phone: string }> => {
  const lastName = randomWord();
  const phone = `+92 300 ${String(Math.floor(1_000_000 + Math.random() * 8_999_999))}`;
  await page.goto("/patients");
  await button(page, "Register patient").click();
  const form = dialog(page, "Register patient");
  await input(form, "First name").fill("Test");
  await input(form, "Last name").fill(lastName);
  await form.getByLabel("Date of birth").fill(new Date(Date.UTC(1950 + Math.floor(Math.random() * 50), 0, 1 + Math.floor(Math.random() * 365))).toISOString().slice(0, 10));
  await select(form, "Gender").selectOption("Female");
  await input(form, "Phone").fill(phone);
  await select(form, "Home location").selectOption("Harbor Central");
  await button(form, "Register patient").click();
  await expect(page.getByRole("heading", { level: 1, name: `Test ${lastName}` })).toBeVisible();
  return { name: `Test ${lastName}`, url: page.url(), phone };
};

export const choosePatient = async (page: Page, scope: Locator, name: string): Promise<void> => {
  await select(scope, "Patient").fill(name);
  await page.getByRole("option", { name }).click();
};

export const expectNoSidewaysScroll = async (page: Page): Promise<void> => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${page.url()} scrolls sideways`).toBeLessThanOrEqual(0);
};

// Finds a titled block of the page.
export const panel = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
