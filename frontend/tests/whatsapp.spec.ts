import { expect, test, type Locator, type Page } from "@playwright/test";
import { button, dialog, expectNoSidewaysScroll, expectToast, input, registerPatient, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("reception") });

// Presses a WhatsApp link and returns the chat it opened. Nothing is really sent.
const openChat = async (page: Page, link: Locator): Promise<{ number: string; text: string }> => {
  const [chat] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  await chat.waitForURL(/^https:\/\/wa\.me\//);
  const address = new URL(chat.url());
  await chat.close();
  return { number: address.pathname.slice(1), text: address.searchParams.get("text") ?? "" };
};

test("reception sends WhatsApp messages by hand and gives a portal code", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.context().route("https://wa.me/**", (route) => route.fulfill({ contentType: "text/html", body: "<p>WhatsApp</p>" }));
  const tail = String(Math.floor(1_000_000 + Math.random() * 9_000_000));
  const patient = await registerPatient(page);
  await button(page, "Edit").click();
  const edit = dialog(page, "Edit patient");
  await input(edit, "Phone").fill(`0300 ${tail}`);
  await select(edit, "Send messages by").selectOption("WhatsApp, sent by staff");
  await button(edit, "Save patient").click();
  await expectToast(page, "Patient saved");

  // A free message from the profile. The local number gets the country code.
  await button(page, "WhatsApp").click();
  const compose = dialog(page, "Send on WhatsApp");
  await input(compose, "Message").fill("Please bring your old reports & X-rays.");
  const free = await openChat(page, compose.getByRole("link", { name: "Open WhatsApp" }));
  expect(free).toEqual({ number: `92300${tail}`, text: "Please bring your old reports & X-rays." });
  await expect(compose).toBeHidden();

  // A form link waits in the list until someone sends it.
  await page.getByRole("tab", { name: "Forms", exact: true }).click();
  await button(page, "Send a form").click();
  const form = dialog(page, "Send a form");
  await select(form, "Form").selectOption({ index: 1 });
  await button(form, "Create link").click();
  const link = await page.getByTestId("form-link").innerText();
  await page.goto("/follow-ups?tab=messages");
  await select(page, "Status").selectOption("To send by hand");
  const waiting = page.getByRole("link", { name: new RegExp(`to ${patient.name} on WhatsApp`) });
  await expect(waiting).toBeVisible();
  await expectNoSidewaysScroll(page);
  const sent = await openChat(page, waiting);
  expect(sent.number).toBe(`92300${tail}`);
  expect(sent.text).toContain(link);
  await expect(waiting).toBeHidden();

  // The patient signs in with their phone number and the code from staff.
  await page.goto(patient.url);
  await button(page, "Portal code").click();
  const code = await page.getByTestId("portal-code").innerText();
  const invitation = await openChat(page, dialog(page, "Portal code").getByRole("link", { name: "Send on WhatsApp" }));
  expect(invitation.text).toContain(code);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(/https?:\S+\/portal\?clinic=\S+/.exec(invitation.text)?.[0] ?? "/portal");
  await input(visitor, "Email or phone").fill(`0300${tail}`);
  await button(visitor, "Continue").click();
  await expect(visitor.getByText("Enter the code that the clinic sent you on WhatsApp for")).toBeVisible();
  await input(visitor, "6-digit code").fill(code);
  await button(visitor, "Sign in").click();
  await expect(visitor.getByRole("tab", { name: "Appointments" })).toBeVisible();
  await visitor.context().close();
});
