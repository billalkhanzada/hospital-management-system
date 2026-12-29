import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { apiAs, newClinic, read, send } from "./api";
import { button, dialog, expectNoSidewaysScroll, expectToast, input, panel, randomWord, registerPatient, select, stateFor } from "./helpers";
import { fromMail } from "./mail";

test.use({ storageState: stateFor("owner") });
const PICTURE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

type Received = { method?: string; url?: string; key?: string; body: { resourceType: string; id: string; name?: { family: string }[] } };
// A small stand-in for another hospital system. It can be told to fail.
const startSystem = async () => {
  const state = { isDown: false, received: [] as Received[] };
  const server: Server = createServer((request, response) => {
    let text = "";
    request.on("data", (part: Buffer) => { text += part.toString(); });
    request.on("end", () => {
      if (state.isDown) return response.writeHead(503).end();
      state.received.push({ method: request.method, url: request.url, key: request.headers.authorization, body: JSON.parse(text) as Received["body"] });
      response.writeHead(200).end("{}");
    });
  });
  await new Promise<void>((done) => server.listen(0, "localhost", done));
  return { state, address: `http://localhost:${(server.address() as AddressInfo).port}/fhir`, stop: () => new Promise((done) => server.close(done)) };
};

const addLocation = async (api: APIRequestContext): Promise<{ id: string }> => send(api, "POST", "locations", { name: "Main clinic", code: "MAIN", timezone: "Asia/Karachi", hours: [] });
const addPatient = async (api: APIRequestContext, locationId: string, lastName: string, more: object = {}): Promise<string> =>
  (await send<{ id: string }>(api, "POST", "patients", { locationId, firstName: "Test", lastName, dateOfBirth: "1984-03-02", gender: "FEMALE", phone: `+92 300 ${String(Math.floor(1_000_000 + Math.random() * 8_999_999))}`, messageChannel: "EMAIL", language: "EN", ...more })).id;

test("changed records reach another system once, and failures are tried again", async () => {
  test.setTimeout(60_000);
  const word = randomWord();
  const api = await newClinic(word);
  const system = await startSystem();
  const place = await addLocation(api);
  const details = { provider: "FHIR_R4", displayName: "Test EHR", baseUrl: system.address, secret: "stand-in-key", isActive: true };
  const { id } = await send<{ id: string }>(api, "PUT", "integrations", details);
  const patientId = await addPatient(api, place.id, word);

  const listed = await read<{ hasSecret: boolean; secret?: string }[]>(api, "integrations");
  expect(listed[0]?.hasSecret).toBe(true);
  expect(JSON.stringify(listed)).not.toContain("stand-in-key");

  // The other system is down, so the record waits with its reason.
  system.state.isDown = true;
  await send(api, "POST", `integrations/${id}/run`);
  const queue = await read<{ items: { status: string; error: string; resourceId: string }[] }>(api, `sync-items?integrationId=${id}`);
  expect(queue.items).toEqual([expect.objectContaining({ status: "WAITING", error: "The other system answered 503.", resourceId: patientId })]);

  system.state.isDown = false;
  await send(api, "POST", `integrations/${id}/retry`);
  expect(system.state.received).toEqual([expect.objectContaining({ method: "PUT", url: `/fhir/Patient/${patientId}`, key: "Bearer stand-in-key" })]);
  expect(system.state.received[0]?.body.name?.[0]?.family).toBe(word);

  // Running it again sends nothing new.
  await send(api, "POST", `integrations/${id}/run`);
  expect(system.state.received).toHaveLength(1);
  expect((await read<{ sent: number; failed: number }[]>(api, "integrations"))[0]).toMatchObject({ sent: 1, failed: 0 });

  // A restricted record stays inside the clinic.
  const secretId = await addPatient(api, place.id, `${word}x`);
  await send(api, "PUT", `patients/${secretId}/restricted`, { isRestricted: true });
  await send(api, "POST", `integrations/${id}/run`);
  expect(system.state.received).toHaveLength(1);
  await system.stop();
});

