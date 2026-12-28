"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";
import { fetchNotifications, markAllRead, markRead, type Notification } from "../service";

export function NotificationsScreen() {
  const { say } = useText();
  const router = useRouter();
  const { timezone } = useCurrentUser().organization;
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const query = useQuery({ queryKey: [KEYS.notifications, { page, unreadOnly }], queryFn: () => fetchNotifications({ page, unreadOnly }) });
  const read = useSave({ save: markRead, refresh: [KEYS.notifications] });
  const readAll = useSave({ save: () => markAllRead(), refresh: [KEYS.notifications], success: "All notifications marked as read" });
  const open = (item: Notification): void => { if (!item.readAt) read.mutate(item.id); if (item.link) router.push(item.link); };
  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="secondary" isLoading={readAll.isPending} onClick={() => readAll.mutate()}>Mark all as read</Button>} />
      <Select aria-label="Show" value={unreadOnly ? "unread" : ""} onChange={(event) => { setUnreadOnly(event.target.value === "unread"); setPage(1); }} options={[{ value: "unread", label: "Unread only" }]} placeholder="All notifications" className="mb-4 sm:w-52" />
      <Panel flush>
        <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="Nothing new">Reminders, tasks and payments show up here.</EmptyState>}>
          {(data) => (
            <>
              <ul className="divide-y divide-line">
                {data.items.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => open(item)} className="flex w-full items-start gap-3 px-4 py-3.5 text-start hover:bg-canvas focus-visible:-outline-offset-2 sm:px-5">
                      <span className={cn("mt-2 size-2 shrink-0 rounded-full", item.readAt ? "bg-transparent" : "bg-now")}>{!item.readAt && <span className="sr-only">{say("Unread")}</span>}</span>
                      <span className="min-w-0 grow"><span className={cn("block", !item.readAt && "font-semibold")}>{item.title}</span><span className="block text-ink-soft">{item.body}</span><span className="block text-sm text-ink-faint">{formatDateTime(item.createdAt, timezone)}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
              <Pagination data={data} onPage={setPage} />
            </>
          )}
        </QueryView>
      </Panel>
    </>
  );
}
