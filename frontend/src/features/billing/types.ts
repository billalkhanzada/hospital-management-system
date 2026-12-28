import type { Tone } from "@/components/ui/badge";
import type { Named, PatientRef } from "@/types/api";

export type InvoiceStatus = "ISSUED" | "PARTIALLY_PAID" | "PAID" | "VOID";
export type InvoiceRow = { id: string; invoiceNumber: string; status: InvoiceStatus; total: string; paid: string; balance: string; dueOn: string | null; createdAt: string; patient: PatientRef & { phone: string }; location: Named & { address: string | null; phone: string | null } };
export type Payment = { id: string; kind: "PAYMENT" | "REFUND"; method: string; amount: string; reference: string | null; reason: string | null; createdAt: string };
export type Invoice = InvoiceRow & { subtotal: string; discount: string; taxRate: string; tax: string; notes: string | null; voidReason: string | null; items: { id: string; description: string; quantity: number; unitPrice: string; total: string }[]; payments: Payment[] };
export type Service = { id: string; code: string; name: string; price: string; isActive: boolean };
export type InvoiceInput = { patientId: string; locationId: string; appointmentId?: string; consultationDoctorId: string; items: { serviceId: string; quantity: number }[]; discount: string; dueOn: string; notes: string };

export const INVOICE_LABELS: Record<InvoiceStatus, string> = { ISSUED: "Unpaid", PARTIALLY_PAID: "Partly paid", PAID: "Paid", VOID: "Void" };
export const INVOICE_TONES: Record<InvoiceStatus, Tone> = { ISSUED: "warn", PARTIALLY_PAID: "brand", PAID: "good", VOID: "neutral" };
// Methods that staff choose. The system records the other two itself.
export const MANUAL_METHODS = { CASH: "Cash", CARD: "Card", BANK_TRANSFER: "Bank transfer", WALLET: "Mobile wallet", INSURANCE: "Insurance", OTHER: "Other" } as const;
export const METHOD_LABELS = { ...MANUAL_METHODS, ONLINE: "Card online", ADVANCE: "Advance payment" } as const;