test("an admin adds another system and sees its records", async ({ page, isMobile }) => {
  // One entry per type fits in a clinic, so each screen size uses its own.
  const [type, name] = isMobile ? ["HL7 v2 gateway", "Phone system"] : ["Custom API", "Desk system"];
  await page.goto("/settings/integrations");
  const systems = panel(page, "Other systems");
  await expect(systems).toBeVisible();
  await button(systems, "Add a system").click();
  const form = dialog(page, "Add a system");
  await input(form, "Name").fill(name);
  await form.getByRole("checkbox", { name: /^Send changed records/ }).check();
  await button(form, "Save system").click();
  await expect(form.getByText("Address is required")).toBeVisible();
  await form.getByRole("checkbox", { name: /^Send changed records/ }).uncheck();
  await select(form, "Type").selectOption(type);
  await button(form, "Save system").click();
  await expectToast(page, "System saved");
  await systems.getByRole("listitem").filter({ hasText: name }).getByRole("button", { name: "Records" }).click();
  await expect(dialog(page, `Sent records: ${name}`).getByText("Nothing here")).toBeVisible();
  await button(dialog(page, `Sent records: ${name}`), "Close").click();
  await button(page, `Remove ${name}`).click();
  await button(dialog(page, `Remove ${name}?`), "Remove system").click();
  await expectToast(page, "Integration removed");
});

test("a patient fills in a form in Spanish and staff read the original words", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const word = randomWord();
  const admin = await apiAs("admin");
  await send(admin, "POST", "catalogs/form-templates", {
    kind: "INTAKE", name: `Before visit ${word}`, isActive: true,
    fields: [{ key: "pain", label: "Do you have pain?", type: "select", required: true, options: ["Yes", "No"] }],
  });
  await page.goto("/lists");
  await select(page, "List").selectOption({ label: "Patient forms" });
  await button(page, `Languages of Before visit ${word}`).click();
  const languages = dialog(page, `Languages: Before visit ${word}`);
  await expect(input(languages, "Send form")).toHaveValue("Enviar formulario");
  await languages.getByRole("checkbox", { name: /^A person who speaks/ }).check();
  await button(languages, "Save translation").click();
  await expect(languages.getByText("Translate this before marking it as reviewed").first()).toBeVisible();
  await input(languages, `Before visit ${word}`).fill(`Antes de la visita ${word}`);
  await input(languages, "Do you have pain?").fill("¿Tiene dolor?");
  await input(languages, "Yes").fill("Sí");
  await input(languages, "No").fill("No");
  await expectNoSidewaysScroll(page);
  await button(languages, "Save translation").click();
  await expectToast(page, "Translation saved");

  const patient = await registerPatient(page);
  await page.goto(`${patient.url}?tab=forms`);
  await button(page, "Send a form").click();
  await select(dialog(page, "Send a form"), "Form").selectOption(`Before visit ${word}`);
  await button(dialog(page, "Send a form"), "Create link").click();
  const link = ((await page.getByTestId("form-link").textContent()) ?? "").trim();
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(link);
  await select(phone, "Language of this form").selectOption("Español");
  await expect(phone.getByRole("heading", { name: `Antes de la visita ${word}` })).toBeVisible();
  await button(phone, "Enviar formulario").click();
  await expect(phone.getByText("Este campo es obligatorio")).toBeVisible();
  await select(phone, "¿Tiene dolor?").selectOption("Sí");
  await expectNoSidewaysScroll(phone);
  await button(phone, "Enviar formulario").click();
  await expect(phone.getByText("Thank you, we have your form")).toBeVisible();
  await phone.context().close();

  await page.reload();
  await button(page, `Open Before visit ${word}`).click();
  const filled = dialog(page, `Before visit ${word}`);
  await expect(filled.getByText("Do you have pain?")).toBeVisible();
  await expect(filled.getByText("Yes", { exact: true })).toBeVisible();
});

test("details of a referral and an insurance card are kept with the patient", async ({ page }) => {
  const admin = await apiAs("admin");
  const [insurer] = await read<{ name: string }[]>(admin, "catalogs/insurers");
  if (!insurer) throw new Error("The demo clinic has no insurer");
  const patient = await registerPatient(page);
  const patientId = patient.url.split("/").pop() ?? "";
  for (const [category, name] of [["INSURANCE_CARD", "card.png"], ["REFERRAL", "letter.png"]] as const) {
    const saved = await admin.post(`patients/${patientId}/documents`, { multipart: { category, file: { name, mimeType: "image/png", buffer: PICTURE } } });
    expect(saved.ok(), await saved.text()).toBe(true);
  }
  await page.goto(`${patient.url}?tab=documents`);
  await button(page, "Details of card.png").click();
  const card = dialog(page, "Insurance card details");
  await expect(card.getByRole("img")).toBeVisible();
  await button(card, "Save checked details").click();
  await expect(card.getByText("Policy number is required")).toBeVisible();
  await input(card, "Insurance company").fill(insurer.name);
  await input(card, "Policy number").fill("PN-77120");
  await expectNoSidewaysScroll(page);
  await button(card, "Save checked details").click();
  await expectToast(page, "Details saved. The policy is on the patient's record.");
  const policies = await read<{ policyNumber: string }[]>(admin, `patients/${patientId}/policies`);
  expect(policies.map((item) => item.policyNumber)).toEqual(["PN-77120"]);

  await button(page, "Details of letter.png").click();
  const referral = dialog(page, "Referral details");
  await input(referral, "Referred by").fill("Dr. Test Sender");
  await input(referral, "Reason").fill("Chest pain on stairs");
  await button(referral, "Save checked details").click();
  await expect(page.getByText(/Referred by: Dr\. Test Sender/)).toBeVisible();
});

