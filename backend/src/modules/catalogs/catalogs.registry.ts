import * as Yup from "yup";
import type { PermissionKey } from "../../common/permissions.js";
import { prisma } from "../../database/prisma.js";
import { type CodeKind, FormKind, Specialty } from "../../generated/prisma/enums.js";
import { choice, optionalPhone, optionalText, requiredText } from "../../validators/fields.js";
import { formFieldSchema, hasValidConditions } from "../specialty-forms/specialty-forms.schemas.js";

export type CatalogRow = { id: string } & Record<string, unknown>;
type Table = {
  findMany: (args: object) => Promise<CatalogRow[]>;
  create: (args: object) => Promise<CatalogRow>;
  updateMany: (args: object) => Promise<{ count: number }>;
  deleteMany: (args: object) => Promise<{ count: number }>;
};
type Catalog = { isVersioned?: boolean; label: string; table: Table; schema: Yup.ObjectSchema<Yup.AnyObject>; view: PermissionKey[]; manage: PermissionKey[]; removable?: boolean };

const isActive = Yup.boolean().default(true);
const asTable = (table: unknown): Table => table as Table;

const codeSchema = Yup.object({ code: Yup.string().trim().uppercase().matches(/^[A-Z0-9][A-Z0-9.-]{1,11}$/, "Use letters, numbers, dots or dashes").required("Code is required"), name: requiredText("Name", 255), isActive });

// Diagnosis and procedure codes share one table.
const codeTable = (kind: CodeKind): Table => {
  const table = asTable(prisma.clinicalCode);
  const only = (args: object): object => ({ ...args, where: { ...(args as { where?: object }).where, kind } });
  return {
    findMany: (args) => table.findMany({ ...only(args), orderBy: { code: "asc" } }), updateMany: (args) => table.updateMany(only(args)), deleteMany: (args) => table.deleteMany(only(args)),
    create: (args) => table.create({ data: { ...(args as { data: object }).data, kind } }),
  };
};

// Every simple list a clinic keeps, with its rules and who may use it.
export const CATALOGS = {
  "note-templates": {
    label: "Template", table: asTable(prisma.noteTemplate), view: ["encounters.view"], manage: ["encounters.update", "forms.manage"], removable: true,
    schema: Yup.object({ name: requiredText("Name", 120), specialty: Yup.mixed<Specialty>().transform((value: unknown) => value || null).nullable().oneOf([...Object.values(Specialty), null], "Choose a listed specialty"), symptoms: optionalText("Symptoms", 5000), notes: requiredText("Notes", 10_000) }),
  },
  insurers: { label: "Insurer", table: asTable(prisma.insurer), view: ["insurance.view"], manage: ["insurance.manage"], schema: Yup.object({ name: requiredText("Name", 120), phone: optionalPhone, needsAuthorization: Yup.boolean().default(false), isActive }) },
  "form-templates": {
    label: "Form", isVersioned: true, table: asTable(prisma.formTemplate), view: ["patients.view"], manage: ["forms.manage"],
    schema: Yup.object({
      kind: choice(FormKind, "Type").required("Type is required"), name: requiredText("Name", 120), body: optionalText("Text", 20_000).when("kind", { is: "CONSENT", then: (schema) => schema.required("Write what the patient agrees to") }),
      fields: Yup.array().of(formFieldSchema).max(60).required().test("intake", "Add at least one question", (fields, context) => context.parent.kind !== "INTAKE" || Boolean(fields?.length))
        .test("unique-keys", "Each question needs its own key", (fields) => new Set(fields?.map((item) => item.key)).size === (fields?.length ?? 0))
        .test("conditions", "A question can only depend on an earlier question", hasValidConditions), isActive,
    }),
  },
  "diagnosis-codes": { label: "Diagnosis code", table: codeTable("DIAGNOSIS"), view: ["encounters.view", "coding.view"], manage: ["coding.manage", "forms.manage"], removable: true, schema: codeSchema },
  "procedure-codes": { label: "Procedure code", table: codeTable("PROCEDURE"), view: ["encounters.view", "coding.view"], manage: ["coding.manage", "forms.manage"], removable: true, schema: codeSchema },
} satisfies Record<string, Catalog>;

export type CatalogKind = keyof typeof CATALOGS;
export const getCatalogDefinition = (kind: CatalogKind): Catalog => CATALOGS[kind];
