import { expect, test, type Page } from "@playwright/test";
import { button, demoPassword, dialog, expectNoSidewaysScroll, input, openMenu, panel, randomWord, registerPatient, select, signIn, stateFor } from "./helpers";
import { fromMail } from "./mail";
import { totp } from "./totp";

const CLINIC = "demo-harbor-clinics";

// Picks days until the doctor has a free time, then chooses it.
const chooseTime = async (page: Page): Promise<void> => {
  const free = page.getByRole("group", { name: /^Time/ }).locator("label");
  const start = 5 + Math.floor(Math.random() * 60);
  for (let day = start; day < start + 8; day += 1) {
    await page.getByLabel("Date", { exact: false }).first().fill(new Date(Date.now() + day * 86_400_000).toISOString().slice(0, 10));
    await expect(page.getByRole("status", { name: "Loading times" })).toHaveCount(0);
    await expect(free.first().or(page.getByText("Try another date."))).toBeVisible();
    if (await free.count()) return free.nth(Math.floor(Math.random() * (await free.count()))).click();
  }
  throw new Error("No free time in eight days");
};

test("a visitor books online, then cancels from the emailed link", async ({ page }) => {
  const email = `${randomWord().toLowerCase()}@demo.test`;
  const since = Date.now();
  await page.goto(`/c/${CLINIC}`);
  await expect(page.getByRole("heading", { level: 1, name: "Harbor Clinics (Demo)" })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await button(page, "Book this visit").click();
  await expect(page.getByText("First name is required")).toBeVisible();
  await button(page, "Book Dr. Bilal Ahmed").click();
  if (!(await select(page, "Location").inputValue())) await select(page, "Location").selectOption({ index: 1 });
  await chooseTime(page);
  await input(page, "First name").fill("Test");
  await input(page, "Last name").fill(randomWord());
  await page.getByLabel("Date of birth").fill("1990-05-14");
  await select(page, "Gender").selectOption("Female");
  await input(page, "Phone").fill(`+92 300 ${String(Date.now()).slice(-7)}`);
  await input(page, "Email").fill(email);
  await expect(page.getByText("Date is required")).toHaveCount(0);
  await button(page, "Book this visit").click();
  await expect(page.getByText("Your visit is booked")).toBeVisible();

  await page.goto(await fromMail(email, /(http\S+\/my-appointment#token=\S+)/, since));
  await expect(page.getByText("Dr. Bilal Ahmed")).toBeVisible();
  await button(page, "Cancel appointment").click();
  await button(dialog(page, "Cancel this appointment?"), "Cancel appointment").click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
});

test("a patient signs a consent form from a private link", async ({ page, browser }) => {
  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  await registerPatient(desk);
  await desk.getByRole("tab", { name: "Forms" }).click();
  await button(desk, "Send a form").click();
  const send = dialog(desk, "Send a form");
  await select(send, "Form").selectOption({ label: "Treatment consent" });
  await button(send, "Create link").click();
  const link = (await desk.getByTestId("form-link").textContent()) ?? "";
  expect(link).toContain("/form#token=");

  await page.goto(link.trim());
  await expect(page.getByRole("heading", { level: 1, name: "Treatment consent" })).toBeVisible();
  await button(page, "Sign and send").click();
  await expect(page.getByText("Sign in the box")).toBeVisible();
  await input(page, "Full name of the person signing").fill("Test Patient");
  const pad = page.getByRole("img", { name: "Sign in this box" });
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  if (!box) throw new Error("The signature box is not visible");
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 60, { steps: 5 });
  await page.mouse.up();
  await button(page, "Sign and send").click();
  await expect(page.getByText("Thank you, we have your form")).toBeVisible();

  await desk.reload();
  await desk.getByRole("tab", { name: "Forms" }).click();
  await expect(panel(desk, "Forms").getByText("Done", { exact: true })).toBeVisible();
  await desk.context().close();
});

test("private pages refuse missing and wrong links", async ({ page }) => {
  await page.goto("/form");
  await expect(page.getByText("This link is not complete")).toBeVisible();
  await page.goto("/feedback#token=wrong-token-value");
  await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
  await page.goto("/display");
  await expect(page.getByText("This address is not complete")).toBeVisible();
  await page.goto("/display#key=demo-waiting-room-screen");
  await page.reload();
  await expect(page.getByText("Now calling")).toBeVisible();
});

test("a patient opens the portal with an emailed code and sees only their own record", async ({ page }, info) => {
  const contact = info.project.name === "mobile" ? "patient8@demo.test" : "patient7@demo.test";
  const since = Date.now();
  await page.goto(`/portal?clinic=${CLINIC}`);
  await expect(page.getByText("Harbor Clinics (Demo)")).toBeVisible();
  await input(page, "Email or phone").fill(contact);
  await button(page, "Continue").click();
  await input(page, "6-digit code").fill("000000");
  await button(page, "Sign in").click();
  await expect(page.getByText("The code is not correct or has expired.")).toBeVisible();
  await input(page, "6-digit code").fill(await fromMail(contact, /(\d{6}) is your/, since));
  await button(page, "Sign in").click();
  await expect(page.getByRole("tab", { name: "Appointments" })).toBeVisible();
  for (const tab of await page.getByRole("tab").all()) {
    await tab.click();
    await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await expectNoSidewaysScroll(page);
  }
  // A patient session opens no staff page.
  await page.goto("/patients");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/portal");
  await button(page, "Sign out").click();
  await expect(input(page, "Email or phone")).toBeVisible();
});

test("a new clinic signs up, sets a password and turns on two-step sign-in", async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  const email = `${randomWord().toLowerCase()}@demo.test`;
  const since = Date.now();
  await page.goto("/signup");
  await button(page, "Start free trial").click();
  await expect(page.getByText("Clinic name is required")).toBeVisible();
  await input(page, "Clinic name").fill(`Clinic ${randomWord()}`);
  await input(page, "First name").fill("Test");
  await input(page, "Last name").fill("Owner");
  await input(page, "Email").fill(email);
  await button(page, "Start free trial").click();
  await expect(page.getByText("Check your email")).toBeVisible();

  await page.goto(await fromMail(email, /(http\S+\/reset-password#token=\S+)/, since));
  await page.getByLabel("New password").fill(demoPassword());
  await page.getByLabel("Repeat password").fill(demoPassword());
  await button(page, "Save password").click();
  await expect(page.getByText("Sign in with your new password.")).toBeVisible();
  await signIn(page, email, demoPassword());
  // Nothing opens before the second step is set up.
  await expect(page.getByRole("heading", { name: "Protect your account first" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expectNoSidewaysScroll(page);
  await button(page, "Set up").click();
  const setup = dialog(page, "Set up two-step sign-in");
  const key = (await setup.getByTestId("two-factor-key").textContent()) ?? "";
  await input(setup, "Code").fill(totp(key));
  await button(setup, "Turn on").click();
  const shown = page.getByTestId("recovery-codes").getByRole("listitem");
  await expect(shown).toHaveCount(8);
  const codes = await shown.allTextContents();
  expect(codes).toHaveLength(8);
  await button(page, "I saved them").click();
  await expect(page.getByRole("heading", { name: "Hello, Test" })).toBeVisible();
  // A new clinic starts empty and never sees another clinic's patients.
  await (await openMenu(page, isMobile)).getByRole("link", { name: "Patients" }).click();
  await expect(page).toHaveURL(/\/patients$/);
  await expect(page.locator("main tbody tr")).toHaveCount(0);
  await page.goto("/subscription");
  await expect(page.getByText("Free trial", { exact: true }).first()).toBeVisible();

  await page.goto("/profile");
  await expect(page.getByText("Your clinic asks everyone to keep this on.")).toBeVisible();
  await button(page, "Account menu").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await signIn(page, email, demoPassword());
  await input(page, "Code from your app").fill("123456");
  await button(page, "Sign in").click();
  await expect(page.getByRole("alert").filter({ hasText: /code/i })).toBeVisible();
  await input(page, "Code from your app").fill(codes[0] ?? "");
  await button(page, "Sign in").click();
  await expect(page.getByRole("heading", { name: "Hello, Test" })).toBeVisible();
});

test("Urdu turns the page around and stays after a refresh", async ({ page }) => {
  await page.goto(`/c/${CLINIC}`);
  await button(page, "اردو").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "معائنہ بک کریں" })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await button(page, "English").click();
  await expect(page.getByRole("heading", { name: "Book a visit" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("shows the offline page without a connection and keeps no patient data", async ({ page, context }) => {
  await page.goto("/login");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  const stored = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map((item) => new URL(item.url).pathname)))).flat());
  expect(stored.length).toBeGreaterThan(0);
  expect(stored.filter((path) => path.includes("/api/") || path.includes("/patients"))).toEqual([]);
  await context.setOffline(true);
  await page.goto("/patients");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/offline|connection/i);
});
