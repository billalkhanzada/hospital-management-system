"use client";
import { useQuery } from "@tanstack/react-query";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { MessageThread } from "@/features/secure-messages/components/conversation";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { fetchPortalMessages, writeToClinic } from "../service";
import type { PortalHome } from "../types";

export function PortalMessages({ home, patientId }: { home: PortalHome; patientId: string }) {
  const { say } = useText();
  const query = useQuery({ queryKey: [KEYS.portal, "messages"], queryFn: fetchPortalMessages, refetchInterval: 60_000 });
  const send = useSave({ save: writeToClinic, refresh: [KEYS.portal], success: "Message sent", showError: false });
  return (
    <Panel title="Messages">
      <p className="mb-4 text-ink-soft">{say("Do not use this for emergencies. Call the clinic or an ambulance.")} {home.clinic.phone && <span dir="ltr">{home.clinic.phone}</span>}</p>
      <QueryView query={query}>{(messages) => <MessageThread key={patientId} messages={messages.filter((item) => item.patientId === patientId)} timezone={Intl.DateTimeFormat().resolvedOptions().timeZone} isMine={(item) => item.fromPatient} onSend={(text) => send.mutateAsync({ patientId, text })} />}</QueryView>
    </Panel>
  );
}
