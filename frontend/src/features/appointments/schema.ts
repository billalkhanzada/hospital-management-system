import * as Yup from "yup";
import { chosen, optional } from "@/utils/validation";

const timing = { doctorId: chosen("Doctor"), locationId: chosen("Location"), date: chosen("Date"), duration: chosen("Length"), startsAt: chosen("Time") };
export const bookingSchema = Yup.object({ patientId: chosen("Patient"), visitTypeId: chosen("Visit type"), reason: optional("Reason", 255), ...timing });
export const rescheduleSchema = Yup.object(timing);
export const detailsSchema = Yup.object({ visitTypeId: chosen("Visit type"), reason: optional("Reason", 255) });
export const startVisitSchema = Yup.object({ chiefComplaint: Yup.string().trim().max(255, "Use 255 characters or fewer").required("Main complaint is required") });

const LENGTHS = [10, 15, 20, 30, 45, 60, 90, 120];
// Common lengths plus the one the visit type uses.
export const toDurations = (current: string) => [...new Set([...LENGTHS, Number(current) || 30])].sort((a, b) => a - b).map((minutes) => ({ value: String(minutes), label: `${minutes} minutes` }));
export const REPEAT_OPTIONS = [{ value: "", label: "Does not repeat" }, { value: "1", label: "Every week" }, { value: "2", label: "Every 2 weeks" }, { value: "4", label: "Every 4 weeks" }];
