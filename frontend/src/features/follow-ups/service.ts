import { getJson, patchJson, postJson } from "@/lib/api";
import type { Tone } from "@/components/ui/badge";
import type { Named, Page, PatientRef } from "@/types/api";

type DoctorUser = { id: string; user: { firstName: string; lastName: string } };
type PatientPhone = PatientRef & { phone: string };
export type Waiting = { id: string; fromDate: string; toDate: string; note: string | null; status: "WAITING" | "OFFERED" | "BOOKED" | "CLOSED"; offeredAt: string | null; patient: PatientPhone; location: Named; doctor: DoctorUser | null };
export type Recall = { id: string; reason: string; dueOn: string; status: "PENDING" | "SENT" | "DONE" | "CANCELLED"; sentAt: string | null; patient: PatientPhone; location: Named };
export type Message = { id: string; channel: string; kind: string; recipient: string; subject: string; body: string; status: "TO_SEND" | "QUEUED" | "SENT" | "FAILED" | "SKIPPED"; error: string | null; createdAt: string; patient: PatientRef | null };
export type FeedbackRow = { id: string; rating: number | null; comment: string | null; createdAt: string; appointment: { startsAt: string; location: Named; doctor: DoctorUser } };
export type Risk = { id: string; startsAt: string; patient: PatientPhone; doctor: DoctorUser; location: { name: string; timezone: string }; missed: number; visits: number; risk: number };

export const MESSAGE_LABELS: Record<Message["status"], string> = { TO_SEND: "To send by hand", QUEUED: "Waiting", SENT: "Sent", FAILED: "Failed", SKIPPED: "Not sent" };
export const MESSAGE_TONES: Record<Message["status"], Tone> = { TO_SEND: "warn", QUEUED: "brand", SENT: "good", FAILED: "bad", SKIPPED: "neutral" };

export const fetchWaitlist = (params: object) => getJson<Waiting[]>("/follow-ups/waitlist", params);
export const addToWaitlist = (input: object) => postJson("/follow-ups/waitlist", input);
export const setWaiting = ({ id, status }: { id: string; status: "BOOKED" | "CLOSED" }) => patchJson(`/follow-ups/waitlist/${id}`, { status });
export const fetchRecalls = (params: object) => getJson<Recall[]>("/follow-ups/recalls", params);
export const addRecall = (input: object) => postJson("/follow-ups/recalls", input);
export const setRecall = ({ id, status }: { id: string; status: "DONE" | "CANCELLED" }) => patchJson(`/follow-ups/recalls/${id}`, { status });
export const fetchMessages = (params: object) => getJson<Page<Message>>("/follow-ups/messages", params);
export const fetchFeedbackList = (params: object) => getJson<Page<FeedbackRow> & { average: number | string | null }>("/follow-ups/feedback", params);
export const fetchNoShowRisk = (params: object) => getJson<Risk[]>("/follow-ups/no-show-risk", params);
export const markMessageSent = (id: string) => postJson(`/follow-ups/messages/${id}/sent`);
