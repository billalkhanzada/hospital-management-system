import { expect, test, type Browser, type Page } from "@playwright/test";
import { button, choosePatient, dialog, expectNoSidewaysScroll, expectToast, input, panel, randomWord, registerPatient, row, select, stateFor } from "./helpers";

const newPatient = async (browser: Browser): Promise<{ name: string; url: string }> => {
  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  const patient = await registerPatient(desk);
  await desk.context().close();
  return patient;
};
const openTab = async (page: Page, url: string, tab: string): Promise<void> => {
  await page.goto(url);
  await page.getByRole("tab", { name: tab, exact: true }).click();
};

test.describe("as a doctor", () => {
  test.use({ storageState: stateFor("doctor") });

  test("stops an unsafe prescription, then prints a safe one with Urdu instructions", async ({ page, browser }) => {
    test.setTimeout(90_000);
    const patient = await newPatient(browser);
    await openTab(page, patient.url, "Medical history");
    await button(page, "Add entry").click();
    const entry = dialog(page, /history/i);
    await select(entry, "Type").selectOption("Allergy");
    await input(entry, "Title").fill("Penicillin");
    await entry.getByRole("button", { name: /^(Add|Save)/ }).click();
    await expect(page.getByText("Allergies:")).toBeVisible();

    await page.goto("/encounters");
    await button(page, "Start walk-in visit").click();
    const start = dialog(page, "Start walk-in visit");
    await choosePatient(page, start, patient.name);
    await input(start, "Main complaint").fill("Sore throat");
    await button(start, "Start visit").click();
    await expect(page).toHaveURL(/\/encounters\/.{12,}/);
    await button(page, "Write prescription").click();
    const form = dialog(page, "Write prescription");
    // The dose is filled in from the clinic's list, so the list must be there first.
    await expect(form.locator('datalist option[value="Amoxicillin"]')).toBeAttached();
    await select(form, "Medicine").fill("Amoxicillin");
    await expect(input(form, "Dosage")).toHaveValue("500 mg");
    await input(form, "Frequency").fill("Three times a day");
    await input(form, "Days").fill("5");
    await form.getByRole("group", { name: "Urdu instructions" }).getByRole("button").first().click();
    const instructions = await input(form, "Instructions").inputValue();
    expect(instructions).toMatch(/[\u0600-\u06FF]/);
    await button(form, "Save prescription").click();
    await expect(form.getByRole("alert").filter({ hasText: /penicillin/i }).first()).toBeVisible();
    await expect(input(form, "Reason to prescribe anyway")).toBeVisible();
    await select(form, "Medicine").fill("Paracetamol");
    await button(form, "Save prescription").click();
    await expect(form).toBeHidden();
    await page.getByRole("link", { name: "Print prescription" }).click();
    await expect(page.getByText(/Paracetamol/)).toBeVisible();
    await expect(page.getByText(instructions)).toBeVisible();
    await expect(button(page, "Print or save as PDF")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("orders lab tests, enters results and reviews them", async ({ page, browser }) => {
    const patient = await newPatient(browser);
    await openTab(page, patient.url, "Care");
    await button(page, "Order tests").click();
    const order = dialog(page, "Order lab tests");
    await button(order, "Order tests").click();
    await expect(order.getByText("Choose at least one test")).toBeVisible();
    await order.getByRole("checkbox", { name: /Haemoglobin/ }).check();
    await button(order, "Order tests").click();
    await expect(order).toBeHidden();
    await page.getByRole("link", { name: /^LAB-/ }).click();
    await button(page, "Sample taken").click();
    await button(page, "Enter results").click();
    const results = dialog(page, "Enter results");
    await results.getByRole("textbox").first().fill("6");
    await button(results, "Save results").click();
    await expect(page.getByText("Low", { exact: true })).toBeVisible();
    await button(page, "Mark reviewed").click();
    await expectToast(page, "Results reviewed");
    await expect(button(page, "Mark reviewed")).toHaveCount(0);
  });

  test("records a tooth finding, gum depths, a score, a vaccine and home exercises", async ({ page, browser }) => {
    test.setTimeout(90_000);
    const patient = await newPatient(browser);
    await openTab(page, patient.url, "Charts");
    const teeth = panel(page, "Tooth chart");
    await teeth.getByRole("button", { name: /\b36\b/ }).click();
    await teeth.getByRole("button", { name: /^Add finding/ }).click();
    const finding = dialog(page, "Tooth 36");
    await finding.getByLabel("Finding").fill("Caries");
    await button(finding, "Add finding").click();
    await expect(teeth.getByText("Caries")).toBeVisible();
    await teeth.getByRole("button", { name: /^Mark/ }).click();
    await expectToast(page, "Tooth updated");

    await button(page, "Measure gums").click();
    const gums = dialog(page, "Measure gums");
    const places = gums.getByRole("textbox", { name: /^Tooth 16,/ });
    await expect(places).toHaveCount(6);
    for (const place of await places.all()) await place.fill("5");
    await button(gums, "Save measurements").click();
    await expectToast(page, "Measurements saved");

    await button(page, "Add score").click();
    const score = dialog(page, "Add score");
    await select(score, "Score").selectOption({ index: 1 });
    await input(score, "Result").fill("40");
    await button(score, "Add score").click();
    await expect(score).toBeHidden();

    await page.getByRole("tab", { name: "Care", exact: true }).click();
    await button(page, "Add vaccination").click();
    const vaccine = dialog(page, "Add vaccination");
    await input(vaccine, "Vaccine").fill("Hepatitis B");
    await vaccine.getByLabel("Date given").fill("2026-01-10");
    await button(vaccine, "Save vaccination").click();
    await expect(page.getByText("Hepatitis B")).toBeVisible();

    await button(page, "New exercise plan").click();
    const plan = dialog(page, "New exercise plan");
    await input(plan, "Title").fill("Lower back, week 1");
    await select(plan, "Exercise").selectOption({ index: 1 });
    await input(plan, "How often").fill("Daily");
    await input(plan, "Sets").fill("2");
    await input(plan, "Repetitions").fill("10");
    await button(plan, "Save exercise plan").click();
    await expect(page.getByText("Lower back, week 1")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});

test.describe("as billing staff", () => {
  test.use({ storageState: stateFor("billing") });

  test("takes an advance, bills an estimate, uses the advance and plans installments", async ({ page, browser }) => {
    test.setTimeout(90_000);
    const patient = await newPatient(browser);
    await openTab(page, patient.url, "Billing");
    await button(page, "Take advance").click();
    const advance = dialog(page, "Take an advance payment");
    await input(advance, "Amount (PKR)").fill("1000");
    if (!(await select(advance, "Location").inputValue())) await select(advance, "Location").selectOption("Harbor Central");
    await button(advance, "Record").click();
    await expect(page.getByTestId("credit-balance")).toContainText("1,000.00");

    await button(page, "New estimate").click();
    const estimate = dialog(page, "New estimate");
    await input(estimate, "Title").fill("Crown on 36");
    if (!(await select(estimate, "Location").inputValue())) await select(estimate, "Location").selectOption("Harbor Central");
    await select(estimate, "Service 1").selectOption({ index: 1 });
    await button(estimate, "Save estimate").click();
    await page.getByRole("button", { name: /^Patient accepts/ }).click();
    await panel(page, "Treatment estimates").getByRole("button", { name: /^Create invoice/ }).click();
    await expect(page).toHaveURL(/\/billing\/.{12,}/);
    const balance = page.getByTestId("invoice-balance");
    const before = await balance.textContent();
    await button(page, "Use advance").click();
    await button(dialog(page, "Use advance payment"), "Pay from advance").click();
    await expectToast(page, "Advance used");
    await expect(balance).not.toHaveText(before ?? "");

    await button(page, "Plan installments").click();
    await button(dialog(page, "Plan installments"), "Save installments").click();
    await expectToast(page, "Installments saved");
    await expectNoSidewaysScroll(page);
  });
});

test.describe("as the clinic owner", () => {
  test.use({ storageState: stateFor("owner") });

  test("records and voids an expense", async ({ page }) => {
    const text = `Expense ${randomWord()}`;
    await page.goto("/billing/expenses");
    await button(page, "Add expense").click();
    const form = dialog(page, "Add expense");
    await input(form, "Description").fill(text);
    await select(form, "Category").selectOption({ index: 1 });
    if (!(await select(form, "Location").inputValue())) await select(form, "Location").selectOption("Harbor Central");
    await input(form, "Amount (PKR)").fill("1500");
    await button(form, "Add expense").click();
    await button(page, `Void ${text}`).click();
    await button(dialog(page, "Void this expense?"), "Void expense").click();
    await expectToast(page, "Expense voided");
  });

  test("receives stock and corrects the count", async ({ page }) => {
    const lot = `L${randomWord()}`;
    await page.goto("/stock");
    await button(page, "Receive stock").click();
    const form = dialog(page, "Receive stock");
    await select(form, "Item").selectOption({ index: 1 });
    if (!(await select(form, "Location").inputValue())) await select(form, "Location").selectOption("Harbor Central");
    await input(form, "Lot number").fill(lot);
    await form.getByLabel("Expiry date").fill("2028-01-31");
    await input(form, "Quantity").fill("10");
    await input(form, "Unit cost (PKR)").fill("5");
    await button(form, "Receive stock").click();
    await expect(form).toBeHidden();
    await row(page, lot).getByRole("button", { name: /Correct/ }).click();
    const correct = dialog(page, `Correct lot ${lot}`);
    await input(correct, "Counted quantity").fill("8");
    await input(correct, "Reason").fill("Two were broken");
    await button(correct, "Save correction").click();
    await expectToast(page, "Stock corrected");
    await expect(row(page, lot)).toContainText("8");
  });

  test("adds a medicine to the clinic list and hides it", async ({ page }) => {
    const name = `Med ${randomWord()}`;
    await page.goto("/lists");
    await button(page, "New medicine").click();
    const form = dialog(page, "New medicine");
    await input(form, "Name").fill(name);
    await form.getByLabel(/Active ingredients/).fill("testium");
    await form.getByRole("button", { name: /^(Save|Add)/ }).click();
    await page.getByRole("searchbox").fill(name);
    await expect(row(page, name)).toBeVisible();
    await expect(row(page, name)).toContainText("In use");
    await button(page, `Edit ${name}`).click();
    const edit = dialog(page, "Edit medicine");
    await edit.getByRole("checkbox", { name: /Can be chosen/ }).uncheck();
    await edit.getByRole("button", { name: /^(Save|Add)/ }).click();
    await expect(row(page, name)).toContainText("Off");
  });

  test("checks a patient file before adding anyone", async ({ page }) => {
    const last = randomWord();
    await page.goto("/patients");
    await button(page, "Add from file").click();
    const form = dialog(page, "Add records from a file");
    await select(form, "Home location").selectOption("Harbor Central");
    const file = (text: string) => ({ name: "patients.csv", mimeType: "text/csv", buffer: Buffer.from(`firstName,lastName,dateOfBirth,gender,phone\n${text}`) });
    await form.locator('input[type="file"]').setInputFiles(file(`Test,${last},not a date,FEMALE,03001234567`));
    await button(form, "Check file").click();
    await expect(form.getByText(/^Row 2:/)).toBeVisible();
    await form.locator('input[type="file"]').setInputFiles(file(`Test,${last},1990-05-14,FEMALE,0300${String(Date.now()).slice(-7)}`));
    await button(form, "Check file").click();
    await button(form, "Add 1 records").click();
    await expectToast(page, "Records added");
    await page.getByRole("searchbox").first().fill(last);
    await expect(row(page, last)).toBeVisible();
  });
});
