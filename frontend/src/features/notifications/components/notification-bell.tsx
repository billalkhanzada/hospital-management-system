"use client";
import { useQuery } from "@tanstack/react-query";
import * as m from "motion/react-m";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Bell } from "@/components/ui/icons";
import { KEYS } from "@/constants/query-keys";
import { usePreferences } from "@/features/preferences/hooks";
import { announce } from "@/features/preferences/sounds";
import { cn } from "@/utils/cn";
import { fetchUnreadCount } from "../service";

export function NotificationBell({ className }: { className?: string }) {
  const { data } = useQuery({ queryKey: [KEYS.notifications, "count"], queryFn: fetchUnreadCount, refetchInterval: 60_000 });
  const { sound, volume } = usePreferences();
  const count = data?.count ?? 0;
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    const isNew = last.current !== null && data.count > last.current;
    last.current = data.count;
    if (isNew && sound !== "off") announce(sound, volume);
  }, [data, sound, volume]);
  return (
    <Link href="/notifications" aria-label={count ? `Notifications, ${count} unread` : "Notifications"} className={cn("relative grid size-10 place-items-center", className)}>
      {/* A new number gives the bell one short swing. */}
      <m.span key={count} initial={count > 0 ? { rotate: -18 } : false} animate={{ rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 8 }} className="origin-top"><Bell className="size-5.5" aria-hidden /></m.span>
      {count > 0 && <span aria-hidden className="absolute -top-1.5 -end-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-now px-1 text-[0.6875rem] font-bold text-on-now shadow-key">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
