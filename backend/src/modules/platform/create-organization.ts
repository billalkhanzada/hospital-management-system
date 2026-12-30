import { DEFAULT_ROLES, PERMISSIONS } from "../../common/permissions.js";
import { inTransaction } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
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

// A short starting list. Each clinic must review and complete it.
const STARTER_MEDICINES = [
  ["Paracetamol", "paracetamol", null, "500 mg", "Three times a day"], ["Ibuprofen", "ibuprofen", "NSAID", "400 mg", "Three times a day"], ["Amoxicillin", "amoxicillin", "Penicillin", "500 mg", "Three times a day"],
  ["Co-amoxiclav", "amoxicillin, clavulanic acid", "Penicillin", "625 mg", "Twice a day"], ["Aspirin", "aspirin", "NSAID", "75 mg", "Once a day"], ["Warfarin", "warfarin", null, "5 mg", "Once a day"], ["Metformin", "metformin", null, "500 mg", "Twice a day"],
  ["Amlodipine", "amlodipine", null, "5 mg", "Once a day"], ["Omeprazole", "omeprazole", null, "20 mg", "Once a day"], ["Clopidogrel", "clopidogrel", null, "75 mg", "Once a day"], ["Cetirizine", "cetirizine", null, "10 mg", "Once a day"],
] as const;
const STARTER_INTERACTIONS = [
  ["ibuprofen", "warfarin", "SEVERE", "Raises the risk of serious bleeding."], ["aspirin", "warfarin", "SEVERE", "Raises the risk of serious bleeding."], ["clopidogrel", "omeprazole", "MODERATE", "Omeprazole can make clopidogrel less effective."],
  ["aspirin", "ibuprofen", "MODERATE", "Ibuprofen can reduce the heart protection of aspirin and raise bleeding risk."],
] as const;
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
  ["Record vitals and history", "Nurse / Clinical Assistant", 15, "MANUAL"], ["See the patient and sign the note", "Doctor", 60, "NOTE_SIGNED"],
  ["Complete the billing check", "Billing Staff", 1440, "MANUAL"], ["Arrange the follow-up", "Receptionist", 1440, "MANUAL"],
] as const;

const starterContent = () => ({
  forms: { create: STARTER_FORMS },
  medicines: { create: STARTER_MEDICINES.map(([name, ingredients, allergyGroup, strength, frequency]) => ({ name, ingredients, allergyGroup, strength, frequency })) },
  drugInteractions: { create: STARTER_INTERACTIONS.map(([first, second, severity, advice]) => ({ first, second, severity, advice })) },
  noteTemplates: { create: { name: "SOAP note", notes: SOAP } },
  formTemplates: { create: [{ kind: "INTAKE" as const, name: "New patient form", fields: STARTER_INTAKE }, { kind: "CONSENT" as const, name: "Treatment consent", body: CONSENT, fields: [] }] },
});

type NewOrganization = Pick<Prisma.OrganizationUncheckedCreateInput, "name" | "slug" | "timezone" | "currency" | "taxRate" | "status" | "planKey" | "trialEndsAt" | "staffNeedTwoStep" | "privateMessages" | "phone" | "whatsapp" | "email" | "address" | "city" | "website" | "licenseNumber" | "taxNumber" | "brandColor" | "phoneCode" | "logoStoredName" | "isPlatform">;
type FirstAdmin = Pick<Prisma.UserUncheckedCreateInput, "email" | "firstName" | "lastName" | "phone" | "passwordHash" | "mustChangePassword" | "firstPasswordUntil">;

// Creates a clinic with the built-in roles, starter lists and, when given, its first admin.
export const createOrganization = (input: NewOrganization, admin?: FirstAdmin) =>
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
    const user = admin ? await tx.user.create({ data: { ...admin, organizationId: organization.id, roles: { create: { roleId: roles["Super Admin"] as string } } } }) : null;
    return { organization, roles, user };
  });
