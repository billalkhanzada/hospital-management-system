import * as Yup from "yup";
import { chosen, email, optional, phone, required } from "@/utils/validation";

export const visitSchema = Yup.object({ visitTypeId: Yup.string(), locationId: chosen("Location"), doctorId: chosen("Doctor"), date: chosen("Date"), startsAt: chosen("Time"), reason: optional("Reason", 255) });
export const visitorSchema = visitSchema.shape({
  firstName: required("First name", 80), lastName: required("Last name", 80), gender: chosen("Gender"), phone: phone.required("Phone number is required"), email: email.required("Email is required for the confirmation"),
  dateOfBirth: Yup.string().required("Date of birth is required").test("past", "Enter a real date in the past", (value) => !value || (value >= "1900-01-01" && value <= new Date().toISOString().slice(0, 10))),
});
