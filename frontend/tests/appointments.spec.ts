import { expect, test, type Locator, type Page } from "@playwright/test";
import { button, choosePatient, dialog, expectToast, futureDay, registerPatient, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("reception") });

const pickTime = async (form: Locator): Promise<string> => {
  const slot = form.locator("label:has(input[name=startsAt])").nth(Math.floor(Math.random() * 6));
  const time = ((await slot.textContent()) ?? "").trim();
  await slot.click();
  return time;
};

const book = async (page: Page, name: string, day: string): Promise<string> => {
  await page.goto("/appointments");
  await button(page, "Book appointment").click();
  const form = dialog(page, "Book appointment");
  await choosePatient(page, form, name);
  await select(form, "Visit type").selectOption("Consultation");
  await select(form, "Branch").selectOption("Harbor Clifton");
  await select(form, "Doctor").selectOption({ label: await doctorLabel(form, "Bilal Ahmed") });
  await form.getByLabel("Date").fill(day);
  const time = await pickTime(form);
  await button(form, "Book appointment").click();
  await expectToast(page, "Appointment booked");
  return time;
};

const doctorLabel = async (form: Locator, name: string): Promise<string> => {
  const option = select(form, "Doctor").locator("option", { hasText: name });
  await expect(option).toHaveCount(1);
  return (await option.textContent()) ?? "";
};

const openFirst = async (page: Page, url: string): Promise<Locator> => {
  await page.goto(url);
  await page.getByRole("tab", { name: "Appointments" }).click();
  await page.getByRole("button", { name: /^Open appointment/ }).first().click();
  return dialog(page, "Appointment");
};

test("books, moves and cancels an appointment", async ({ page }) => {
  const patient = await registerPatient(page);
  const time = await book(page, patient.name, futureDay());
  let details = await openFirst(page, patient.url);
  await expect(details.getByText(time).first()).toBeVisible();
  await expect(details.getByText("Scheduled")).toBeVisible();

  await button(details, "Move").click();
  const form = dialog(page, "Move appointment");
  await form.getByLabel("Date").fill(futureDay());
  const newTime = await pickTime(form);
  await button(form, "Move appointment").click();
  await expectToast(page, "Appointment moved");
  details = await openFirst(page, patient.url);
  await expect(details.getByText(newTime).first()).toBeVisible();

  await button(details, "Cancel appointment").click();
  const confirm = dialog(page, "Cancel this appointment?");
  await button(confirm, "Cancel appointment").click();
  await expect(confirm.getByText("Reason is required")).toBeVisible();
  await confirm.getByRole("textbox").fill("Patient asked to cancel");
  await button(confirm, "Cancel appointment").click();
  await expectToast(page, "Appointment cancelled");
  details = await openFirst(page, patient.url);
  await expect(details.getByText("Patient asked to cancel")).toBeVisible();
  await expect(button(details, "Move")).toHaveCount(0);
});

test("refuses a booking without a patient or time", async ({ page }) => {
  await page.goto("/appointments");
  await button(page, "Book appointment").click();
  const form = dialog(page, "Book appointment");
  await button(form, "Book appointment").click();
  await expect(form.getByText("Patient is required")).toBeVisible();
  await expect(form.getByText(/time/i).filter({ hasText: /required|choose/i }).first()).toBeVisible();
  await expect(form).toBeVisible();
});

test("tells the second person when a time was just taken", async ({ page, browser }) => {
  const first = await registerPatient(page);
  const other = await (await browser.newContext({ storageState: stateFor("owner") })).newPage();
  const day = futureDay();
  const open = async (target: Page): Promise<Locator> => {
    await target.goto(first.url);
    await button(target, "Book appointment").click();
    const form = dialog(target, "Book appointment");
    await select(form, "Visit type").selectOption("Consultation");
    await select(form, "Branch").selectOption("Harbor Clifton");
    await select(form, "Doctor").selectOption({ label: await doctorLabel(form, "Bilal Ahmed") });
    await form.getByLabel("Date").fill(day);
    await form.locator("label:has(input[name=startsAt])").first().click();
    return form;
  };
  const [mine, theirs] = [await open(page), await open(other)];
  await button(theirs, "Book appointment").click();
  await expectToast(other, "Appointment booked");
  await button(mine, "Book appointment").click();
  await expect(mine.getByRole("alert").first()).toBeVisible();
  await expect(mine).toBeVisible();
  await other.context().close();
});

test("shows the day, week, queue and list views", async ({ page }) => {
  await page.goto("/appointments");
  for (const name of ["Week", "Waiting queue", "All appointments", "Day"]) {
    await page.getByRole("tab", { name }).click();
    await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel").getByRole("alert")).toHaveCount(0);
  }
});

test("opens the booking form from a free place in the day", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones show the day as a list");
  await page.goto("/appointments");
  await button(page, "Next day").click();
  const doctor = page.getByRole("tabpanel").getByText("Dr. Mehreen Shah").and(page.locator("p"));
  await expect(doctor).toBeVisible();
  const area = await page.getByRole("tabpanel").locator(".overflow-auto").boundingBox();
  const heading = await doctor.boundingBox();
  if (!area || !heading) throw new Error("The calendar is not on the page");
  // Moves down the column until the calendar offers a free time.
  const offer = page.getByText(/^Book \d/);
  for (let down = 270; down < area.height && !(await offer.isVisible()); down += 40) await page.mouse.move(heading.x + 60, area.y + down);
  const time = ((await offer.textContent()) ?? "").replace("Book ", "");
  await page.mouse.down();
  await page.mouse.up();
  const form = dialog(page, "Book appointment");
  await expect(select(form, "Doctor").locator("option:checked")).toHaveText("Dr. Mehreen Shah");
  await expect(form.getByRole("radio", { name: time })).toBeChecked();

  // The clinic day starts before this doctor does.
  await button(form, "Go back").click();
  await page.mouse.move(heading.x + 60, area.y + 80);
  await page.mouse.down();
  await page.mouse.up();
  await expect(form.getByText("9:00 am: the doctor is not free then. Choose another time.")).toBeVisible();
});

test("jumps with the small month and hides a status", async ({ page, isMobile }) => {
  await page.goto("/appointments");
  const calendar = page.getByRole("complementary", { name: "Calendar" });
  const scheduled = calendar.getByRole("button", { name: /^Scheduled/ });
  const cards = page.getByRole("tabpanel").getByRole("button", { name: /, Scheduled$/ });
  await page.getByRole("tab", { name: "Week" }).click();
  await expect(cards.first()).toBeVisible();
  await scheduled.click();
  await expect(scheduled).toHaveAttribute("aria-pressed", "false");
  await expect(cards).toHaveCount(0);
  if (isMobile) return;
  await page.getByRole("tab", { name: "Day" }).click();
  await button(calendar, "Next month").click();
  const day = calendar.locator("section button[aria-pressed]").nth(15);
  const name = (await day.getAttribute("aria-label")) ?? "";
  await day.click();
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
});