test("documents from an old system find their patients and are added once", async ({ page }) => {
  const patient = await registerPatient(page);
  const { patientNumber } = await read<{ patientNumber: string }>(await apiAs("admin"), `patients/${patient.url.split("/").pop() ?? ""}`);
  const fileName = `${randomWord()}.png`;
  // Every test file has its own content, because the same file is added only once.
  const picture = { name: fileName, mimeType: "image/png", buffer: Buffer.concat([PICTURE, Buffer.from(fileName)]) };
  const list = { name: "list.csv", mimeType: "text/csv", buffer: Buffer.from(`patient,fileName,category,date\n${patientNumber},${fileName},Referral,2025-04-03\n${patientNumber},missing.pdf,,\n`) };
  const open = async () => {
    await page.goto("/patients");
    await button(page, "Add from file").click();
    const form = dialog(page, "Add records from a file");
    await select(form, "What is in the file").selectOption("Documents");
    await form.getByLabel("CSV file").setInputFiles(list);
    await form.getByLabel("Documents", { exact: true }).setInputFiles(picture);
    await button(form, "Check file").click();
    await expect(form.getByText(/^Row 3:.*missing\.pdf/)).toBeVisible();
    return form;
  };
  const form = await open();
  await expectNoSidewaysScroll(page);
  await button(form, "Add 1 records").click();
  await expectToast(page, "Records added");
  await expect((await open()).getByRole("button", { name: /^Add \d/ })).toHaveCount(0);
  await page.goto(`${patient.url}?tab=documents`);
  await expect(page.getByText(fileName)).toHaveCount(1);
});

