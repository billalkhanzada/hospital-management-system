"use client";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import Link from "next/link";
import { KEYS } from "@/constants/query-keys";
import { fetchUnreadCount } from "../service";

export function NotificationBell() {
  const { data } = useQuery({ queryKey: [KEYS.notifications, "count"], queryFn: fetchUnreadCount, refetchInterval: 60_000 });
  const count = data?.count ?? 0;
  return (
    <Link href="/notifications" aria-label={count ? `Notifications, ${count} unread` : "Notifications"} className="relative grid size-10 place-items-center rounded-control hover:bg-canvas">
      <Bell className="size-5" strokeWidth={1.8} aria-hidden />
      {count > 0 && <span aria-hidden className="absolute top-0.5 right-0 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-now px-1 text-[0.6875rem] font-bold text-ink">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
