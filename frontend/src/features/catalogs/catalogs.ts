import * as Yup from "yup";
import { SPECIALTY_LABELS, toOptions, type Option } from "@/constants/labels";
import { questionsSchema } from "@/features/specialty-forms/questions";
import type { Permission } from "@/types/api";
import { chosen, link, numberIn, optional, phone, positiveMoney, required } from "@/utils/validation";
import type { CatalogItems, CatalogKind } from "./service";

export type CatalogField = { name: string; label: string; type?: "text" | "long" | "number" | "choice" | "check"; required?: boolean; hint?: string; options?: Option[]; isWide?: boolean };
export type CatalogRow = CatalogItems[CatalogKind];
type Catalog = { label: string; single: string; description: string; view: Permission; manage: Permission[]; fields: CatalogField[]; schema: Yup.ObjectSchema<object>; columns: [label: string, name: string][]; canDelete?: boolean };

const decimal = (label: string) => Yup.string().trim().matches(/^\d{1,8}(\.\d{1,3})?$/, { message: `${label} must be a number`, excludeEmptyString: true });
const codeSchema = Yup.object({ code: Yup.string().trim().matches(/^[A-Za-z0-9][A-Za-z0-9.-]{1,11}$/, { message: "Use letters, numbers, dots or dashes", excludeEmptyString: true }).required("Code is required"), name: required("Name", 255) });
const CODE_LIST = { fields: [{ name: "code", label: "Code", required: true }, { name: "name", label: "Name", required: true }], schema: codeSchema, columns: [["Code", "code"], ["Name", "name"]], view: "coding.view", manage: ["coding.manage", "forms.manage"], canDelete: true } satisfies Partial<Catalog>;
const KINDS = toOptions({ PACKAGE: "Session package", MEMBERSHIP: "Membership" });

