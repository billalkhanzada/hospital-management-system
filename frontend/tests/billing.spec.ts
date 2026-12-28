import { expect, test } from "@playwright/test";
import { button, choosePatient, dialog, expectToast, input, registerPatient, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("billing") });

test("creates an invoice, takes payment, refunds and blocks overpayment", async ({ page, browser }) => {
  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  const patient = await registerPatient(desk);
  await desk.context().close();

  await page.goto("/billing");
  await button(page, "New invoice").click();
  const form = dialog(page, "New invoice");
  await button(form, "Create invoice").click();
  await expect(form.getByText("Patient is required")).toBeVisible();
  await choosePatient(page, form, patient.name);
  await select(form, "Location").selectOption("Harbor Central");
  await button(form, "Add service").click();
  const service = select(form, "Service");
  await service.selectOption({ label: (await service.locator("option", { hasText: "X-ray" }).textContent()) ?? "" });
  await input(form, "Quantity").fill("2");
  await button(form, "Create invoice").click();
  await expect(page).toHaveURL(/\/billing\/.{12,}/);

  // Two X-rays at 1,800 plus 5% tax.
  const balance = page.getByTestId("invoice-balance");
  await expect(balance).toContainText("3,780.00");

  await button(page, "Record payment").click();
  const payment = dialog(page, "Record payment");
  await input(payment, "Amount (PKR)").fill("5000");
  await expect(payment.getByText(/Enter an amount up to/)).toBeVisible();
  await input(payment, "Amount (PKR)").fill("1000");
  await button(payment, "Record payment").click();
  await expectToast(page, "Payment recorded");
  await expect(balance).toContainText("2,780.00");
  await page.reload();
  await expect(balance).toContainText("2,780.00");
  await expect(page.getByText("Partly paid")).toBeVisible();

  await button(page, "Refund").click();
  const refund = dialog(page, "Record refund");
  await input(refund, "Amount (PKR)").fill("400");
  await button(refund, "Continue").click();
  await expect(refund.getByText("Reason is required")).toBeVisible();
  await input(refund, "Reason").fill("Charged twice");
  await button(refund, "Continue").click();
  await button(dialog(page, /^Refund/), "Record refund").click();
  await expectToast(page, "Refund recorded");
  await expect(balance).toContainText("3,180.00");
});

test("voids an unpaid invoice with a reason", async ({ page, browser }) => {
  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  const patient = await registerPatient(desk);
  await desk.context().close();
  await page.goto("/billing");
  await button(page, "New invoice").click();
  const form = dialog(page, "New invoice");
  await choosePatient(page, form, patient.name);
  await select(form, "Location").selectOption("Harbor Central");
  await button(form, "Create invoice").click();
  await expect(form.getByText("Choose a consultation or add a service")).toBeVisible();
  await button(form, "Add service").click();
  await select(form, "Service").selectOption({ index: 1 });
  await button(form, "Create invoice").click();
  await button(page, "Void").click();
  const confirm = dialog(page, "Void this invoice?");
  await confirm.getByRole("textbox").fill("Entered by mistake");
  await button(confirm, "Void invoice").click();
  await expect(page.getByText("Voided: Entered by mistake")).toBeVisible();
  await expect(button(page, "Record payment")).toHaveCount(0);
});
