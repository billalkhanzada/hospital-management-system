import { getJson, postJson } from "@/lib/api";
import type { Page } from "@/types/api";

export type Notification = { id: string; type: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };

export const fetchNotifications = (params: object) => getJson<Page<Notification>>("/notifications", params);
export const fetchUnreadCount = () => getJson<{ count: number }>("/notifications/unread-count");
export const markRead = (id: string) => postJson(`/notifications/${id}/read`);
export const markAllRead = () => postJson("/notifications/read-all");
