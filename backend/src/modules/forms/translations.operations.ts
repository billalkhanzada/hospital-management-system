import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { notFound } from "../../common/errors.js";
import { prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { FormField } from "../specialty-forms/specialty-forms.schemas.js";

// Each language maps the original text of the form to its translation.
export type FormTranslation = { language: string; isReviewed: boolean; texts: Record<string, string> };

const texts = Yup.mixed<Record<string, string>>((value): value is Record<string, string> => typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((item) => typeof item === "string"))
  .test("size", "The translation is too long", (value) => JSON.stringify(value ?? {}).length <= 100_000).required("Texts are required");
export const translationsSchema = Yup.object({
  translations: Yup.array().of(Yup.object({ language: Yup.string().matches(/^[a-z]{2}$/, "Choose a listed language").required("Language is required"), isReviewed: Yup.boolean().default(false), texts })).max(12).required()
    .test("once", "Add each language once", (rows) => new Set(rows?.map((row) => row.language)).size === (rows?.length ?? 0)),
});

type Translated = Pick<Prisma.FormTemplateModel, "name" | "body" | "fields" | "translations">;

// Patients see a language only after a person reviewed it, and only while every text of the form is translated.
export const reviewedOnly = ({ name, body, fields, translations }: Translated): FormTranslation[] => {
  const originals = [name, body ?? "", ...(fields as unknown as FormField[]).flatMap((field) => [field.label, ...field.options])].map((text) => text.trim()).filter((text) => /\p{L}/u.test(text));
  return ((translations ?? []) as FormTranslation[]).filter((item) => item.isReviewed && originals.every((text) => item.texts[text]));
};

export const saveTranslations = async (auth: AuthContext, id: string, translations: FormTranslation[]): Promise<void> => {
  const changed = await prisma.formTemplate.updateMany({ where: { id, organizationId: auth.organizationId }, data: { translations } });
  if (!changed.count) throw notFound("Form");
  await writeAudit(prisma, auth, "form.translated", "FormTemplate", id, { languages: translations.map((item) => item.language) });
};
