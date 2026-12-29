import { Logger } from "@nestjs/common";
import * as Yup from "yup";
import { appError, conflict } from "../../common/errors.js";
import { env } from "../../config/env.js";

const logger = new Logger("AI");
export const isAiConnected = Boolean(env.OPENROUTER_API_KEY);

// Free models may keep what they receive, so clinical text needs an explicit decision in production.
export const isClinicalAiOn = isAiConnected && (!env.isProduction || env.AI_ALLOW_REAL_PATIENTS);

type JsonSchema = { type: "object"; properties: Record<string, object>; required: string[]; additionalProperties: false };
type Content = string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } } | { type: "file"; file: { filename: string; file_data: string } })[];
type Question<T> = { system: string; content: Content; schema: Yup.Schema<T>; shape: JsonSchema; timeout?: number };
type Answer = { choices?: { message?: { content?: string | null } }[]; error?: { code?: number } };

const unavailable = (message: string) => appError(503, "AI_UNAVAILABLE", message);

// Builds an answer shape made only of text fields.
export const textShape = (...keys: string[]): JsonSchema => ({ type: "object", properties: Object.fromEntries(keys.map((key) => [key, { type: "string" }])), required: keys, additionalProperties: false });

export const MAX_AI_FILE = 5 * 1024 * 1024;

// Prepares a stored picture or PDF for a question. The file name is left out because it may name the patient.
export const toFilePart = (mimeType: string, content: Buffer): Exclude<Content, string>[number] => {
  const url = `data:${mimeType};base64,${content.toString("base64")}`;
  return mimeType === "application/pdf" ? { type: "file", file: { filename: "document.pdf", file_data: url } } : { type: "image_url", image_url: { url } };
};

// Reads the JSON object from an answer. Small free models sometimes add text around it.
const readJson = (text: string): unknown => {
  const [start, end] = [text.indexOf("{"), text.lastIndexOf("}")];
  if (start < 0 || end <= start) throw new Error("no JSON in the answer");
  return JSON.parse(text.slice(start, end + 1));
};

// Asks a free OpenRouter model and accepts only an answer in the expected shape.
export const askAi = async <T>({ system, content, schema, shape, timeout = 60_000 }: Question<T>): Promise<T> => {
  if (!isAiConnected) throw conflict("AI is not connected. Add OPENROUTER_API_KEY on the server.");
  const response = await fetch(`${env.OPENROUTER_API_URL}/chat/completions`, {
    method: "POST", signal: AbortSignal.timeout(timeout), headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.OPENROUTER_MODEL, max_tokens: 4000, messages: [{ role: "system", content: `${system}\nAnswer only with one JSON object with these text fields: ${shape.required.join(", ")}.` }, { role: "user", content }],
      // The free engine is named here because OpenRouter would otherwise pick a paid one.
      ...(Array.isArray(content) && content.some((part) => part.type === "file") ? { plugins: [{ id: "file-parser", pdf: { engine: "cloudflare-ai" } }] } : {}),
      response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: shape } },
    }),
  }).catch(() => { throw unavailable("The AI service did not answer in time. Please try again."); });
  if (response.status === 429) throw unavailable("The free AI limit is used up for now. Please try again later.");
  if (!response.ok) {
    logger.error(`OpenRouter answered ${response.status}`);
    throw unavailable("The AI service is not available right now. Please try again later.");
  }
  try {
    const answer = (await response.json()) as Answer;
    return await schema.validate(readJson(answer.choices?.[0]?.message?.content ?? ""), { stripUnknown: true });
  } catch (error) {
    logger.error(`Unusable answer: ${error instanceof Yup.ValidationError ? "wrong shape" : "not readable"}`);
    throw unavailable("The AI answer could not be used. Please try again.");
  }
};
