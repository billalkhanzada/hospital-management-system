import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { button, dialog, expectToast, input, panel, randomWord, registerPatient, row, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("reception") });

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("registers a patient, finds them by search and keeps edits", async ({ page }) => {
  const { name, phone } = await registerPatient(page);
  await expectToast(page, "Patient registered");
  await page.goto("/patients");
  await page.getByRole("searchbox").fill(name);
  await expect(page.locator("main tbody tr")).toHaveCount(1);
  await page.getByRole("link", { name }).click();
  await expect(page.getByText(phone)).toBeVisible();
  await button(page, "Edit").click();
  const form = dialog(page, "Edit patient");
  await input(form, "City").fill("Albany");
  await input(form, "Front desk notes").fill("Prefers morning calls");
  await button(form, "Save patient").click();
  await expectToast(page, "Patient saved");
  await page.reload();
  await expect(page.getByText("Albany")).toBeVisible();
  await expect(page.getByText("Prefers morning calls")).toBeVisible();
});

test("shows live errors and blocks an incomplete registration", async ({ page }) => {
  await page.goto("/patients");
  await button(page, "Register patient").click();
  const form = dialog(page, "Register patient");
  await button(form, "Register patient").click();
  for (const message of ["First name is required", "Last name is required", "Date of birth is required", "Phone number is required"]) await expect(form.getByText(message)).toBeVisible();
  await input(form, "First name").fill("Test");
  await expect(form.getByText("First name is required")).toBeHidden();
  await input(form, "Email").fill("wrong");
  await expect(form.getByText(/valid email/i)).toBeVisible();
  await form.getByLabel("Date of birth").fill("2090-01-01");
  await expect(form.getByText("Enter a real date in the past")).toBeVisible();
  await button(form, "Go back").click();
  await expect(form).toBeHidden();
});

test("shows an empty state when nobody matches", async ({ page }) => {
  await page.goto("/patients");
  await page.getByRole("searchbox").fill("zzzzqqqqxxxx");
  await expect(page.getByText("No patient matches your search")).toBeVisible();
});

test("uploads, downloads and archives a document, and refuses other files", async ({ browser }) => {
  // Reception registers the patient. Only clinical staff may open documents.
  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  const page = await (await browser.newContext({ storageState: stateFor("doctor") })).newPage();
  const { url } = await registerPatient(desk);
  await page.goto(url);
  await page.getByRole("tab", { name: "Documents" }).click();
  const picker = page.locator("input[type=file]");
  await picker.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByText("Choose a PDF, PNG or JPG file")).toBeVisible();
  // The name says PNG but the content does not. The API must notice.
  await picker.setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await expect(page.getByRole("region", { name: "Messages" }).getByRole("alert")).toBeVisible();
  await expect(page.getByText("fake.png")).toHaveCount(0);
  await picker.setInputFiles({ name: "scan.png", mimeType: "image/png", buffer: PNG });
  await expectToast(page, "Document uploaded");
  const download = page.waitForEvent("download");
  await button(page, "Download").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("scan.png");
  expect(fs.readFileSync(await file.path()).equals(PNG)).toBe(true);
  await button(page, "Archive").last().click();
  await button(dialog(page, "Archive this document?"), "Archive document").click();
  await expect(page.getByText("No documents yet")).toBeVisible();
});

test("archives and restores a patient", async ({ page, browser }) => {
  const { name, url } = await registerPatient(page);
  const admin = await (await browser.newContext({ storageState: stateFor("admin") })).newPage();
  await admin.goto(url);
  await button(admin, "Archive").click();
  await button(dialog(admin, "Archive this patient?"), "Archive patient").click();
  await expect(button(admin, "Restore")).toBeVisible();
  await page.goto("/patients");
  await page.getByRole("searchbox").fill(name);
  await expect(page.getByText("No patient matches your search")).toBeVisible();
  await button(admin, "Restore").click();
  await button(dialog(admin, "Restore this patient?"), "Restore patient").click();
  await expect(button(admin, "Archive")).toBeVisible();
  await page.reload();
  await page.getByRole("searchbox").fill(name);
  await expect(row(page, name)).toHaveCount(1);
  await admin.context().close();
});

test("filters patients by gender", async ({ page }) => {
  await page.goto("/patients");
  await select(page, "Gender").selectOption("Female");
  await expect(page.locator("main tbody tr").first()).toContainText("Female");
  await expect(page.locator("main tbody tr").filter({ hasNotText: "Female" })).toHaveCount(0);
});

test.describe("as the group admin", () => {
  test.use({ storageState: stateFor("admin") });

  test("checks a patient file before adding anyone", async ({ page }) => {
    const last = randomWord();
    await page.goto("/patients");
    await button(page, "Add from file").click();
    const form = dialog(page, "Add records from a file");
    await select(form, "Home location").selectOption("Harbor Central");
    const file = (text: string) => ({ name: "patients.csv", mimeType: "text/csv", buffer: Buffer.from(`firstName,lastName,dateOfBirth,gender,phone\n${text}`) });
    await form.locator('input[type="file"]').setInputFiles(file(`Test,${last},not a date,FEMALE,5551234567`));
    await button(form, "Check file").click();
    await expect(form.getByText(/^Row 2:/)).toBeVisible();
    await form.locator('input[type="file"]').setInputFiles(file(`Test,${last},1990-05-14,FEMALE,555${String(Date.now()).slice(-7)}`));
    await button(form, "Check file").click();
    await button(form, "Add 1 records").click();
    await expectToast(page, "Records added");
    await page.getByRole("searchbox").first().fill(last);
    await expect(row(page, last)).toBeVisible();
  });
});

test("the front desk keeps the insurance details of a patient", async ({ page }) => {
  const patient = await registerPatient(page);
  await page.goto(`${patient.url}?tab=insurance`);
  await expect(page.getByText("No insurance recorded")).toBeVisible();
  await button(page, "Add or change policy").click();
  const form = dialog(page, "Insurance policy");
  await button(form, "Save policy").click();
  await expect(form.getByText("Policy number is required")).toBeVisible();
  await select(form, "Insurance company").selectOption("Demo Health Plan");
  await input(form, "Policy number").fill("PN-55102");
  await input(form, "Covered percent").fill("80");
  await button(form, "Save policy").click();
  await expectToast(page, "Insurance saved");
  await expect(panel(page, "Insurance").getByText(/PN-55102, 80%/)).toBeVisible();
  // The front desk never reaches clinical notes or documents.
  for (const tab of ["Visits", "Documents"]) await expect(page.getByRole("tab", { name: tab, exact: true })).toHaveCount(0);
});
