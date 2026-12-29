import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { isTimezone } from "../../common/time.js";
import { Specialty } from "../../generated/prisma/enums.js";
import { optionalEmail, optionalId, optionalLink, optionalPhone, optionalText, requiredText } from "../../validators/fields.js";

const currencies = Intl.supportedValuesOf("currency");

export const settingsSchema = Yup.object({
  name: requiredText("Clinic name", 150),
  phone: optionalPhone,
  email: optionalEmail,
  address: optionalText("Address", 255),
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
});

export const integrationSchema = Yup.object({
  provider: Yup.string().oneOf(["FHIR_R4", "HL7_V2", "CUSTOM_API"] as const, "Choose a listed type").required("Type is required"),
  displayName: requiredText("Name", 120),
  baseUrl: Yup.string().trim().transform((value: string) => value || null).max(255).url("Enter a full address starting with https://").matches(/^https:/, { message: "Use an https:// address", excludeEmptyString: true }).nullable(),
  notes: optionalText("Notes", 500),
});

export const auditQuerySchema = Yup.object({ ...pageFields, userId: optionalId("User"), entity: optionalText("Record type", 40) });

export type SettingsInput = Yup.InferType<typeof settingsSchema>;
export type IntegrationInput = Yup.InferType<typeof integrationSchema>;
export type AuditQuery = Yup.InferType<typeof auditQuerySchema>;
