import * as Yup from "yup";
import { chosen, email, optional, phone, required } from "@/utils/validation";

export const visitSchema = Yup.object({ locationId: chosen("Location"), doctorId: chosen("Doctor"), date: chosen("Date"), startsAt: chosen("Time"), mode: chosen("Visit type"), reason: optional("Reason", 255) });
export const visitorSchema = visitSchema.shape({
  firstName: required("First name", 80), lastName: required("Last name", 80), gender: chosen("Gender"), phone: phone.required("Phone number is required"), email: email.required("Email is required for the confirmation"),
  dateOfBirth: Yup.string().required("Date of birth is required").test("past", "Enter a real date in the past", (value) => !value || (value >= "1900-01-01" && value <= new Date().toISOString().slice(0, 10))),
});
export const feedbackSchema = Yup.object({ rating: Yup.string().required("Choose a rating"), comment: optional("Comment", 1000) });
export const signupSchema = Yup.object({ clinicName: required("Clinic name", 120), firstName: required("First name", 80), lastName: required("Last name", 80), email: email.required("Email is required"), timezone: chosen("Timezone"), currency: chosen("Currency") });
