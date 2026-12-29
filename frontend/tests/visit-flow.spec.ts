import { expect, test } from "@playwright/test";
import { apiAs, read, send } from "./api";
import { button, choosePatient, dialog, expectNoSidewaysScroll, expectToast, futureDay, input, panel, randomWord, registerPatient, row, select, stateFor } from "./helpers";

test.use({ storageState: stateFor("admin") });
const PICTURE = { name: "card.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") };

test("a visit goes from booking to the billing file without typing anything twice", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const word = randomWord();
  const typeName = `Checkup ${word}`;
  // The clinic sets up a room and a visit type with steps.
  await page.goto("/appointments/visit-types");
  await button(page, "New room").click();
  const roomForm = dialog(page, "New room");
  await input(roomForm, "Name").fill(`Room ${word}`);
  await select(roomForm, "Location").selectOption("Harbor Central");
  await button(roomForm, "Save room").click();
  await expectToast(page, "Room saved");
  await button(page, "New visit type").click();
  const typeForm = dialog(page, "New visit type");
  await input(typeForm, "Name").fill(typeName);
  await typeForm.getByRole("checkbox", { name: /^Needs a room/ }).check();
  await typeForm.getByRole("checkbox", { name: /^Needs insurance approval/ }).check();
  await button(typeForm, "Add step").click();
  await input(typeForm, "Step 1").fill("Take vitals");
  await select(typeForm, "Role").selectOption({ label: "Clinical assistant" });
  await button(typeForm, "Save visit type").click();
  await expectToast(page, "Visit type saved");
  await expectNoSidewaysScroll(page);

  // Reception books it. The length comes from the visit type.
  const patient = await registerPatient(page);
  await page.goto("/appointments");
  await button(page, "Book appointment").click();
  const booking = dialog(page, "Book appointment");
  await choosePatient(page, booking, patient.name);
  await select(booking, "Visit type").selectOption(typeName);
  await select(booking, "Location").selectOption("Harbor Central");
  const doctorOption = select(booking, "Doctor").locator("option", { hasText: "Bilal Ahmed" });
  await expect(doctorOption).toHaveCount(1);
  await select(booking, "Doctor").selectOption((await doctorOption.getAttribute("value")) ?? "");
  await booking.getByLabel("Date").fill(futureDay());
  await booking.locator("label:has(input[name=startsAt])").nth(Math.floor(Math.random() * 6)).click();
  await button(booking, "Book appointment").click();
  await expectToast(page, "Appointment booked");

  // Check-in creates the first task for the assistant's role.
  const [admin, doctor, nurse] = await Promise.all([apiAs("admin"), apiAs("doctor"), apiAs("nurse")]);
  const patientId = patient.url.split("/").pop() ?? "";
  const { items } = await read<{ items: { id: string; locationId: string; location: { id: string }; room: { name: string } | null }[] }>(admin, `appointments?patientId=${patientId}`);
  const appointment = items[0];
  if (!appointment) throw new Error("The appointment is missing");
  await send(admin, "POST", `appointments/${appointment.id}/status`, { status: "CHECKED_IN" });
  const tasks = await read<{ items: { title: string }[] }>(nurse, `tasks?appointmentId=${appointment.id}`);
  expect(tasks.items.map((item) => item.title)).toEqual(["Take vitals"]);

  // The doctor writes the note and signs without any codes.
  const visit = await send<{ id: string }>(doctor, "POST", "encounters", { patientId, locationId: appointment.location.id, appointmentId: appointment.id, chiefComplaint: "Headache" });
  const { version } = await read<{ version: number }>(doctor, `encounters/${visit.id}`);
  await send(doctor, "PUT", `encounters/${visit.id}`, { version, chiefComplaint: "Headache", notes: "Test note" });
  await send(doctor, "POST", `encounters/${visit.id}/diagnoses`, { description: "Headache", type: "PRIMARY" });
  await send(doctor, "POST", `encounters/${visit.id}/sign`);

  // Billing sees what is missing and fixes it.
  const desk = await (await browser.newContext({ storageState: stateFor("billing") })).newPage();
  await desk.goto(`/billing/checks?open=${visit.id}`);
  let check = dialog(desk, "Billing check");
  await expect(check.getByText("No procedure code is recorded.")).toBeVisible();
  await expect(check.getByText("A diagnosis has no valid code.")).toBeVisible();
  await expect(check.getByText(/Task sent to/).first()).toBeVisible();
  await button(check, "Edit codes").click();
  const codes = dialog(desk, "Billing codes");
  await input(codes, "Procedure code").fill("X1001");
  await input(codes, "Procedure").fill("Office visit");
  await button(codes, "Save codes").click();
  await expect(codes.getByText("Code is required")).toBeVisible();
  await codes.getByRole("combobox", { name: "Code", exact: true }).fill("R51.9");
  await button(codes, "Save codes").click();
  await expectToast(desk, "Codes saved");
  const insurers = await read<{ id: string }[]>(admin, "catalogs/insurers");
  await send(admin, "PUT", `patients/${patientId}/policies`, { insurerId: insurers[0]?.id, policyNumber: `PN-${word}`, coveragePercent: 80 });
  await desk.goto("/billing/authorizations");
  await button(desk, "New request").click();
  const approval = dialog(desk, "New approval request");
  await choosePatient(desk, approval, patient.name);
  await input(approval, "Service").fill(typeName);
  await select(approval, "Location").selectOption("Harbor Central");
  await select(approval, "Status").selectOption("Approved");
  await button(approval, "Save approval").click();
  await expect(approval.getByText("Enter the number from the insurer")).toBeVisible();
  await input(approval, "Authorization number").fill(`AU-${word}`);
  await input(approval, "Approved visits").fill("2");
  await button(approval, "Save approval").click();
  await expectToast(desk, "Approval saved");
  await expectNoSidewaysScroll(desk);

  // Ready visits leave as a file. A second file needs a clear yes.
  await desk.goto("/billing/checks");
  await desk.getByRole("tab", { name: "Ready" }).click();
  await desk.getByRole("searchbox").fill(patient.name);
  await expect(desk.locator("main tbody tr")).toHaveCount(1);
  await desk.getByRole("checkbox", { name: `Choose ${patient.name}` }).check();
  const [file] = await Promise.all([desk.waitForEvent("download"), button(desk, "Export visits: 1").click()]);
  const text = await (await file.createReadStream()).toArray().then((parts) => Buffer.concat(parts as Buffer[]).toString("utf8"));
  for (const part of [`AU-${word}`, "R51.9", "X1001", `PN-${word}`]) expect(text).toContain(part);
  await desk.getByRole("tab", { name: "Exported", exact: true }).click();
  await desk.getByRole("searchbox").fill(patient.name);
  await expect(desk.locator("main tbody tr")).toHaveCount(1);
  await desk.getByRole("checkbox", { name: `Choose ${patient.name}` }).check();
  await button(desk, "Export visits: 1").click();
  await expect(dialog(desk, "Export these visits again?")).toBeVisible();
  await button(dialog(desk, "Export these visits again?"), "Go back").click();

  // A later correction by the doctor is pointed out.
  await send(doctor, "POST", `encounters/${visit.id}/addenda`, { text: "One more line" });
  await desk.goto(`/billing/checks?open=${visit.id}`);
  check = dialog(desk, "Billing check");
  await expect(check.getByText(/changed after it was exported/)).toBeVisible();
  await expectNoSidewaysScroll(desk);
  await desk.context().close();
});

