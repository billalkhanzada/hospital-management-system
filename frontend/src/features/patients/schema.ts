import * as Yup from "yup";
import { chosen, email, optional, phone, required } from "@/utils/validation";

export const patientSchema = Yup.object({
  firstName: required("First name", 80), lastName: required("Last name", 80),
  dateOfBirth: Yup.string().required("Date of birth is required").test("past", "Enter a real date in the past", (value) => !value || (value >= "1900-01-01" && value <= new Date().toISOString().slice(0, 10))),
  gender: chosen("Gender"), phone: phone.required("Phone number is required"), email, locationId: chosen("Home location"), address: optional("Address", 255), city: optional("City", 80),
  emergencyName: optional("Name", 120), emergencyPhone: phone, emergencyRelation: optional("Relationship", 60), notes: optional("Notes", 2000),
  guardianName: optional("Name", 120), guardianPhone: phone, guardianRelation: optional("Relationship", 60), externalId: optional("ID", 60),
});
export const historySchema = Yup.object({ type: chosen("Type"), title: required("Title", 150), detail: optional("Detail", 2000) });
