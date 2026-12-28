import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { InvoiceStatus, type PaymentMethod } from "../../generated/prisma/enums.js";
import { choice, money, optionalDate, optionalId, optionalText, requiredId, requiredText } from "../../validators/fields.js";

export const invoiceQuerySchema = Yup.object({
  ...pageFields,
  status: choice(InvoiceStatus, "Status"),
  outstanding: Yup.boolean().default(false),
  patientId: optionalId("Patient"),
  locationId: optionalId("Location"),
  search: optionalText("Search", 80),
});

// The browser chooses services and quantities. Prices always come from the database.
export const createInvoiceSchema = Yup.object({
  patientId: requiredId("Patient"),
  locationId: requiredId("Location"),
  appointmentId: optionalId("Appointment"),
  consultationDoctorId: optionalId("Consultation doctor"),
  items: Yup.array().of(Yup.object({
    serviceId: requiredId("Service"),
    quantity: Yup.number().typeError("Enter a quantity").integer().min(1, "At least 1").max(999, "At most 999").required("Quantity is required"),
  })).max(50).required()
    .test("not-empty", "Add a consultation fee or at least one service", (items, context) => Boolean(items?.length || context.parent.consultationDoctorId)),
  discount: money("Discount").default("0"),
  dueOn: optionalDate("Due date"),
  notes: optionalText("Notes", 500),
});

export const positiveMoney = money("Amount").test("positive", "Amount must be more than zero", (value) => Number(value) > 0);

export const paymentSchema = Yup.object({
  amount: positiveMoney,
  // Online and advance payments are recorded only by the system.
  method: choice(["CASH", "CARD", "BANK_TRANSFER", "WALLET", "INSURANCE", "OTHER"] as PaymentMethod[], "Method").required("Method is required"),
  reference: optionalText("Reference", 100),
  requestKey: requiredId("Request key"),
});

export const refundSchema = paymentSchema.shape({ reason: requiredText("Reason", 255) });
export const voidSchema = Yup.object({ reason: requiredText("Reason", 255) });

export const serviceSchema = Yup.object({
  code: Yup.string().trim().uppercase().matches(/^[A-Z0-9-]{2,20}$/, "Use 2 to 20 letters, numbers or dashes").required("Code is required"),
  name: requiredText("Name", 150),
  price: money("Price"),
  isActive: Yup.boolean().default(true),
});

export type InvoiceQuery = Yup.InferType<typeof invoiceQuerySchema>;
export type CreateInvoiceInput = Yup.InferType<typeof createInvoiceSchema>;
export type PaymentInput = Yup.InferType<typeof paymentSchema>;
export type RefundInput = Yup.InferType<typeof refundSchema>;
export type ServiceInput = Yup.InferType<typeof serviceSchema>;
