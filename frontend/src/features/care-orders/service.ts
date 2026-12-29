import type { Tone } from "@/components/ui/badge";
import { api, getJson, postJson } from "@/lib/api";
import type { Page, PatientRef } from "@/types/api";

export type OrderStatus = "ORDERED" | "SENT" | "RESULT_RECEIVED" | "REVIEWED" | "CANCELLED";
export type CareOrder = { id: string; locationId: string; patientId: string; encounterId: string | null; kind: "LAB" | "IMAGING" | "REFERRAL" | "OTHER"; title: string; sentTo: string | null; note: string | null; status: OrderStatus; dueOn: string | null; resultText: string | null; createdByName: string; createdAt: string; reviewedByName: string | null; patient: PatientRef; document: { id: string; fileName: string } | null };

export const ORDER_KINDS = { LAB: "Lab test", IMAGING: "Imaging", REFERRAL: "Referral", OTHER: "Other" } as const;
export const ORDER_LABELS: Record<OrderStatus, string> = { ORDERED: "Ordered", SENT: "Sent", RESULT_RECEIVED: "Result to review", REVIEWED: "Reviewed", CANCELLED: "Cancelled" };
export const ORDER_TONES: Record<OrderStatus, Tone> = { ORDERED: "neutral", SENT: "brand", RESULT_RECEIVED: "warn", REVIEWED: "good", CANCELLED: "neutral" };

export const fetchOrders = (params: object, signal?: AbortSignal) => getJson<Page<CareOrder>>("/care-orders", params, signal);
export const createOrder = (input: object) => postJson<{ id: string }>("/care-orders", input);
export const setOrderStatus = ({ id, status }: { id: string; status: OrderStatus }) => postJson(`/care-orders/${id}/status`, { status });

export const addResult = async ({ id, resultText, file }: { id: string; resultText: string; file: File | null }): Promise<void> => {
  const body = new FormData();
  if (file) body.append("file", file);
  if (resultText) body.append("resultText", resultText);
  await api.post(`/care-orders/${id}/result`, body, { timeout: 120_000 });
};
