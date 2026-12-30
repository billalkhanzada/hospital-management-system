import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { button, dialog, expectToast, input, openMenu, randomWord, row, select, signIn, stateFor } from "./helpers";

// Without SMTP the API writes mail to files. Finds the invitation link for one address.
const invitationLink = async (email: string): Promise<string> => {
  const folder = path.join(__dirname, "../../.local/mail");
  let link: string | undefined;
  await expect.poll(() => {
    const file = fs.readdirSync(folder).find((name) => name.endsWith(".txt") && name.includes(email));
    link = file && /http\S+reset-password#token=\S+/.exec(fs.readFileSync(path.join(folder, file), "utf8"))?.[0];
    return Boolean(link);
  }).toBe(true);
  return link ?? "";
};

test.describe("as the clinic owner", () => {
  test.use({ storageState: stateFor("owner") });

  test("invites a receptionist who can then sign in, and deactivates them", async ({ page, browser }) => {
    test.setTimeout(90_000);
    const lastName = randomWord();
    const email = `${lastName.toLowerCase()}@demo.test`;
    await page.goto("/staff");
    await button(page, "Add staff member").click();
    const form = dialog(page, "Add staff member");
    await button(form, "Create account").click();
    await expect(form.getByText("Email is required")).toBeVisible();
    await expect(form.getByText("Choose at least one role")).toBeVisible();
    await input(form, "First name").fill("Test");
    await input(form, "Last name").fill(lastName);
    await input(form, "Email").fill(email);
    // An owner may not create an account stronger than their own.
    await expect(form.getByLabel("Super Admin")).toHaveCount(0);
    await form.getByLabel("Receptionist").check();
    await form.getByLabel("Harbor Clifton").check();
    await button(form, "Create account").click();
    await expect(form).toBeHidden();

    const guest = await (await browser.newContext()).newPage();
    const password = `${randomWord()}-${Math.floor(Math.random() * 1e6)}-x1`;
    await guest.goto(await invitationLink(email));
    await guest.getByLabel("New password").first().fill(password);
    await guest.getByLabel(/Repeat/).fill(password);
    await guest.locator("form button[type=submit]").click();
    await expect(guest.getByRole("heading", { name: "Password saved" })).toBeVisible();
    await signIn(guest, email, password);
    await expect(guest).toHaveURL(/\/dashboard$/);

    await page.getByRole("searchbox").fill(email);
    await button(page, `Actions for Test ${lastName}`).click();
    await page.getByRole("menuitem", { name: "Deactivate account" }).click();
    await button(dialog(page, "Deactivate this account?"), "Deactivate account").click();
    await expect(row(page, email)).toContainText("Inactive");
    await guest.goto("/patients");
    await expect(guest).toHaveURL(/\/login/);
    await guest.context().close();
  });

  test("adds a doctor and updates the profile and time off", async ({ page }) => {
    const lastName = randomWord();
    await page.goto("/doctors");
    await page.getByRole("link", { name: "Add doctor" }).click();
    const form = dialog(page, "Add staff member");
    await input(form, "First name").fill("Test");
    await input(form, "Last name").fill(lastName);
    await input(form, "Email").fill(`${lastName.toLowerCase()}@demo.test`);
    await form.getByLabel("Doctor", { exact: true }).check();
    await form.getByLabel("Harbor Garden").check();
    await button(form, "Create account").click();
    await expect(form.getByText("Specialty is required")).toBeVisible();
    await select(form, "Specialty").selectOption("Physiotherapy");
    await input(form, "Consultation fee (PKR)").fill("1500");
    await button(form, "Create account").click();
    await expect(form).toBeHidden();
    await page.goto("/doctors");
    await page.getByRole("searchbox").fill(lastName);
    await page.getByRole("link", { name: `Dr. Test ${lastName}` }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(lastName);
    await button(page, "Edit profile").click();
    const profile = page.getByRole("dialog");
    await profile.getByLabel(/Consultation fee/).fill("1750");
    await profile.locator("button[type=submit]").click();
    await expect(profile).toBeHidden();
    await page.reload();
    await expect(page.getByText("1,750.00")).toBeVisible();
  });

  test("edits a location and validates opening hours", async ({ page }) => {
    await page.goto("/locations");
    await button(page, "Edit Harbor Garden").click();
    const form = dialog(page, "Edit branch");
    await form.getByLabel("Closes").first().fill("06:00");
    await button(form, "Save branch").click();
    await expect(form.getByText("Must be after opening")).toBeVisible();
    await form.getByLabel("Closes").first().fill("19:00");
    await button(form, "Save branch").click();
    await expectToast(page, "Branch saved");
  });

  test("creates and deletes a custom role", async ({ page }) => {
    const name = `Role ${randomWord()}`;
    await page.goto("/staff/roles");
    await button(page, "New role").click();
    const form = dialog(page, "New role");
    await input(form, "Role name").fill(name);
    await button(form, "Save role").click();
    await expect(form.getByText("Choose at least one permission")).toBeVisible();
    await form.getByRole("checkbox", { name: "View tasks" }).check();
    await button(form, "Save role").click();
    await expect(page.getByText(name)).toBeVisible();
    await button(page, `Delete ${name}`).click();
    await button(dialog(page, `Delete ${name}?`), "Delete role").click();
    await expect(page.getByText(name)).toHaveCount(0);
  });
});

test.describe("as reception", () => {
  test.use({ storageState: stateFor("reception") });

  test("hides and blocks areas the role may not use", async ({ page, isMobile }) => {
    await page.goto("/dashboard");
    await expect(page.getByText("Received this month")).toHaveCount(0);
    const menu = await openMenu(page, isMobile);
    await expect(menu.getByRole("link", { name: "Patients" })).toBeVisible();
    for (const name of ["Reports", "Settings", "Visits"]) await expect(menu.getByRole("link", { name, exact: true })).toHaveCount(0);
    for (const url of ["/reports", "/settings", "/settings/audit", "/encounters"]) {
      await page.goto(url);
      await expect(page.getByText("You do not have access to this").first()).toBeVisible();
    }
  });
});
