import { expect, test } from "@playwright/test";
import { button, choosePatient, dialog, expectToast, input, registerPatient, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("doctor") });

test("records a full visit, signs it and keeps it locked", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  const patient = await registerPatient(desk);

  await page.goto("/encounters");
  await button(page, "Start walk-in visit").click();
  const start = dialog(page, "Start walk-in visit");
  await button(start, "Start visit").click();
  await expect(start.getByText("Main complaint is required")).toBeVisible();
  await choosePatient(page, start, patient.name);
  await input(start, "Main complaint").fill("Sore throat");
  await button(start, "Start visit").click();
  await expect(page).toHaveURL(/\/encounters\/.{12,}/);
  await expect(page.getByRole("heading", { level: 1, name: patient.name })).toBeVisible();

  await input(page, "Notes").fill("Throat is red. No fever.");
  // Unsaved notes cannot be lost by signing or by leaving the page.
  await expect(button(page, "Sign visit")).toBeDisabled();
  await page.getByRole("link", { name: /^P-/ }).click();
  await expectToast(page, "Your notes are not saved. Save or discard them before leaving.");
  await expect(page).toHaveURL(/\/encounters\//);
  await button(page, "Save notes").click();
  await expectToast(page, "Notes saved");

  await button(page, "Record vitals").click();
  const vitals = dialog(page, "Record vitals");
  await input(vitals, "Systolic (mmHg)").fill("900");
  await expect(vitals.getByText("Systolic must be 40 to 300")).toBeVisible();
  await input(vitals, "Systolic (mmHg)").fill("120");
  await input(vitals, "Diastolic (mmHg)").fill("80");
  await input(vitals, "Temperature (°C)").fill("36.8");
  await button(vitals, "Record vitals").click();
  await expect(page.getByText("120/80 mmHg")).toBeVisible();

  await button(page, "Add diagnosis").click();
  const diagnosis = dialog(page, "Add diagnosis");
  await input(diagnosis, "Diagnosis").fill("Acute pharyngitis");
  await button(diagnosis, "Add diagnosis").click();
  await expect(page.getByText("Acute pharyngitis")).toBeVisible();

  await button(page, "Add plan").click();
  const plan = dialog(page, "Add treatment plan");
  await input(plan, "Title").fill("Rest and fluids");
  await input(plan, "Plan").fill("Warm fluids for five days");
  await button(plan, "Add plan").click();
  await expect(page.getByText("Warm fluids for five days")).toBeVisible();

  await button(page, "Write prescription").click();
  const prescription = dialog(page, "Write prescription");
  await select(prescription, "Medicine").fill("Paracetamol");
  await input(prescription, "Dosage").fill("500 mg");
  await input(prescription, "Frequency").fill("Twice a day");
  await input(prescription, "Days").fill("5");
  await button(prescription, "Save prescription").click();
  await expect(page.getByText("Paracetamol 500 mg")).toBeVisible();

  await button(page, "Fill in general review").click();
  const review = dialog(page, "General review");
  await review.getByRole("combobox").first().selectOption({ index: 1 });
  await button(review, "Save form").click();
  await expectToast(page, "Form saved");

  await page.reload();
  for (const text of ["120/80 mmHg", "Acute pharyngitis", "Warm fluids for five days", "Paracetamol 500 mg"]) await expect(page.getByText(text)).toBeVisible();
  await expect(input(page, "Notes")).toHaveValue("Throat is red. No fever.");

  await button(page, "Sign visit").click();
  await button(dialog(page, "Sign this visit?"), "Sign visit").click();
  await expect(page.getByText("Signed", { exact: true })).toBeVisible();
  await expect(button(page, "Save notes")).toHaveCount(0);
  await expect(button(page, "Record vitals")).toHaveCount(0);
  await input(page, "New addendum").fill("Called on day two, feeling better");
  await button(page, "Add addendum").click();
  await expect(page.locator("main li").getByText("Called on day two, feeling better")).toBeVisible();

  await page.goto("/prescriptions");
  await page.getByRole("searchbox").fill(patient.name);
  await expect(page.locator("main tbody tr")).toHaveCount(1);

  await desk.goto(page.url().replace("/prescriptions", "/encounters"));
  await expect(desk.getByText("You do not have access to this")).toBeVisible();
  await desk.context().close();
});

test("warns instead of overwriting when two people edit the same notes", async ({ page, browser }) => {
  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  const patient = await registerPatient(desk);
  await desk.context().close();
  await page.goto("/encounters");
  await button(page, "Start walk-in visit").click();
  const start = dialog(page, "Start walk-in visit");
  await choosePatient(page, start, patient.name);
  await input(start, "Main complaint").fill("Cough");
  await button(start, "Start visit").click();
  await expect(input(page, "Notes")).toBeVisible();
  const second = await page.context().newPage();
  await second.goto(page.url());
  await input(second, "Notes").fill("Saved first");
  await button(second, "Save notes").click();
  await expectToast(second, "Notes saved");
  // Adding vitals reloads the visit. The typed notes must stay.
  await input(page, "Notes").fill("Saved second");
  await button(page, "Record vitals").click();
  await input(dialog(page, "Record vitals"), "Heart rate (bpm)").fill("72");
  await button(dialog(page, "Record vitals"), "Record vitals").click();
  await expect(page.getByText("72 bpm")).toBeVisible();
  await button(page, "Save notes").click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(input(page, "Notes")).toHaveValue("Saved second");
});

test("creates, comments on and completes a task", async ({ page }) => {
  const title = `Call lab ${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  await page.goto("/tasks");
  await button(page, "New task").click();
  const form = dialog(page, "New task");
  await button(form, "Create task").click();
  await expect(form.getByText("Title is required")).toBeVisible();
  await input(form, "Title").fill(title);
  await select(form, "Priority").selectOption("Urgent");
  await select(form, "Location").selectOption("Harbor Central");
  await button(form, "Create task").click();
  await expectToast(page, "Task created");
  await expect(form).toBeHidden();
  await select(page, "Priority").selectOption("Urgent");
  // The list is sorted by due date, so a task without one can be on a later page.
  while (!(await button(page, title).isVisible()) && (await button(page, "Next page").isEnabled())) {
    await button(page, "Next page").click();
    await expect(page.getByRole("status", { name: "Refreshing" })).toHaveCount(0);
  }
  await button(page, title).click();
  const details = dialog(page, "Task");
  await input(details, "Add a comment").fill("Left a message");
  await button(details, "Add comment").click();
  await expect(details.locator("li").getByText("Left a message")).toBeVisible();
  await button(details, "Mark done").click();
  await expect(details.getByText("Done", { exact: true })).toBeVisible();
});
