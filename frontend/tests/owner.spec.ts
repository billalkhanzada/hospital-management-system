import path from "node:path";
import { expect, test } from "@playwright/test";
import { button, demoPassword, dialog, emailFor, expectNoSidewaysScroll, expectToast, input, randomWord, signIn } from "./helpers";
import { fromMail } from "./mail";
import { totp } from "./totp";

const OWNER = process.env.PLAYWRIGHT_OWNER_URL ?? "http://localhost:3200";
const SHOTS = process.env.SHOTS;

test("the product owner opens a clinic and its admin starts with a password from the email", async ({ browser, isMobile }) => {
  const word = randomWord();
  const email = `${word.toLowerCase()}@demo.test`;
  const owner = await (await browser.newContext({ baseURL: OWNER })).newPage();
  await signIn(owner, emailFor("caremint"), demoPassword());
  await expect(owner.getByRole("heading", { level: 1, name: "Clinics" })).toBeVisible();
  await expectNoSidewaysScroll(owner);

  await owner.getByRole("link", { name: "New clinic" }).click();
  await input(owner, "Clinic name").fill(`Clinic ${word}`);
  await input(owner, "Phone").fill("+92 21 34567890");
  await input(owner, "WhatsApp number").fill("+92 300 1234567");
  await input(owner, "Contact email").fill(`desk-${email}`);
  await input(owner, "Address").fill("12 Garden Road");
  await input(owner, "City").fill("Karachi");
  await owner.locator('input[type="file"]').setInputFiles(path.join(__dirname, "../public/app-icon-192.png"));
  await owner.getByRole("button", { name: "Color #a3324b" }).click();
  await expect(input(owner, "Brand color")).toHaveValue("#a3324b");
  await input(owner, "First name").fill("Test");
  await input(owner, "Last name").fill(word);
  await input(owner, "Admin email").fill("nobody@mailbox.invalid");
  await expect(owner.getByText("This domain cannot receive email. Check the part after the @.")).toBeVisible();
  await input(owner, "Admin email").fill(email);
  await expect(owner.getByText("This is a test address. It is accepted on this computer only.").last()).toBeVisible();
  await expectNoSidewaysScroll(owner);
  if (SHOTS) await owner.screenshot({ path: `${SHOTS}/new-${isMobile}.png`, fullPage: true });
  const since = Date.now();
  await button(owner, "Create clinic and send email").click();
  await expect(owner.getByRole("heading", { level: 1, name: `Clinic ${word}` })).toBeVisible();
  await expect(owner.getByText("Waiting for first sign-in")).toBeVisible();
  await expectNoSidewaysScroll(owner);
  if (SHOTS) await owner.screenshot({ path: `${SHOTS}/clinic-${isMobile}.png`, fullPage: true });
  const first = await fromMail(email, /password:? +(\S+)/i, since);
  expect(await owner.content()).not.toContain(first);

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, email, first);
  await expect(admin.getByRole("heading", { name: "Choose your own password" })).toBeVisible();
  if (SHOTS) await admin.screenshot({ path: `${SHOTS}/first-${isMobile}.png`, fullPage: true });
  await admin.getByLabel("Password from the email").fill(first);
  await admin.getByLabel(/^New password/).fill(`Own-${word}-2026`);
  await admin.getByLabel("Repeat new password").fill(`Own-${word}-2026`);
  await button(admin, "Save and continue").click();
  await button(admin, "Set up").click();
  await input(admin, "Code").fill(totp(await admin.getByTestId("two-factor-key").innerText()));
  await button(admin, "Turn on").click();
  await button(admin, "I saved them").click();
  await expect(admin.getByRole("heading", { name: "Set up your clinic" })).toBeVisible();
  if (SHOTS) await admin.screenshot({ path: `${SHOTS}/setup-${isMobile}.png`, fullPage: true });

  await admin.getByRole("link", { name: "Add a branch" }).click();
  for (const name of ["Garden", "Seaview"]) {
    await button(admin, "New branch").first().click();
    const form = dialog(admin, "New branch");
    await input(form, "Name").fill(name);
    await input(form, "Short code").fill(name.toUpperCase());
    await button(form, "Save branch").click();
    await expectToast(admin, "Branch saved");
    await expect(form).toBeHidden();
  }
  expect(await admin.evaluate(() => document.body.innerText)).not.toMatch(/head ?office|headquarter|main branch/i);
  await owner.reload();
  await expect(owner.getByText("Seaview")).toBeVisible();
  await expect(owner.getByText("Uses own password")).toBeVisible();
});

test("each website refuses the accounts and pages of the other", async ({ browser, request }) => {
  const owner = await (await browser.newContext({ baseURL: OWNER })).newPage();
  await signIn(owner, emailFor("admin"), demoPassword());
  await expect(owner.getByRole("alert").first()).toBeVisible();
  await expect(owner).toHaveURL(/login/);
  expect((await request.get("/clinics")).status()).toBe(404);
  expect((await request.get(`${OWNER}/patients`)).status()).toBe(404);
  const clinic = await (await browser.newContext()).newPage();
  await signIn(clinic, emailFor("caremint"), demoPassword());
  await expect(clinic.getByRole("alert").first()).toBeVisible();
  const asOwner = await request.get("http://localhost:4100/api/platform/clinics", { headers: { "X-Requested-With": "owner-web" } });
  expect([401, 403]).toContain(asOwner.status());
});
