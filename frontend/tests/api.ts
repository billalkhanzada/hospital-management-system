import { expect, request, type APIRequestContext } from "@playwright/test";
import { demoPassword, emailFor } from "./helpers";
import { fromMail } from "./mail";
import { totp } from "./totp";

const baseURL = process.env.PLAYWRIGHT_API_URL ?? "http://localhost:4100/api/";
const options = { baseURL, extraHTTPHeaders: { "X-Requested-With": "clinic-web" } };

// Signs in without a browser, for steps that another test already covers on screen.
export const signInApi = async (email: string, password = demoPassword()): Promise<APIRequestContext> => {
  const api = await request.newContext(options);
  const answer = await api.post("auth/login", { data: { email, password } });
  expect(answer.status(), `sign in as ${email}`).toBe(204);
  return api;
};
export const apiAs = (name: string): Promise<APIRequestContext> => signInApi(emailFor(name));

export const read = async <T>(api: APIRequestContext, url: string): Promise<T> => {
  const answer = await api.get(url);
  expect(answer.ok(), `GET ${url}: ${answer.status()}`).toBe(true);
  return (await answer.json()) as T;
};
export const send = async <T = unknown>(api: APIRequestContext, method: "POST" | "PUT", url: string, data?: object): Promise<T> => {
  const answer = await api.fetch(url, { method, data });
  const text = await answer.text();
  expect(answer.ok(), `${method} ${url}: ${answer.status()} ${text.slice(0, 300)}`).toBe(true);
  return (text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text) as T;
};

// Creates a separate clinic group and returns its owner's session.
export const newClinic = async (word: string): Promise<APIRequestContext> => {
  const email = `${word.toLowerCase()}@demo.test`;
  const since = Date.now();
  const visitor = await request.newContext(options);
  const answer = await visitor.post("public/signup", { data: { clinicName: `Clinic ${word}`, firstName: "Test", lastName: "Owner", email, timezone: "Asia/Karachi", currency: "PKR" } });
  expect(answer.ok(), await answer.text()).toBe(true);
  const token = await fromMail(email, /token=([\w-]+)/, since);
  const password = `Test-${word}-2026`;
  expect((await visitor.post("auth/reset-password", { data: { token, password } })).ok()).toBe(true);
  const owner = await signInApi(email, password);
  // New clinics ask every person for a second sign-in step.
  expect((await owner.get("patients")).status()).toBe(403);
  const { secret } = await send<{ secret: string }>(owner, "POST", "auth/two-factor");
  await send(owner, "POST", "auth/two-factor/enable", { code: totp(secret) });
  return owner;
};