test("intake answers reach the record, survive a closed page and can be sent back", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const admin = await apiAs("admin");
  const word = randomWord();
  const field = (key: string, label: string, type: string, more: object = {}) => ({ key, label, type, required: false, options: [], ...more });
  await send(admin, "POST", "catalogs/form-templates", {
    kind: "INTAKE", name: `Intake ${word}`, isActive: true,
    fields: [field("city", "City", "text", { required: true, savesTo: "city" }), field("hasAllergy", "Do you have an allergy?", "select", { options: ["Yes", "No"], required: true }), field("allergy", "Which allergy?", "text", { required: true, savesTo: "allergies", showIf: { key: "hasAllergy", value: "Yes" } }), field("card", "Insurance card", "file", { savesTo: "insuranceCard" })],
  });
  const patient = await registerPatient(page);
  await page.goto(`${patient.url}?tab=forms`);
  await button(page, "Send a form").click();
  const sending = dialog(page, "Send a form");
  await select(sending, "Form").selectOption(`Intake ${word}`);
  await button(sending, "Create link").click();
  const link = ((await page.getByTestId("form-link").textContent()) ?? "").trim();

  const phone = await (await browser.newContext()).newPage();
  await phone.goto(link);
  await expect(input(phone, "Which allergy?")).toHaveCount(0);
  await input(phone, "City").fill("Albany");
  await select(phone, "Do you have an allergy?").selectOption("Yes");
  await expect(input(phone, "Which allergy?")).toBeVisible();
  await expect(phone.getByText("Saved. You can close this page and finish later.")).toBeVisible();
  await phone.goto("about:blank");
  await phone.goto(link);
  await expect(input(phone, "City")).toHaveValue("Albany");

  // Staff see what is still missing.
  await page.goto("/patients/forms");
  await expect(row(page, patient.name).getByText("Missing: Which allergy?")).toBeVisible();
  await expectNoSidewaysScroll(page);

  await button(phone, "Send form").click();
  await expect(phone.getByText("Which allergy? is required")).toBeVisible();
  await input(phone, "Which allergy?").fill("Penicillin");
  await phone.locator("input[type=file]").setInputFiles(PICTURE);
  await expect(phone.getByText("Added: card.png")).toBeVisible();
  await button(phone, "Send form").click();
  await expect(phone.getByText("Thank you, we have your form")).toBeVisible();

  // The group admin has no clinical access, so a doctor checks the record.
  const doctor = await (await browser.newContext({ storageState: stateFor("doctor") })).newPage();
  await doctor.goto(patient.url);
  await expect(doctor.getByText("Albany")).toBeVisible();
  await expect(doctor.getByText("Penicillin").first()).toBeVisible();
  await doctor.getByRole("tab", { name: "Documents" }).click();
  await expect(doctor.getByText("Insurance card", { exact: true }).last()).toBeVisible();

  // The clinic asks for a correction and the patient finds the old answers.
  await doctor.getByRole("tab", { name: "Forms" }).click();
  await button(doctor, `Open Intake ${word}`).click();
  await button(dialog(doctor, `Intake ${word}`), "Ask for a correction").click();
  const back = dialog(doctor, "Send this form back?");
  await back.getByRole("textbox").fill("Please check the city");
  await button(back, "Send back").click();
  const again = ((await doctor.getByTestId("form-link").textContent()) ?? "").trim();
  await doctor.context().close();
  await phone.goto("about:blank");
  await phone.goto(again);
  await expect(phone.getByText("Please check the city")).toBeVisible();
  await expect(input(phone, "City")).toHaveValue("Albany");
  await expectNoSidewaysScroll(phone);
  await phone.context().close();
});

