import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { button, dialog, expectToast, input, registerPatient, row, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("reception") });

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("registers a patient, finds them by search and keeps edits", async ({ page }) => {
  const { name } = await registerPatient(page);
  await expectToast(page, "Patient registered");
  await page.goto("/patients");
  await page.getByRole("searchbox").fill(name);
  await expect(page.locator("main tbody tr")).toHaveCount(1);
  await page.getByRole("link", { name }).click();
  await expect(page.getByText("+92 300 5550123")).toBeVisible();
  await button(page, "Edit").click();
  const form = dialog(page, "Edit patient");
  await input(form, "City").fill("Lahore");
  await input(form, "Front desk notes").fill("Prefers morning calls");
  await button(form, "Save patient").click();
  await expectToast(page, "Patient saved");
  await page.reload();
  await expect(page.getByText("Lahore")).toBeVisible();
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
  const owner = await (await browser.newContext({ storageState: stateFor("owner") })).newPage();
  await owner.goto(url);
  await button(owner, "Archive").click();
  await button(dialog(owner, "Archive this patient?"), "Archive patient").click();
  await expect(button(owner, "Restore")).toBeVisible();
  await page.goto("/patients");
  await page.getByRole("searchbox").fill(name);
  await expect(page.getByText("No patient matches your search")).toBeVisible();
  await button(owner, "Restore").click();
  await button(dialog(owner, "Restore this patient?"), "Restore patient").click();
  await expect(button(owner, "Archive")).toBeVisible();
  await page.reload();
  await page.getByRole("searchbox").fill(name);
  await expect(row(page, name)).toHaveCount(1);
  await owner.context().close();
});

test("filters patients by gender", async ({ page }) => {
  await page.goto("/patients");
  await select(page, "Gender").selectOption("Female");
  await expect(page.locator("main tbody tr").first()).toContainText("Female");
  await expect(page.locator("main tbody tr").filter({ hasNotText: "Female" })).toHaveCount(0);
});
