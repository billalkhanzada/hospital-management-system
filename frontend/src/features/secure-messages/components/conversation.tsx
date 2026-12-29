"use client";
import { useQuery } from "@tanstack/react-query";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";
import { required } from "@/utils/validation";
import { fetchConversation, replyToPatient, type SecureMessage } from "../service";

type ThreadProps = { messages: SecureMessage[]; timezone: string; isMine: (message: SecureMessage) => boolean; onSend: (text: string) => Promise<unknown> };

// The same conversation for staff and for patients.
export function MessageThread({ messages, timezone, isMine, onSend }: ThreadProps) {
  const { say } = useText();
  return (
    <>
      {messages.length ? (
        <ol className="space-y-3">
          {messages.map((item) => (
            <li key={item.id} className={cn("max-w-[85%] rounded-panel px-4 py-3", isMine(item) ? "ms-auto bg-brand-tint" : "bg-canvas")}><p className="break-words whitespace-pre-line">{item.text}</p><p className="mt-1 text-[0.8125rem] text-ink-faint">{item.authorName}, {formatDateTime(item.createdAt, timezone)}</p></li>
          ))}
        </ol>
      ) : <p className="text-ink-soft">{say("No messages yet.")}</p>}
      <AppForm className="mt-5 border-t border-line pt-5" initialValues={{ text: "" }} schema={Yup.object({ text: required("Message", 4000) })} onSubmit={async ({ text }, helpers) => { await onSend(text); helpers.resetForm(); }}>
        {(form) => <><TextareaField name="text" label="Message" required /><FormActions><Button type="submit" isLoading={form.isSubmitting}>Send message</Button></FormActions></>}
      </AppForm>
    </>
  );
}

export function PatientMessages({ patientId }: { patientId: string }) {
  const { timezone } = useCurrentUser().organization;
  const query = useQuery({ queryKey: [KEYS.secureMessages, patientId], queryFn: () => fetchConversation(patientId), refetchInterval: 60_000 });
  const send = useSave({ save: replyToPatient, refresh: [KEYS.secureMessages], success: "Message sent", showError: false });
  return <Panel title="Portal messages"><QueryView query={query}>{(messages) => <MessageThread messages={messages} timezone={timezone} isMine={(item) => !item.fromPatient} onSend={(text) => send.mutateAsync({ patientId, text })} />}</QueryView></Panel>;
}
