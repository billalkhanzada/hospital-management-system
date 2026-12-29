import * as Yup from "yup";
import { SPECIALTY_LABELS, toOptions, type Option } from "@/constants/labels";
import { questionsSchema } from "@/features/specialty-forms/questions";
import type { Permission } from "@/types/api";
import { chosen, optional, phone, required } from "@/utils/validation";
import type { CatalogItems, CatalogKind } from "./service";

export type CatalogField = { name: string; label: string; type?: "text" | "long" | "number" | "choice" | "check"; required?: boolean; hint?: string; options?: Option[]; isWide?: boolean };
export type CatalogRow = CatalogItems[CatalogKind];
type Catalog = { label: string; single: string; description: string; view: Permission; manage: Permission[]; fields: CatalogField[]; schema: Yup.ObjectSchema<object>; columns: [label: string, name: string][]; canDelete?: boolean };

const codeSchema = Yup.object({ code: Yup.string().trim().matches(/^[A-Za-z0-9][A-Za-z0-9.-]{1,11}$/, { message: "Use letters, numbers, dots or dashes", excludeEmptyString: true }).required("Code is required"), name: required("Name", 255) });
const CODE_LIST = { fields: [{ name: "code", label: "Code", required: true }, { name: "name", label: "Name", required: true }], schema: codeSchema, columns: [["Code", "code"], ["Name", "name"]], view: "coding.view", manage: ["coding.manage", "forms.manage"], canDelete: true } satisfies Partial<Catalog>;

// One description per list. The same screen draws all of them.
export const CATALOGS: Record<CatalogKind, Catalog> = {
  "note-templates": {
    label: "Note templates", single: "note template", description: "Text that fills the consultation notes, such as SOAP headings.", view: "encounters.view", manage: ["encounters.update", "forms.manage"], canDelete: true,
    fields: [{ name: "name", label: "Name", required: true }, { name: "specialty", label: "Specialty", type: "choice", options: [{ value: "", label: "Every specialty" }, ...toOptions(SPECIALTY_LABELS)] }, { name: "symptoms", label: "Symptoms", type: "long", isWide: true }, { name: "notes", label: "Notes", type: "long", required: true, isWide: true }],
    schema: Yup.object({ name: required("Name", 120), specialty: Yup.string(), symptoms: optional("Symptoms", 5000), notes: required("Notes", 10000) }), columns: [["Name", "name"], ["Specialty", "specialty"]],
  },
  insurers: {
    label: "Insurance companies", single: "insurance company", description: "Insurance companies your patients have. The billing check uses this list.", view: "insurance.view", manage: ["insurance.manage"],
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
};