// One description per list. The same screen draws all of them.
export const CATALOGS: Record<CatalogKind, Catalog> = {
  medicines: {
    label: "Medicines", single: "medicine", description: "Doctors pick from this list. Ingredients let the system warn about allergies and interactions.", view: "prescriptions.view", manage: ["prescriptions.create", "forms.manage"],
    fields: [{ name: "name", label: "Name", required: true }, { name: "strength", label: "Strength" }, { name: "ingredients", label: "Active ingredients", required: true, hint: "Separate with commas, for example amoxicillin, clavulanic acid", isWide: true }, { name: "allergyGroup", label: "Allergy group", hint: "For example penicillin" }, { name: "form", label: "Form", hint: "Tablet, syrup or cream" }, { name: "frequency", label: "Usual frequency" }],
    schema: Yup.object({ name: required("Name", 150), ingredients: required("Ingredients", 255), allergyGroup: optional("Allergy group", 80), form: optional("Form", 40), strength: optional("Strength", 80), frequency: optional("Frequency", 80) }),
    columns: [["Name", "name"], ["Strength", "strength"], ["Ingredients", "ingredients"], ["Allergy group", "allergyGroup"]],
  },
  interactions: {
    label: "Interactions", single: "interaction", description: "Pairs your doctors decided to watch. This list is never complete, so doctors still check each prescription.", view: "prescriptions.view", manage: ["prescriptions.create", "forms.manage"], canDelete: true,
    fields: [{ name: "first", label: "First ingredient", required: true }, { name: "second", label: "Second ingredient", required: true }, { name: "severity", label: "Severity", type: "choice", required: true, options: toOptions({ MODERATE: "Moderate", SEVERE: "Severe" }) }, { name: "advice", label: "Advice", type: "long", required: true, isWide: true }],
    schema: Yup.object({ first: required("First ingredient", 80), second: required("Second ingredient", 80), severity: chosen("Severity"), advice: required("Advice", 255) }),
    columns: [["First ingredient", "first"], ["Second ingredient", "second"], ["Severity", "severity"], ["Advice", "advice"]],
  },
  "prescription-templates": {
    label: "Prescription templates", single: "prescription template", description: "Ready sets of medicines for common problems. The doctor can change everything before saving.", view: "prescriptions.view", manage: ["prescriptions.create", "forms.manage"], canDelete: true,
    fields: [{ name: "name", label: "Name", required: true, isWide: true }], schema: Yup.object({ name: required("Name", 120), notes: optional("Notes", 2000) }), columns: [["Name", "name"], ["Medicines", "items"]],
  },
  "note-templates": {
    label: "Note templates", single: "note template", description: "Text that fills the consultation notes, such as SOAP headings.", view: "encounters.view", manage: ["encounters.update", "forms.manage"], canDelete: true,
    fields: [{ name: "name", label: "Name", required: true }, { name: "specialty", label: "Specialty", type: "choice", options: [{ value: "", label: "Every specialty" }, ...toOptions(SPECIALTY_LABELS)] }, { name: "symptoms", label: "Symptoms", type: "long", isWide: true }, { name: "notes", label: "Notes", type: "long", required: true, isWide: true }],
    schema: Yup.object({ name: required("Name", 120), specialty: Yup.string(), symptoms: optional("Symptoms", 5000), notes: required("Notes", 10000) }), columns: [["Name", "name"], ["Specialty", "specialty"]],
  },
  "lab-tests": {
    label: "Lab tests", single: "lab test", description: "Ranges on this list apply to new orders. Ask your lab for its own ranges.", view: "labs.view", manage: ["labs.manage", "forms.manage"],
    fields: [{ name: "name", label: "Name", required: true }, { name: "code", label: "Code", required: true, hint: "The code your lab machine sends" }, { name: "unit", label: "Unit" }, { name: "low", label: "Lowest normal value", type: "number" }, { name: "high", label: "Highest normal value", type: "number" }],
    schema: Yup.object({ name: required("Name", 120), code: required("Code", 20), unit: optional("Unit", 20), low: decimal("Lowest value"), high: decimal("Highest value").test("above", "Must be higher than the lowest value", (value, context) => !value || !context.parent.low || Number(value) > Number(context.parent.low)) }),
    columns: [["Name", "name"], ["Code", "code"], ["Unit", "unit"], ["Lowest normal value", "low"], ["Highest normal value", "high"]],
  },
  exercises: {
    label: "Exercises", single: "exercise", description: "Home exercises for patients. A video link opens on its own website.", view: "encounters.view", manage: ["encounters.update", "forms.manage"],
    fields: [{ name: "name", label: "Name", required: true }, { name: "videoUrl", label: "Video link", hint: "Starts with https://" }, { name: "instructions", label: "Instructions", type: "long", required: true, isWide: true }],
    schema: Yup.object({ name: required("Name", 120), instructions: required("Instructions", 2000), videoUrl: link }), columns: [["Name", "name"], ["Instructions", "instructions"], ["Video link", "videoUrl"]],
  },
  "care-plans": {
    label: "Packages and memberships", single: "plan", description: "Sold from a patient's billing tab. Membership discounts apply to new invoices.", view: "billing.view", manage: ["services.manage"],
    fields: [{ name: "kind", label: "Type", type: "choice", required: true, options: KINDS }, { name: "name", label: "Name", required: true }, { name: "price", label: "Price", type: "number", required: true }, { name: "sessions", label: "Sessions", type: "number", hint: "Needed for a session package" }, { name: "discountPercent", label: "Discount percent", type: "number", required: true }, { name: "validDays", label: "Valid for days", type: "number", required: true }],
    schema: Yup.object({ kind: chosen("Type"), name: required("Name", 120), price: positiveMoney("Price"), sessions: numberIn("Sessions", 1, 200).when("kind", { is: "PACKAGE", then: (rule) => rule.required("Sessions are required") }), discountPercent: numberIn("Discount", 0, 100, false).required("Discount is required"), validDays: numberIn("Days", 1, 1825).required("Days are required") }),
    columns: [["Name", "name"], ["Type", "kind"], ["Price", "price"], ["Sessions", "sessions"], ["Discount percent", "discountPercent"], ["Valid for days", "validDays"]],
  },
  insurers: {
    label: "Insurance companies", single: "insurance company", description: "Companies you send claims to.", view: "billing.view", manage: ["insurance.manage"],
    fields: [{ name: "name", label: "Name", required: true }, { name: "phone", label: "Phone" }, { name: "needsAuthorization", label: "Visits need an approval number", type: "check", hint: "The billing check stops visits without one", isWide: true }], schema: Yup.object({ name: required("Name", 120), phone }), columns: [["Name", "name"], ["Phone", "phone"]],
  },
  "form-templates": {
    label: "Patient forms", single: "patient form", description: "Forms patients fill in before a visit, and consent texts they sign.", view: "patients.view", manage: ["forms.manage"],
    fields: [{ name: "kind", label: "Type", type: "choice", required: true, options: toOptions({ INTAKE: "Questions before a visit", CONSENT: "Consent with signature" }) }, { name: "name", label: "Name", required: true }, { name: "body", label: "Text", type: "long", isWide: true, hint: "Needed for a consent form" }],
    schema: Yup.object({ kind: chosen("Type"), name: required("Name", 120), body: Yup.string().trim().max(10000).when("kind", { is: "CONSENT", then: (rule) => rule.required("Text is required") }), fields: questionsSchema.when("kind", { is: "INTAKE", then: (rule) => rule.min(1, "Add at least one question") }) }),
    columns: [["Name", "name"], ["Type", "kind"], ["Version", "version"]],
  },
  "diagnosis-codes": { ...CODE_LIST, label: "Diagnosis codes", single: "diagnosis code", description: "Codes doctors choose for a diagnosis, such as ICD-10. Enter the ones your clinic uses." },
  "procedure-codes": { ...CODE_LIST, label: "Procedure codes", single: "procedure code", description: "Codes for the work done in a visit. Enter the codes your clinic has a license to use." },
  "stock-items": {
    label: "Stock items", single: "stock item", description: "Things the clinic uses. You are told when one falls to its lowest level.", view: "inventory.view", manage: ["inventory.manage"],
    fields: [{ name: "name", label: "Name", required: true }, { name: "sku", label: "Code", required: true }, { name: "unit", label: "Unit", required: true, hint: "Box, vial or piece" }, { name: "reorderLevel", label: "Lowest level", type: "number", required: true }],
    schema: Yup.object({ name: required("Name", 150), sku: required("Code", 40), unit: required("Unit", 20), reorderLevel: numberIn("Lowest level", 0, 100000).required("Lowest level is required") }), columns: [["Name", "name"], ["Code", "sku"], ["Unit", "unit"], ["Lowest level", "reorderLevel"]],
  },
};
