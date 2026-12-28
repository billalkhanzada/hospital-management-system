import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";
import type { TwilioConfig } from "../connections/connections.schemas.js";

// Turns a local number such as 0300 1234567 into +923001234567.
export const toInternational = (phone: string, countryCode: string): string => {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  return `${countryCode}${digits.replace(/^0/, "")}`;
};

type Outgoing = { channel: "SMS" | "WHATSAPP"; to: string; text: string; isReply?: boolean };

// Sends one SMS or WhatsApp message.
export const sendTwilio = async (config: TwilioConfig, { channel, to, text, isReply }: Outgoing): Promise<void> => {
  const isWhatsapp = channel === "WHATSAPP";
  const from = isWhatsapp ? config.whatsappFrom : config.smsFrom;
  if (!from) throw new Error(`No ${isWhatsapp ? "WhatsApp" : "SMS"} number is set`);
  const prefix = isWhatsapp ? "whatsapp:" : "";
  const body = new URLSearchParams({ From: prefix + from, To: prefix + toInternational(to, config.countryCode) });
  // WhatsApp allows free text only as a reply. Other messages need an approved template with one variable.
  if (isWhatsapp && config.whatsappTemplateSid && !isReply) {
    body.set("ContentSid", config.whatsappTemplateSid);
    body.set("ContentVariables", JSON.stringify({ 1: text.replace(/\s+/g, " ") }));
  } else body.set("Body", text);
  const response = await fetch(`${env.TWILIO_API_URL}/2010-04-01/Accounts/${config.accountSid}/Messages.json`, {
    method: "POST", body, signal: AbortSignal.timeout(15_000), headers: { Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}` },
  });
  if (response.ok) return;
  const problem = (await response.json().catch(() => ({}))) as { code?: number };
  throw new Error(`Twilio answered ${response.status}${problem.code ? `, code ${problem.code}` : ""}`);
};

// Proves that a webhook came from Twilio.
export const isFromTwilio = (config: TwilioConfig, url: string, fields: Record<string, string>, signature: string | undefined): boolean => {
  const text = url + Object.keys(fields).sort().map((key) => key + fields[key]).join("");
  const expected = createHmac("sha1", config.authToken).update(text).digest();
  const given = Buffer.from(signature ?? "", "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
};
