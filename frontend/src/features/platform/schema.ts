import * as Yup from "yup";
import { chosen, email, link, optional, phone, required } from "@/utils/validation";

const details = {
  name: required("Clinic name", 150), licenseNumber: optional("Licence number", 60), taxNumber: optional("NTN", 40), phone: phone.required("Phone is required"), whatsapp: phone, email: email.required("Email is required"), website: link,
  address: required("Address", 255), city: required("City", 80), brandColor: Yup.string().matches(/^#[0-9a-fA-F]{6}$/, "Use a color such as #12506b").required("Brand color is required"),
  timezone: chosen("Timezone"), currency: chosen("Currency"), phoneCode: Yup.string().trim().matches(/^[1-9]\d{0,2}$/, "Use a code such as 92").required("Country code is required"),
};
export const planSettings = { status: chosen("Status"), trialEndsOn: Yup.string().when("status", { is: "TRIAL", then: () => chosen("Trial end") }) };
export const detailsSchema = Yup.object(details);
export const newClinicSchema = Yup.object({ ...details, ...planSettings, adminFirstName: required("First name", 80), adminLastName: required("Last name", 80), adminEmail: email.required("Email is required"), adminPhone: phone });
export const planSettingsSchema = Yup.object(planSettings);
export const welcomeSchema = Yup.object({ email: email.required("Email is required") });
