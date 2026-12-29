import { getJson, postJson } from "@/lib/api";
import type { PatientRef } from "@/types/api";

export type SecureMessage = { id: string; patientId: string; fromPatient: boolean; authorName: string; text: string; readAt: string | null; createdAt: string };
export type Unread = PatientRef & { _count: { secureMessages: number }; secureMessages: { createdAt: string }[] };

export const fetchUnread = () => getJson<Unread[]>("/secure-messages");
export const fetchConversation = (patientId: string) => getJson<SecureMessage[]>(`/patients/${patientId}/messages`);
export const replyToPatient = ({ patientId, text }: { patientId: string; text: string }) => postJson(`/patients/${patientId}/messages`, { text });
