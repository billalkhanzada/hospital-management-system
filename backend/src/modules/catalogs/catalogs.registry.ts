import * as Yup from "yup";
import type { PermissionKey } from "../../common/permissions.js";
import { prisma } from "../../database/prisma.js";
import { type CodeKind, FormKind, InteractionSeverity, PlanKind, Specialty } from "../../generated/prisma/enums.js";
import { choice, itemCode, money, optionalLink, optionalNumber, optionalPhone, optionalText, requiredNumber, requiredText } from "../../validators/fields.js";
import { prescriptionSchema } from "../encounters/encounters.schemas.js";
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
const lowerList = (label: string, max: number) =>
  requiredText(label, max).transform((value: string) => value.toLowerCase().split(",").map((part) => part.trim()).filter(Boolean).join(", "));

// Stores each pair in alphabetical order so it is found from either side.
const interactionSchema = Yup.object({
  first: lowerList("First medicine", 80), second: lowerList("Second medicine", 80).notOneOf([Yup.ref("first")], "Choose two different medicines"),
  severity: choice(InteractionSeverity, "Severity").required("Severity is required"), advice: requiredText("Advice", 255),
}).transform((value: { first?: string; second?: string }) => {
  const [first, second] = [value.first ?? "", value.second ?? ""].map((name) => name.trim().toLowerCase()).sort();
  return { ...value, first, second };
});

const carePlanSchema = Yup.object({
  kind: choice(PlanKind, "Type").required("Type is required"), name: requiredText("Name", 120), price: money("Price"),
  sessions: optionalNumber("Sessions", 1, 500).integer().when("kind", { is: "PACKAGE", then: (schema) => schema.required("Enter how many sessions are included") }),
  discountPercent: requiredNumber("Discount", 0, 100).default(0), validDays: requiredNumber("Valid days", 1, 3650).integer(), isActive,
});

const asTable = (table: unknown): Table => table as Table;
const doctors: PermissionKey[] = ["prescriptions.create", "forms.manage"];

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
  medicines: {
    label: "Medicine", table: asTable(prisma.medicine), view: ["prescriptions.view"], manage: doctors,
    schema: Yup.object({ name: requiredText("Name", 150), ingredients: lowerList("Active ingredients", 255), allergyGroup: optionalText("Allergy group", 60), form: optionalText("Form", 40), strength: optionalText("Usual dosage", 80), frequency: optionalText("Usual frequency", 80), isActive }),
  },
  interactions: { label: "Interaction", table: asTable(prisma.drugInteraction), view: ["prescriptions.view"], manage: doctors, removable: true, schema: interactionSchema },
  "prescription-templates": { label: "Template", table: asTable(prisma.prescriptionTemplate), view: ["prescriptions.view"], manage: doctors, removable: true, schema: prescriptionSchema.omit(["overrideReason"]).shape({ name: requiredText("Name", 120) }) },
  "note-templates": {
    label: "Template", table: asTable(prisma.noteTemplate), view: ["encounters.view"], manage: ["encounters.update", "forms.manage"], removable: true,
    schema: Yup.object({ name: requiredText("Name", 120), specialty: Yup.mixed<Specialty>().transform((value: unknown) => value || null).nullable().oneOf([...Object.values(Specialty), null], "Choose a listed specialty"), symptoms: optionalText("Symptoms", 5000), notes: requiredText("Notes", 10_000) }),
  },
  "lab-tests": {
    label: "Lab test", table: asTable(prisma.labTest), view: ["labs.view"], manage: ["labs.manage", "forms.manage"],
    schema: Yup.object({
      code: itemCode, name: requiredText("Name", 150), unit: optionalText("Unit", 30), low: optionalNumber("Lowest normal value", 0, 1_000_000),
      high: optionalNumber("Highest normal value", 0, 1_000_000).test("order", "Must be higher than the lowest normal value", (value, context) => value == null || context.parent.low == null || value > context.parent.low), isActive,
    }),
  },
  exercises: { label: "Exercise", table: asTable(prisma.exercise), view: ["encounters.view"], manage: ["encounters.update", "forms.manage"], schema: Yup.object({ name: requiredText("Name", 120), instructions: requiredText("Instructions", 3000), videoUrl: optionalLink("Video address"), isActive }) },
  "care-plans": { label: "Package", table: asTable(prisma.carePlan), view: ["billing.view"], manage: ["services.manage"], schema: carePlanSchema },
  insurers: { label: "Insurer", table: asTable(prisma.insurer), view: ["billing.view"], manage: ["insurance.manage"], schema: Yup.object({ name: requiredText("Name", 120), phone: optionalPhone, needsAuthorization: Yup.boolean().default(false), isActive }) },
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
  "stock-items": {
    label: "Stock item", table: asTable(prisma.inventoryItem), view: ["inventory.view"], manage: ["inventory.manage"],
    schema: Yup.object({ sku: itemCode, name: requiredText("Name", 150), unit: requiredText("Unit", 30), reorderLevel: requiredNumber("Reorder level", 0, 100_000).integer(), isActive }),
  },
} satisfies Record<string, Catalog>;

export type CatalogKind = keyof typeof CATALOGS;
export const getCatalogDefinition = (kind: CatalogKind): Catalog => CATALOGS[kind];
