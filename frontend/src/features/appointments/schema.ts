import * as Yup from "yup";
import { chosen, optional } from "@/utils/validation";

const timing = { doctorId: chosen("Doctor"), locationId: chosen("Location"), date: chosen("Date"), duration: chosen("Length"), startsAt: chosen("Time") };
export const bookingSchema = Yup.object({ patientId: chosen("Patient"), type: chosen("Type"), reason: optional("Reason", 255), ...timing });
export const rescheduleSchema = Yup.object(timing);
export const detailsSchema = Yup.object({ type: chosen("Type"), reason: optional("Reason", 255) });
export const startVisitSchema = Yup.object({ chiefComplaint: Yup.string().trim().max(255, "Use 255 characters or fewer").required("Main complaint is required") });

export const DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120].map((minutes) => ({ value: String(minutes), label: `${minutes} minutes` }));
