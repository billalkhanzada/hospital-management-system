import { DEFAULT_ROLES, PERMISSIONS } from "../../common/permissions.js";
import { inTransaction } from "../../database/prisma.js";
import type { Specialty } from "../../generated/prisma/enums.js";
import type { FormField, SavesTo } from "../specialty-forms/specialty-forms.schemas.js";

const field = (key: string, label: string, type: FormField["type"], options: string[] = [], required = false, savesTo?: SavesTo): FormField => ({ key, label, type, options, required, savesTo });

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

const SOAP = "Subjective:\n\nObjective:\n\nAssessment:\n\nPlan:\n";
const STARTER_INTAKE = [
  field("mainConcern", "What would you like help with?", "textarea", [], true), field("allergies", "Do you have any allergies?", "textarea", [], false, "allergies"), field("medicines", "Which medicines do you take now?", "textarea", [], false, "medicines"),
  field("conditions", "Do you have any of these?", "multiselect", ["Diabetes", "High blood pressure", "Heart disease", "Asthma", "None"], false, "conditions"), field("pregnant", "Pregnant or breastfeeding", "checkbox"),
  field("phone", "Phone number", "text", [], false, "phone"), field("address", "Address", "text", [], false, "address"), field("emergencyName", "Emergency contact name", "text", [], false, "emergencyName"), field("emergencyPhone", "Emergency contact phone", "text", [], false, "emergencyPhone"),
  field("hasInsurance", "Do you have health insurance?", "select", ["Yes", "No"], true),
  ...[field("insurer", "Insurance company", "text", [], true, "insurer"), field("policyNumber", "Policy or member number", "text", [], true, "policyNumber"), field("insuranceCard", "Picture of your insurance card", "file", [], false, "insuranceCard")].map((item) => ({ ...item, showIf: { key: "hasInsurance", value: "Yes" } })),
  field("identity", "Picture of your ID", "file", [], false, "identity"), field("referral", "Referral letter, if you have one", "file", [], false, "referral"),
];
const CONSENT = "I have been told about the treatment, its benefits, its risks and the other choices. My questions were answered. I agree to the treatment and know that I can change my mind before it starts.";

const STARTER_VISITS = [["Consultation", 30], ["Follow-up", 15], ["Procedure", 60], ["Check-up", 30]] as const;
const STARTER_STEPS = [
  ["Record vitals and history", "Clinical assistant", 15, "MANUAL"], ["See the patient and sign the note", "Provider", 60, "NOTE_SIGNED"],
  ["Complete the billing check", "Billing staff", 1440, "MANUAL"], ["Arrange the follow-up", "Front desk", 1440, "MANUAL"],
] as const;

const starterContent = () => ({
  forms: { create: STARTER_FORMS },
  noteTemplates: { create: { name: "SOAP note", notes: SOAP } },
  formTemplates: { create: [{ kind: "INTAKE" as const, name: "New patient form", fields: STARTER_INTAKE }, { kind: "CONSENT" as const, name: "Treatment consent", body: CONSENT, fields: [] }] },
});

type NewOrganization = { name: string; slug: string; timezone: string; staffNeedTwoStep?: boolean; privateMessages?: boolean };

// Creates a clinic with the built-in roles and starter specialty forms.
export const createOrganization = (input: NewOrganization) =>
  inTransaction(async (tx) => {
    for (const [key, description] of Object.entries(PERMISSIONS)) {
      const data = { module: key.split(".")[0] ?? key, description };
      await tx.permission.upsert({ where: { key }, create: { key, ...data }, update: data });
    }
    const organization = await tx.organization.create({ data: { staffNeedTwoStep: true, privateMessages: true, ...input, specialties: ["GENERAL", "DENTAL", "DERMATOLOGY", "PHYSIOTHERAPY"], ...starterContent() } });
    const roles: Record<string, string> = {};
    for (const role of DEFAULT_ROLES) {
      const created = await tx.role.create({
        data: { organizationId: organization.id, name: role.name, description: role.description, isSystem: true, permissions: { create: role.permissions.map((permissionKey) => ({ permissionKey })) } },
      });
      roles[role.name] = created.id;
    }
    const steps = STARTER_STEPS.map(([title, role, dueMinutes, completesOn], position) => ({ position, title, roleId: roles[role] as string, dueMinutes, completesOn }));
    for (const [name, minutes] of STARTER_VISITS) await tx.visitType.create({ data: { organizationId: organization.id, name, minutes, steps: { create: steps } } });
    return { organization, roles };
  });
