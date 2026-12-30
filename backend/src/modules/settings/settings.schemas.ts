import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { isTimezone } from "../../common/time.js";
import { Specialty } from "../../generated/prisma/enums.js";
import { labelsSchema } from "../../common/labels.js";
import { env } from "../../config/env.js";
import { MODULE_KEYS, type ModuleKey } from "../../common/modules.js";
import { choice, optionalEmail, optionalId, optionalLink, optionalPhone, optionalText, requiredText } from "../../validators/fields.js";

const currencies = Intl.supportedValuesOf("currency");

export const settingsSchema = Yup.object({
  name: requiredText("Clinic name", 150),
  phone: optionalPhone,
  email: optionalEmail,
  address: optionalText("Address", 255),
  city: optionalText("City", 80),
  whatsapp: optionalPhone,
  website: optionalLink("Website"),
  licenseNumber: optionalText("Licence number", 60),
  timezone: Yup.string().required("Timezone is required").test("timezone", "Choose a valid timezone", (value) => isTimezone(value ?? "")),
  currency: Yup.string().uppercase().oneOf(currencies, "Choose a valid currency").required("Currency is required"),
  brandColor: Yup.string().lowercase().matches(/^#[0-9a-f]{6}$/, "Use a color such as #12506b").required("Brand color is required"),
  slotMinutes: Yup.number().integer().oneOf([10, 15, 20, 30, 45, 60], "Choose a listed length").required(),
  reminderHours: Yup.number().typeError("Enter hours").integer().min(1, "At least 1 hour").max(168, "At most 168 hours").required("Reminder time is required"),
  taxRate: Yup.string().matches(/^\d{1,2}(\.\d{1,2})?$/, "Enter a rate from 0 to 99.99").required("Tax rate is required"),
  specialties: Yup.array().of(Yup.string<Specialty>().oneOf(Object.values(Specialty)).required()).min(1, "Choose at least one specialty").required(),
  appointmentRemindersOn: Yup.boolean().required(),
  taskRemindersOn: Yup.boolean().required(),
  paymentNotificationsOn: Yup.boolean().required(),
  onlineBookingOn: Yup.boolean().default(false),
  feedbackOn: Yup.boolean().default(false),
  recallsOn: Yup.boolean().default(true),
  bookingNotice: optionalText("Booking notice", 500),
  about: optionalText("About the clinic", 5000),
  reviewUrl: optionalLink("Review page"),
  phoneCode: Yup.string().trim().matches(/^[1-9]\d{0,2}$/, "Use a code such as 92").required("Country code is required"),
  transferDetails: optionalText("Mobile wallet details", 500),
  taxNumber: optionalText("Tax number", 40),
  salesTaxNumber: optionalText("Sales tax number", 40),
  slug: Yup.string().trim().lowercase().matches(/^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/, "Use 3 to 60 small letters, numbers and hyphens").required("Web address is required"),
  staffNeedTwoStep: Yup.boolean().default(false),
  privateMessages: Yup.boolean().default(false),
  labels: labelsSchema,
  emailSender: optionalText("Sender name", 80),
  replyTo: optionalEmail,
});

// A developer may test against a program on the same computer.
const isAddress = (value: string): boolean => {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, username } = new URL(value);
  return !username && (protocol === "https:" || (!env.isProduction && protocol === "http:" && hostname === "localhost"));
};

export const integrationSchema = Yup.object({
  provider: Yup.string().oneOf(["FHIR_R4", "HL7_V2", "CUSTOM_API"] as const, "Choose a listed type").required("Type is required"),
  displayName: requiredText("Name", 120),
  baseUrl: Yup.string().trim().transform((value: string) => value || null).max(255)
    .test("address", "Use an https:// address", (value) => !value || isAddress(value)).nullable()
    .when("isActive", { is: true, then: (schema) => schema.required("Enter the address of the other system") }),
  notes: optionalText("Notes", 500),
  isActive: Yup.boolean().default(false).test("can-send", "HL7 v2 systems send to us. Only the other two types can receive records", (value, context) => !value || context.parent.provider !== "HL7_V2"),
  // Stays unchanged when it is left empty.
  secret: optionalText("Access key", 300),
  sendExisting: Yup.boolean().default(false),
});

export const AUDIT_GROUPS = ["VIEW", "EDIT", "EXPORT", "SIGN_IN"] as const;
export const auditQuerySchema = Yup.object({ ...pageFields, userId: optionalId("User"), patientId: optionalId("Patient"), entity: optionalText("Record type", 40), action: choice(AUDIT_GROUPS, "Activity") });
export const modulesSchema = Yup.object({ modulesOff: Yup.array().of(Yup.string<ModuleKey>().oneOf(MODULE_KEYS, "Choose a listed part").required()).required() });

export type SettingsInput = Yup.InferType<typeof settingsSchema>;
export type IntegrationInput = Yup.InferType<typeof integrationSchema>;
export type AuditQuery = Yup.InferType<typeof auditQuerySchema>;
