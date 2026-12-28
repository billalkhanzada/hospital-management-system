import * as Yup from "yup";
import { optionalId, requiredDate } from "../../validators/fields.js";

export const REPORT_KINDS = ["appointments", "patients", "visits", "doctors", "staff", "revenue", "payments", "profit", "locations"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

const MAX_DAYS = 366;

export const reportQuerySchema = Yup.object({
  from: requiredDate("From date"),
  to: requiredDate("To date")
    .test("order", "To date must not be before from date", (value, context) => value >= (context.parent.from ?? ""))
    .test("length", "Choose a period of one year or less", (value, context) => (Date.parse(value) - Date.parse(context.parent.from)) / 86_400_000 <= MAX_DAYS),
  locationId: optionalId("Location"),
});

export const reportKindSchema = Yup.string().oneOf(REPORT_KINDS, "This report does not exist").required();
export type ReportQuery = Yup.InferType<typeof reportQuerySchema>;