test("a patient confirms from the reminder link or asks for another time", async ({ page, browser }) => {
  test.setTimeout(60_000);
  const word = randomWord();
  const email = `${word.toLowerCase()}@demo.test`;
  const since = Date.now();
  const admin = await apiAs("admin");
  const slug = (await read<{ slug: string }>(admin, "settings")).slug;
  const { doctors } = await read<{ doctors: { id: string; lastName: string; locationIds: string[] }[] }>(admin, `public/clinics/${slug}`);
  const doctor = doctors[0];
  const locationId = doctor?.locationIds[0] ?? "";
  const patientId = await addPatient(admin, locationId, word, { email });
  // Looks for a free time on the following days.
  let startsAt: string | undefined;
  for (let day = 1; day < 40 && !startsAt; day += 1) {
    const date = new Date(Date.now() + day * 86_400_000).toISOString().slice(0, 10);
    const { slots } = await read<{ slots: string[] }>(admin, `public/clinics/${slug}/slots?doctorId=${doctor?.id}&locationId=${locationId}&date=${date}`);
    startsAt = slots[Math.floor(Math.random() * slots.length)];
  }
  const types = await read<{ id: string; name: string }[]>(admin, "visit-types");
  await send(admin, "POST", "appointments", { patientId, doctorId: doctor?.id, locationId, visitTypeId: types.find((item) => item.name === "Consultation")?.id, startsAt, duration: 30, reason: "" });

  const phone = await (await browser.newContext()).newPage();
  await phone.goto(await fromMail(email, /(http\S+\/my-appointment#token=\S+)/, since));
  await button(phone, "I will come").click();
  await expect(phone.getByText("You confirmed this appointment.")).toBeVisible();
  await button(phone, "Ask for another time").click();
  const request = dialog(phone, "Ask for another time");
  await request.getByRole("textbox").fill("Any morning next week");
  await button(request, "Send request").click();
  await expect(phone.getByText(/^You asked for another time/)).toBeVisible();
  await expect(phone.getByText("You confirmed this appointment.")).toHaveCount(0);
  await expectNoSidewaysScroll(phone);
  await phone.context().close();

  await page.goto("/appointments?asked=1");
  await page.locator("main tr").filter({ hasText: word }).getByRole("button").first().click();
  await expect(dialog(page, "Appointment").getByText("Any morning next week")).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("a new clinic uses its own words and keeps details out of messages", async ({ browser }) => {
  test.setTimeout(60_000);
  const word = randomWord();
  const api = await newClinic(word);
  const settings = await read<Record<string, unknown>>(api, "settings");
  expect(settings).toMatchObject({ staffNeedTwoStep: true, privateMessages: true });
  const context = await browser.newContext({ storageState: await api.storageState() });
  const page = await context.newPage();
  await page.goto("/settings");
  await input(page, "Instead of Patient").fill("Client");
  await button(page, "Save settings").click();
  await expect(page.getByText("Fill in both words")).toBeVisible();
  await input(page, "Instead of Patients").fill("Clients");
  await input(page, "Web address name").fill(`clinic-${word.toLowerCase()}`);
  await button(page, "Save settings").click();
  await expectToast(page, "Settings saved");
  await expectNoSidewaysScroll(page);
  await page.goto("/patients");
  await expect(page.getByRole("heading", { level: 1, name: "Clients" })).toBeVisible();
  await expect(button(page, "Register client")).toBeVisible();
  await page.goto(`/c/clinic-${word.toLowerCase()}`);
  await expect(page.getByRole("link", { name: "Client portal" })).toBeVisible();

  // The message names neither the patient nor the form.
  const place = await addLocation(api);
  const email = `${word.toLowerCase()}p@demo.test`;
  const patientId = await addPatient(api, place.id, word, { email });
  const template = await send<{ id: string }>(api, "POST", "catalogs/form-templates", { kind: "INTAKE", name: "Diabetes questions", isActive: true, fields: [{ key: "a", label: "Question", type: "text", required: false, options: [] }] });
  const since = Date.now();
  await send(api, "POST", `patients/${patientId}/forms`, { templateId: template.id, sendMessage: true });
  const mail = await fromMail(email, /([\s\S]+)/, since);
  expect(mail).toContain("There is a form for you to fill in.");
  expect(mail).toMatch(/\/form#token=/);
  expect(mail).not.toContain("Diabetes");
  expect(mail).not.toContain("Hello Test");
  await context.close();
});

test("a patient opens their own files in the portal and nobody else's", async ({ browser }) => {
  const admin = await apiAs("admin");
  const [{ id: locationId } = { id: "" }] = await read<{ id: string }[]>(admin, "locations");
  const { slug } = await read<{ slug: string }>(admin, "settings");
  const phone = `0300${String(Date.now()).slice(-7)}`;
  const [mine, other] = [await addPatient(admin, locationId, randomWord(), { phone }), await addPatient(admin, locationId, randomWord())];
  const upload = async (patientId: string, name: string): Promise<string> => {
    const saved = await admin.post(`patients/${patientId}/documents`, { multipart: { category: "REFERRAL", file: { name, mimeType: "image/png", buffer: PICTURE } } });
    expect(saved.ok(), await saved.text()).toBe(true);
    return ((await saved.json()) as { id: string }).id;
  };
  await upload(mine, "my-letter.png");
  const foreign = await upload(other, "their-letter.png");
  const { code } = await send<{ code: string }>(admin, "POST", `patients/${mine}/portal-code`);

  const phonePage = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await phonePage.goto(`/portal?clinic=${slug}`);
  await input(phonePage, "Email or phone").fill(phone);
  await button(phonePage, "Continue").click();
  await input(phonePage, "6-digit code").fill(code);
  await button(phonePage, "Sign in").click();
  await phonePage.getByRole("tab", { name: "Documents" }).click();
  const [file] = await Promise.all([phonePage.waitForEvent("download"), button(phonePage, "Download my-letter.png").click()]);
  expect(file.suggestedFilename()).toBe("my-letter.png");
  await expect(phonePage.getByText("their-letter.png")).toHaveCount(0);
  await expectNoSidewaysScroll(phonePage);
  const api = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:4100/api/";
  expect((await phonePage.request.get(`${api}portal/documents/${foreign}`)).status()).toBe(404);
  await phonePage.context().close();
});
