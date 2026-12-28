import { applyDecorators } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import type * as Yup from "yup";

type Description = { type: string; fields?: Record<string, unknown>; innerType?: unknown; oneOf?: unknown[]; optional?: boolean; nullable?: boolean };
type JsonSchema = { type: string; properties?: Record<string, JsonSchema>; required?: string[]; items?: JsonSchema; enum?: unknown[]; nullable?: boolean };

// Converts a Yup description into the JSON schema shown in Swagger.
const toJsonSchema = (input: unknown): JsonSchema => {
  const field = input as Description;
  const nullable = field.nullable || undefined;
  if (field.type === "object") {
    const entries = Object.entries(field.fields ?? {});
    return {
      type: "object",
      nullable,
      properties: Object.fromEntries(entries.map(([key, value]) => [key, toJsonSchema(value)])),
      required: entries.filter(([, value]) => !(value as Description).optional).map(([key]) => key),
    };
  }
  if (field.type === "array") return { type: "array", nullable, items: toJsonSchema(field.innerType ?? { type: "string" }) };
  if (field.type === "mixed") return { type: "object", nullable };
  const type = ["number", "boolean"].includes(field.type) ? field.type : "string";
  return { type, nullable, enum: field.oneOf?.length ? field.oneOf : undefined };
};

// Documents a request body from the same Yup schema that validates it.
export const YupBody = (schema: Yup.Schema) => applyDecorators(ApiBody({ schema: toJsonSchema(schema.describe()) as never }));
