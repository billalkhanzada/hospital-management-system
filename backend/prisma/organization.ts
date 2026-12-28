import { DEFAULT_ROLES, PERMISSIONS } from "../src/common/permissions.js";
import { inTransaction } from "../src/database/prisma.js";
import type { Specialty } from "../src/generated/prisma/enums.js";
import type { FormField } from "../src/modules/specialty-forms/specialty-forms.schemas.js";

const field = (key: string, label: string, type: FormField["type"], options: string[] = [], required = false): FormField => ({ key, label, type, options, required });

const STARTER_FORMS: { key: string; name: string; specialty: Specialty; fields: FormField[] }[] = [
  {
    key: "dental-examination", name: "Dental examination", specialty: "DENTAL",
    fields: [
      field("affectedTeeth", "Affected teeth", "teeth", [], true), field("gumCondition", "Gum condition", "select", ["Healthy", "Mild gingivitis", "Moderate gingivitis", "Periodontitis"], true),
      field("procedures", "Procedures done", "multiselect", ["Cleaning", "Filling", "Extraction", "Root canal", "Crown", "X-ray"]), field("painLevel", "Pain level", "scale"), field("findings", "Findings", "textarea"),
    ],
  },
  {
    key: "skin-assessment", name: "Skin assessment", specialty: "DERMATOLOGY",
    fields: [
      field("bodyArea", "Body areas", "multiselect", ["Face", "Scalp", "Neck", "Chest", "Back", "Arms", "Hands", "Legs", "Feet"], true), field("lesionType", "Lesion type", "select", ["Macule", "Papule", "Plaque", "Vesicle", "Nodule", "Ulcer", "None"], true),
      field("sizeMm", "Largest size (mm)", "number"), field("firstNoticed", "First noticed", "date"), field("itching", "Itching", "checkbox"), field("skinType", "Fitzpatrick skin type", "select", ["I", "II", "III", "IV", "V", "VI"]), field("findings", "Findings", "textarea"),
    ],
  },
  {
    key: "physio-assessment", name: "Physiotherapy assessment", specialty: "PHYSIOTHERAPY",
    fields: [
      field("affectedArea", "Affected area", "select", ["Neck", "Shoulder", "Elbow", "Wrist", "Upper back", "Lower back", "Hip", "Knee", "Ankle"], true), field("painAtRest", "Pain at rest", "scale", [], true), field("painOnMovement", "Pain on movement", "scale", [], true),
      field("rangeOfMotion", "Range of motion (degrees)", "number"), field("exercises", "Home exercises", "textarea"), field("usesAid", "Uses a walking aid", "checkbox"),
    ],
  },
  {
    key: "general-review", name: "General review", specialty: "GENERAL",
    fields: [
      field("generalAppearance", "General appearance", "select", ["Well", "Mildly unwell", "Unwell"], true), field("smoker", "Smokes", "checkbox"), field("activityLevel", "Activity level", "select", ["Low", "Moderate", "High"]), field("systemsReview", "Review of systems", "textarea"),
    ],
  },
];

type NewOrganization = { name: string; slug: string; timezone: string; currency: string; taxRate?: string };

// Creates a clinic with the built-in roles and starter specialty forms.
export const createOrganization = (input: NewOrganization) =>
  inTransaction(async (tx) => {
    for (const [key, description] of Object.entries(PERMISSIONS)) {
      const data = { module: key.split(".")[0] ?? key, description };
      await tx.permission.upsert({ where: { key }, create: { key, ...data }, update: data });
    }
    const organization = await tx.organization.create({ data: { ...input, specialties: ["GENERAL", "DENTAL", "DERMATOLOGY", "PHYSIOTHERAPY"], forms: { create: STARTER_FORMS } } });
    const roles: Record<string, string> = {};
    for (const role of DEFAULT_ROLES) {
      const created = await tx.role.create({
        data: { organizationId: organization.id, name: role.name, description: role.description, isSystem: true, permissions: { create: role.permissions.map((permissionKey) => ({ permissionKey })) } },
      });
      roles[role.name] = created.id;
    }
    return { organization, roles };
  });
