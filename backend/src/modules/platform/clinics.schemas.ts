import * as Yup from "yup";
import { isTimezone } from "../../common/time.js";
import { OrganizationStatus } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalLink, optionalPhone, optionalText, requiredEmail, requiredPhone, requiredText } from "../../validators/fields.js";

export const currencies = Intl.supportedValuesOf("currency");

// Everything a clinic is known by. Its branches add their own address and opening hours later.
const details = {
  name: requiredText("Clinic name", 150), licenseNumber: optionalText("Licence number", 60), taxNumber: optionalText("NTN", 40),
  phone: requiredPhone, whatsapp: optionalPhone, email: requiredEmail, website: optionalLink("Website"), address: requiredText("Address", 255), city: requiredText("City", 80),
  brandColor: Yup.string().lowercase().matches(/^#[0-9a-f]{6}$/, "Use a color such as #12506b").required("Brand color is required"),
  timezone: Yup.string().required("Timezone is required").test("timezone", "Choose a valid timezone", (value) => isTimezone(value ?? "")),
  currency: Yup.string().uppercase().oneOf(currencies, "Choose a valid currency").required("Currency is required"),
  phoneCode: Yup.string().trim().matches(/^[1-9]\d{0,2}$/, "Use a code such as 92").required("Country code is required"),
};
export const planFields = {
  status: choice(OrganizationStatus, "Status").required("Status is required"), planKey: optionalText("Plan", 40),
  trialEndsOn: optionalDate("Trial end").when("status", { is: "TRIAL", then: (schema) => schema.required("Trial end is required") }),
};

export const clinicDetailsSchema = Yup.object(details);
export const newClinicSchema = Yup.object({
  ...details, ...planFields,
  adminFirstName: requiredText("First name", 80), adminLastName: requiredText("Last name", 80), adminEmail: requiredEmail, adminPhone: optionalPhone,
});
export const emailSchema = Yup.object({ email: requiredEmail });

export type ClinicDetails = Yup.InferType<typeof clinicDetailsSchema>;
export type NewClinic = Yup.InferType<typeof newClinicSchema>;
