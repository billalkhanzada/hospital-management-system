import { postJson } from "@/lib/api";

export type MovementInput = { invoiceId: string; kind: "PAYMENT" | "REFUND"; amount: string; method: string; reference: string; reason: string; requestKey: string };

// Records money in or out. requestKey stops a double click from paying twice.
export const recordMovement = ({ invoiceId, kind, ...input }: MovementInput) => postJson<{ id: string }>(`/invoices/${invoiceId}/${kind === "PAYMENT" ? "payments" : "refunds"}`, input);
