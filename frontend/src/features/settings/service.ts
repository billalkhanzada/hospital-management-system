import { getJson, putJson } from "@/lib/api";
import type { Page, Specialty } from "@/types/api";

export type Settings = {
  name: string; phone: string | null; email: string | null; address: string | null; timezone: string; currency: string; brandColor: string; slotMinutes: number; reminderHours: number; taxRate: string; specialties: Specialty[];
  appointmentRemindersOn: boolean; taskRemindersOn: boolean; paymentNotificationsOn: boolean;
};
export type AuditEntry = { id: string; action: string; entity: string; entityId: string | null; createdAt: string; user: { firstName: string; lastName: string } | null };

export const fetchSettings = () => getJson<Settings>("/settings");
export const saveSettings = (input: object) => putJson("/settings", input);
export const fetchAudit = (params: object) => getJson<Page<AuditEntry>>("/audit-logs", params);
