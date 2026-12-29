"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";
import { fetchUnread } from "../service";

export function SecureMessagesScreen() {
  const { say } = useText();
  const { timezone } = useCurrentUser().organization;
  const query = useQuery({ queryKey: [KEYS.secureMessages, "unread"], queryFn: fetchUnread, refetchInterval: 60_000 });
  return (
    <>
      <PageHeader title="Portal messages" description="Messages from patients that nobody has opened yet." />
      <Panel flush>
        <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="Nothing new">Older conversations stay in each patient record.</EmptyState>}>
          {(rows) => (
            <ul className="divide-y divide-line">
              {rows.map((row) => <li key={row.id}><Link href={`/patients/${row.id}?tab=messages`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-canvas sm:px-5"><span><span className="font-semibold">{fullName(row)}</span><span className="block text-sm text-ink-soft">{row.patientNumber}</span></span><span className="text-end text-sm text-ink-soft"><strong className="text-ink">{row._count.secureMessages}</strong> {say("new")}<span className="block">{row.secureMessages[0] && formatDateTime(row.secureMessages[0].createdAt, timezone)}</span></span></Link></li>)}
            </ul>
          )}
        </QueryView>
      </Panel>
    </>
  );
}
