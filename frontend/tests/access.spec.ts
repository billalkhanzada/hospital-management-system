import { expect, test, type APIRequestContext } from "@playwright/test";
import { apiAs, newClinic, read, send } from "./api";
import { randomWord } from "./helpers";

type Listed = { items: { id: string; visit?: { id: string } }[] };
const today = new Date().toISOString().slice(0, 10);

// Every module with the roles that may open it. All other roles must be refused.
const MODULES: Record<string, string[]> = {
  "appointments?pageSize=1": ["admin", "manager", "reception", "doctor", "nurse", "billing"],
  "visit-types": ["admin", "manager", "reception", "doctor", "nurse", "billing"],
  "patients?pageSize=1": ["admin", "manager", "reception", "doctor", "nurse", "billing"],
  "patient-forms?pageSize=1": ["admin", "manager", "reception", "doctor", "nurse", "billing"],
  "tasks?pageSize=1": ["admin", "manager", "reception", "doctor", "nurse", "billing"],
  "encounters?pageSize=1": ["doctor", "nurse"],
  "care-orders?pageSize=1": ["doctor", "nurse"],
  "billing-checks?pageSize=1": ["admin", "manager", "billing"], "authorizations?pageSize=1": ["admin", "manager", "reception", "doctor", "billing"], [`reports/operations?from=${today}&to=${today}`]: ["admin", "manager", "billing"], "audit-logs?pageSize=1": ["admin"], "settings": ["admin"], "users?pageSize=1": ["admin", "manager"],
};
const WRITES: [url: string, method: "POST" | "PUT", permission: string][] = [
  ["visit-types", "POST", "schedules.manage"], ["rooms", "POST", "schedules.manage"], ["appointments", "POST", "appointments.create"], ["patients", "POST", "patients.create"], ["encounters", "POST", "encounters.create"], ["care-orders", "POST", "encounters.update"],
  ["authorizations", "POST", "authorizations.manage"], ["billing-checks/export", "POST", "coding.manage"], ["settings", "PUT", "settings.manage"], ["settings/modules", "PUT", "settings.manage"], ["users", "POST", "users.manage"], ["roles", "POST", "roles.manage"], ["catalogs/diagnosis-codes", "POST", "coding.manage|forms.manage"],
];
const READS: Record<string, string> = {
  "appointments?pageSize=1": "appointments.view", "visit-types": "appointments.view", "patients?pageSize=1": "patients.view", "patient-forms?pageSize=1": "patients.view", "tasks?pageSize=1": "tasks.view", "encounters?pageSize=1": "encounters.view", "care-orders?pageSize=1": "encounters.view", "billing-checks?pageSize=1": "coding.view",
  "authorizations?pageSize=1": "authorizations.manage", [`reports/operations?from=${today}&to=${today}`]: "reports.view", "audit-logs?pageSize=1": "audit.view", "settings": "settings.manage", "users?pageSize=1": "users.view", "secure-messages": "followups.manage",
};
// What the product promises about each role, written out so a wrong default is noticed.
const NEVER: Record<string, string[]> = {
  reception: ["encounters.view", "encounters.update", "encounters.sign", "coding.view", "audit.view", "settings.manage", "records.restricted"], admin: ["encounters.view", "encounters.update", "encounters.sign", "patients.documents"], manager: ["encounters.view", "settings.manage", "roles.manage", "locations.all", "audit.view"],
  nurse: ["encounters.sign", "coding.manage", "settings.manage", "users.manage", "records.restricted"],
  billing: ["encounters.update", "encounters.sign", "encounters.create", "settings.manage", "users.manage", "records.restricted"], doctor: ["settings.manage", "users.manage", "audit.view"],
};

test("every role reaches only its own modules", async () => {
  const roles = ["admin", "manager", "reception", "doctor", "nurse", "billing"];
  await Promise.all(roles.map(async (role) => {
    const api = await apiAs(role);
    const { permissions } = await read<{ permissions: string[] }>(api, "auth/me");
    for (const key of NEVER[role] ?? []) expect(permissions, `${role} must not have ${key}`).not.toContain(key);
    for (const [url, permission] of Object.entries(READS)) {
      expect((await api.get(url)).status(), `${role} GET ${url}`).toBe(permissions.includes(permission) ? 200 : 403);
      if (MODULES[url]?.length) expect(permissions.includes(permission), `${role} and ${url}`).toBe(MODULES[url].includes(role));
    }
    for (const [url, method, permission] of WRITES) {
      const status = (await api.fetch(url, { method, data: {} })).status();
      // An empty body reaches validation only when the role is allowed.
      if (permission.split("|").some((key) => permissions.includes(key))) expect([409, 422], `${role} ${method} ${url}`).toContain(status);
      else expect(status, `${role} ${method} ${url}`).toBe(403);
    }
    await api.dispose();
  }));
});

test("a clinic group never sees another group's records", async () => {
  const ours = await apiAs("admin");
  const doctor = await apiAs("doctor");
  const theirs = await newClinic(randomWord());
  const firstId = async (api: APIRequestContext, url: string): Promise<string | undefined> => { const data = await read<Listed | Listed["items"]>(api, url); const row = (Array.isArray(data) ? data : data.items)[0]; return row?.visit?.id ?? row?.id; };
  const patientId = await firstId(ours, "patients?pageSize=1");
  const details = {
    "patients": patientId, "encounters": await firstId(doctor, "encounters?pageSize=1"), "appointments": await firstId(ours, "appointments?pageSize=1"),
    "billing-checks": await firstId(ours, "billing-checks?pageSize=1"), "patient-forms": await firstId(ours, "patient-forms?pageSize=1"), "doctors": await firstId(ours, "doctors?pageSize=1"),
  };
  for (const [name, id] of Object.entries(details)) {
    if (!id) continue;
    expect((await (name === "encounters" || name === "patient-forms" ? doctor : ours).get(`${name}/${id}`)).status(), `own ${name}`).toBe(200);
    expect([403, 404], `foreign ${name}`).toContain((await theirs.get(`${name}/${id}`)).status());
  }
  for (const path of ["documents", "history", "forms", "messages", "duplicates", "export"]) expect([403, 404], path).toContain((await theirs.get(`patients/${patientId}/${path}`)).status());
  expect([403, 404]).toContain((await theirs.post(`patients/${patientId}/emergency-access`, { data: { reason: "Trying from another clinic" } })).status());
  for (const url of ["patients", "appointments", "billing-checks", "authorizations", "patient-forms", "tasks"]) expect((await read<Listed>(theirs, url)).items, url).toEqual([]);
  expect(await read<unknown[]>(theirs, "rooms")).toEqual([]);
  await send(theirs, "PUT", "settings/modules", { modulesOff: ["tasks", "followUps"] });
  expect((await theirs.get("tasks")).status()).toBe(403);
  // The other group keeps its own choice.
  expect((await read<{ modulesOff: string[] }>(ours, "auth/me")).modulesOff).not.toContain("tasks");
});