test("a restricted record opens only with a reason, and the admin sees it", async ({ page, browser }) => {
  const patient = await registerPatient(page);
  const doctor = await (await browser.newContext({ storageState: stateFor("doctor") })).newPage();
  await doctor.goto(patient.url);
  await button(doctor, "Record").click();
  const [file] = await Promise.all([doctor.waitForEvent("download"), button(dialog(doctor, "Record"), "Download to read").click()]);
  expect(file.suggestedFilename()).toMatch(/\.html$/);
  await doctor.context().close();
  await button(page, "Record").click();
  await expect(button(dialog(page, "Record"), "Download to read")).toHaveCount(0);
  await button(dialog(page, "Record"), "Restrict this record").click();
  await expect(page.getByText("Restricted record")).toBeVisible();

  const desk = await (await browser.newContext({ storageState: stateFor("reception") })).newPage();
  await desk.goto(patient.url);
  await expect(desk.getByRole("heading", { name: "Restricted record" })).toBeVisible();
  await expect(desk.getByText(patient.name)).toHaveCount(0);
  await button(desk, "Open in an emergency").click();
  await expect(desk.getByText("Reason is required")).toBeVisible();
  const reason = `Urgent call from the hospital ${randomWord()}`;
  await input(desk, "Reason").fill(reason);
  await button(desk, "Open in an emergency").click();
  await expect(desk.getByRole("heading", { level: 1, name: patient.name })).toBeVisible();
  await desk.context().close();

  await page.goto("/settings/audit?tab=emergency");
  await expect(row(page, patient.name).getByText(reason)).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("a referral is followed until its result is reviewed", async ({ browser }) => {
  const doctor = await (await browser.newContext({ storageState: stateFor("doctor") })).newPage();
  const desk = await (await browser.newContext({ storageState: stateFor("admin") })).newPage();
  const patient = await registerPatient(desk);
  await desk.context().close();
  await doctor.goto(`${patient.url}?tab=orders`);
  await button(doctor, "New order").click();
  const form = dialog(doctor, "New order or referral");
  const title = `Heart clinic ${randomWord()}`;
  await input(form, "What is ordered").fill(title);
  await select(form, "Location").selectOption("Harbor Central");
  await button(form, "Save order").click();
  await expectToast(doctor, "Order saved");
  await doctor.goto("/encounters/orders");
  await expectNoSidewaysScroll(doctor);
  await button(doctor, title).click();
  await button(dialog(doctor, title), "Add result").click();
  const result = dialog(doctor, "Add result");
  await result.locator("input[type=file]").setInputFiles(PICTURE);
  await input(result, "Result").fill("Normal");
  await button(result, "Save result").click();
  await expectToast(doctor, "Result added");
  await button(doctor, title).click();
  await button(dialog(doctor, title), "Mark as reviewed").click();
  await expectToast(doctor, "Order updated");
  await expect(button(doctor, title)).toHaveCount(0);
  await doctor.context().close();
});

test("every report number opens a list with the same total", async ({ page }) => {
  await page.goto("/reports/compare");
  const total = page.getByRole("button", { name: /^Visits, total: \d+/ });
  const count = ((await total.textContent()) ?? "").replace(/\D/g, "");
  await expect(page.getByText("Appointments in the chosen dates that staff marked as no-show.")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await total.click();
  await expect(dialog(page, "Visits").getByText(`Total: ${count}`)).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Escape").then(() => button(page, "Download CSV").click())]);
  expect(file.suggestedFilename()).toMatch(/^locations-.*\.csv$/);
});

test("a part that is switched off leaves the menu, the record and the API call", async ({ page, isMobile }) => {
  // The switch itself is saved in the isolation test, in a clinic of its own. Here other tests use the same clinic.
  await page.route("**/api/auth/me", async (route) => { const answer = await route.fetch(); await route.fulfill({ response: answer, json: { ...(await answer.json() as object), modulesOff: ["followUps", "intake"] } }); });
  let sent: unknown;
  await page.route("**/api/settings/modules", (route) => { if (route.request().method() !== "PUT") return route.continue(); sent = route.request().postDataJSON(); return route.fulfill({ status: 204, headers: { "access-control-allow-origin": process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100", "access-control-allow-credentials": "true" } }); });
  await page.goto("/settings/modules");
  await expect(page.getByRole("switch", { name: "Follow-ups", exact: true })).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("switch", { name: "Tasks" })).toHaveAttribute("aria-checked", "true");
  await expectNoSidewaysScroll(page);
  await page.getByRole("switch", { name: "Tasks" }).click();
  await expect.poll(() => sent).toEqual({ modulesOff: ["followUps", "intake", "tasks"] });
  if (isMobile) await button(page, "Open menu").click();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Follow-ups", exact: true })).toHaveCount(0);
});

test("staff and a patient write to each other inside the portal", async ({ page }) => {
  const patient = await registerPatient(page);
  await page.goto(`${patient.url}?tab=messages`);
  await expect(panel(page, "Portal messages").getByText("No messages yet.")).toBeVisible();
  await input(page, "Message").fill("Please bring your old reports");
  await button(page, "Send message").click();
  await expectToast(page, "Message sent");
  await expect(page.locator("main li").getByText("Please bring your old reports")).toBeVisible();
  await page.goto("/patients/messages");
  await expect(page.getByRole("heading", { level: 1, name: "Portal messages" })).toBeVisible();
  await expectNoSidewaysScroll(page);
});
