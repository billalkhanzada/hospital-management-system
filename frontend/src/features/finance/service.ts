import { deleteJson, getJson, postJson, putJson, patchJson } from "@/lib/api";
import type { Tone } from "@/components/ui/badge";
import type { InvoiceStatus } from "@/features/billing/types";
import type { Named, Page, PatientRef } from "@/types/api";

export type ClaimStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "PAID" | "REJECTED";
export type Claim = { id: string; invoiceId: string; policyNumber: string; amount: string; status: ClaimStatus; reference: string | null; note: string | null; createdAt: string; insurer: Named; invoice?: { id: string; invoiceNumber: string; patient: PatientRef } };
export type Transfer = { id: string; amount: string; reference: string; status: "PENDING" | "CONFIRMED" | "REJECTED"; createdAt: string; invoice?: { id: string; invoiceNumber: string; patient: PatientRef } };
export type InvoiceExtras = { installments: { id: string; dueOn: string; amount: string }[]; claims: Claim[]; transfers: Transfer[] };
export type Policy = { id: string; insurerId: string; policyNumber: string; coveragePercent: string; expiresOn: string | null; insurer: Named };
export type Credit = { balance: string; entries: { id: string; amount: string; method: string | null; invoiceId: string | null; note: string | null; createdAt: string }[] };
export type Expense = { id: string; category: string; description: string; amount: string; spentOn: string; voidedAt: string | null; location: Named };
export type PayrollLine = { userId: string; name: string; salary: string; commissionPercent: string; commissionBase: string; commission: string; adjustment: string; total: string };
export type PayrollRun = { id: string; month: string; status: "DRAFT" | "PAID"; lines: PayrollLine[]; total: string; paidAt: string | null };
export type PaidPerson = { id: string; firstName: string; lastName: string; staffProfile: { jobTitle: string; monthlySalary: string } | null; doctor: { commissionPercent: string } | null };
export type PatientPlan = { id: string; sessionsTotal: number | null; sessionsUsed: number; expiresOn: string; createdAt: string; plan: { kind: "PACKAGE" | "MEMBERSHIP"; name: string; discountPercent: string }; invoice: { id: string; invoiceNumber: string; status: InvoiceStatus }; uses: { id: string; note: string | null; createdAt: string }[] };
export type EstimateStatus = "DRAFT" | "ACCEPTED" | "DECLINED" | "INVOICED";
export type Estimate = { id: string; estimateNumber: string; title: string; status: EstimateStatus; items: { serviceId: string; description: string; quantity: number; unitPrice: string; total: string; note?: string | null }[]; total: string; validUntil: string | null; invoiceId: string | null; createdAt: string };

export const CLAIM_LABELS: Record<ClaimStatus, string> = { DRAFT: "Not sent", SUBMITTED: "Sent", APPROVED: "Approved", PAID: "Paid", REJECTED: "Rejected" };
export const CLAIM_TONES: Record<ClaimStatus, Tone> = { DRAFT: "warn", SUBMITTED: "brand", APPROVED: "brand", PAID: "good", REJECTED: "bad" };
export const ESTIMATE_LABELS: Record<EstimateStatus, string> = { DRAFT: "Waiting for the patient", ACCEPTED: "Accepted", DECLINED: "Declined", INVOICED: "Invoiced" };
export const ESTIMATE_TONES: Record<EstimateStatus, Tone> = { DRAFT: "warn", ACCEPTED: "brand", DECLINED: "neutral", INVOICED: "good" };
export const EXPENSE_LABELS = { RENT: "Rent", UTILITIES: "Utilities", SUPPLIES: "Supplies", EQUIPMENT: "Equipment", MARKETING: "Marketing", MAINTENANCE: "Maintenance", TAXES: "Taxes", OTHER: "Other" } as const;
export const DEPOSIT_METHODS = { CASH: "Cash", CARD: "Card", BANK_TRANSFER: "Bank transfer", WALLET: "Mobile wallet" } as const;

export const fetchExtras = (id: string) => getJson<InvoiceExtras>(`/invoices/${id}/extras`);
export const saveInstallments = ({ id, parts }: { id: string; parts: { dueOn: string; amount: string }[] }) => putJson(`/invoices/${id}/installments`, { parts });
export const payFromCredit = ({ id, ...input }: { id: string; amount: string; requestKey: string }) => postJson(`/invoices/${id}/use-credit`, input);
export const fetchCredit = (patientId: string) => getJson<Credit>(`/patients/${patientId}/credit`);
export const recordCredit = ({ patientId, ...input }: { patientId: string } & Record<string, unknown>) => postJson(`/patients/${patientId}/credit`, input);
export const fetchTransfers = () => getJson<Transfer[]>("/transfers");
export const answerTransfer = ({ id, answer }: { id: string; answer: "confirm" | "reject" }) => postJson(`/transfers/${id}/${answer}`);

export const fetchPolicies = (patientId: string) => getJson<Policy[]>(`/patients/${patientId}/policies`);
export const savePolicy = ({ patientId, ...input }: { patientId: string } & Record<string, unknown>) => putJson(`/patients/${patientId}/policies`, input);
export const fetchClaims = (params: object) => getJson<Page<Claim>>("/claims", params);
export const createClaim = ({ invoiceId, ...input }: { invoiceId: string; policyId: string; amount: string }) => postJson(`/invoices/${invoiceId}/claims`, input);
export const setClaim = ({ id, ...input }: { id: string; status: string; reference: string; note: string }) => patchJson(`/claims/${id}`, input);

export const fetchExpenses = (params: object) => getJson<Page<Expense> & { sum: string }>("/expenses", params);
export const addExpense = (input: object) => postJson("/expenses", input);
export const voidExpense = (id: string) => postJson(`/expenses/${id}/void`);
export const fetchPayroll = () => getJson<PayrollRun[]>("/payroll");
export const fetchPaidPeople = () => getJson<PaidPerson[]>("/payroll/staff");
export const savePay = ({ id, ...input }: { id: string; monthlySalary: string; commissionPercent: string }) => putJson(`/payroll/staff/${id}`, input);
export const preparePayroll = (month: string) => postJson("/payroll", { month });
export const saveAdjustments = ({ id, lines }: { id: string; lines: { userId: string; adjustment: string }[] }) => putJson(`/payroll/${id}`, { lines });
export const payPayroll = (id: string) => postJson(`/payroll/${id}/pay`);
export const deletePayroll = (id: string) => deleteJson(`/payroll/${id}`);

export const fetchPlansOf = (patientId: string) => getJson<PatientPlan[]>(`/patients/${patientId}/plans`);
export const sellPlan = ({ patientId, ...input }: { patientId: string; planId: string; locationId: string }) => postJson<{ id: string; invoiceId: string }>(`/patients/${patientId}/plans`, input);
export const takePlanSession = (id: string) => postJson<{ sessionsLeft: number }>(`/patient-plans/${id}/use`, { note: "" });
export const fetchEstimates = (patientId: string) => getJson<Estimate[]>(`/patients/${patientId}/estimates`);
export const createEstimate = ({ patientId, ...input }: { patientId: string } & Record<string, unknown>) => postJson(`/patients/${patientId}/estimates`, input);
export const setEstimate = ({ id, status }: { id: string; status: "ACCEPTED" | "DECLINED" }) => patchJson(`/estimates/${id}`, { status });
export const invoiceEstimate = (id: string) => postJson<{ invoiceId: string }>(`/estimates/${id}/invoice`);
