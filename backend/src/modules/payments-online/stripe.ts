import { createHmac, timingSafeEqual } from "node:crypto";
import { Decimal } from "../../common/money.js";
import { env } from "../../config/env.js";

const ZERO_DECIMAL = ["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "VND", "VUV", "XAF", "XOF", "XPF"];
const THREE_DECIMAL = ["BHD", "JOD", "KWD", "OMR", "TND"];

// Converts an amount to the smallest unit Stripe expects.
export const toMinorUnits = (amount: Decimal, currency: string): number =>
  amount.times(ZERO_DECIMAL.includes(currency) ? 1 : THREE_DECIMAL.includes(currency) ? 1000 : 100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();

type StripeResult = { id: string; url?: string | null };

// Calls the Stripe API. The key stays on the server.
export const stripeRequest = async (secretKey: string, method: "GET" | "POST", path: string, fields: Record<string, string> = {}, idempotencyKey?: string): Promise<StripeResult> => {
  const response = await fetch(`${env.STRIPE_API_URL}${path}`, {
    method, body: method === "POST" ? new URLSearchParams(fields) : undefined, signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${secretKey}`, ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
  });
  if (!response.ok) throw new Error(`Stripe answered ${response.status}`);
  return (await response.json()) as StripeResult;
};

export type StripeEvent = { id: string; type: string; data: { object: Record<string, unknown> } };
const MAX_AGE_SECONDS = 300;

// Checks the signature and age of a webhook, then reads it.
export const readStripeEvent = (webhookSecret: string, payload: Buffer | undefined, header: string | undefined): StripeEvent | null => {
  if (!payload || !header) return null;
  const parts = header.split(",").map((part) => part.trim().split("=") as [string, string]);
  const time = parts.find(([key]) => key === "t")?.[1] ?? "";
  if (Math.abs(Date.now() / 1000 - Number(time)) > MAX_AGE_SECONDS || !time) return null;
  const expected = createHmac("sha256", webhookSecret).update(`${time}.`).update(payload).digest();
  const isValid = parts.filter(([key]) => key === "v1").some(([, value]) => {
    const given = Buffer.from(value ?? "", "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  return isValid ? (JSON.parse(payload.toString("utf8")) as StripeEvent) : null;
};
