"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchAiStatus } from "@/features/ai/service";
import { usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDay } from "@/utils/format";
import { optional, required } from "@/utils/validation";
import { fetchAddresses, fetchConnections, removeConnection, saveConnection, testConnection, type ConnectionKind } from "../service";

const SERVICES: Record<ConnectionKind, { name: string; about: string }> = {
  TWILIO: { name: "Twilio", about: "Sends reminders by SMS and WhatsApp" }, STRIPE: { name: "Stripe", about: "Lets patients pay bills online by card" },
};
const KINDS: ConnectionKind[] = ["TWILIO", "STRIPE"];

// Real services that this app talks to. Saved keys are encrypted and never shown again.
export function ConnectionsPanel() {
  const { say } = useText();
  const { can } = usePermissions();
  const [editing, setEditing] = useState<ConnectionKind | null>(null);
  const [removing, setRemoving] = useState<ConnectionKind | null>(null);
  const query = useQuery({ queryKey: [KEYS.connections], queryFn: fetchConnections });
  const { data: addresses } = useQuery({ queryKey: [KEYS.connections, "addresses"], queryFn: fetchAddresses });
  const { data: ai } = useQuery({ queryKey: [KEYS.ai], queryFn: fetchAiStatus, enabled: can("ai.use") });
  const test = useSave({ save: testConnection, refresh: [], success: "The service accepted the details" });
  const remove = useSave({ save: removeConnection, refresh: [KEYS.connections], success: "Connection removed" });
  return (
    <Panel title="Messages, payments and AI" flush className="mb-5">
      <QueryView query={query}>
        {(rows) => (
          <ul className="divide-y divide-line">
            {KINDS.map((kind) => {
              const row = rows.find((item) => item.kind === kind);
              const { name, about } = SERVICES[kind];
              return (
                <li key={kind} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                  <div><p className="flex items-center gap-2 font-semibold">{name} <Badge tone={row ? "good" : "neutral"}>{row ? "Details saved" : "Not connected"}</Badge></p><p className="text-sm text-ink-soft">{say(about)}{row && `. ${row.hint}, ${formatDay(row.updatedAt)}`}</p></div>
                  <div className="flex gap-2">{row && <><Button size="sm" variant="secondary" isLoading={test.isPending && test.variables === kind} aria-label={`Test ${name}`} onClick={() => test.mutate(kind)}>Test</Button><Button size="sm" variant="quiet" aria-label={`Remove ${name}`} onClick={() => setRemoving(kind)}>Remove</Button></>}<Button size="sm" variant="secondary" aria-label={`${row ? "Change" : "Connect"} ${name}`} onClick={() => setEditing(kind)}>{row ? "Change" : "Connect"}</Button></div>
                  {addresses && <AddressList rows={addresses[kind]} name={name} />}
                </li>
              );
            })}
            {ai && <li className="px-4 py-4 sm:px-5"><p className="flex items-center gap-2 font-semibold">OpenRouter <Badge tone={ai.isConnected ? "good" : "neutral"}>{ai.isConnected ? "Key added" : "Not connected"}</Badge></p><p className="text-sm text-ink-soft">{say(ai.isConnected ? (ai.isClinicalOn ? "AI may read patient records." : "AI answers web visitors only. It may not read patient records.") : "The person who runs the server adds this key.")} <span dir="ltr">{ai.model}</span></p></li>}
          </ul>
        )}
      </QueryView>
      {editing === "TWILIO" && <TwilioDialog onClose={() => setEditing(null)} />}
      {editing === "STRIPE" && <StripeDialog onClose={() => setEditing(null)} />}
      {removing && <ConfirmDialog title={`Remove ${SERVICES[removing].name}?`} confirmLabel="Remove connection" isDanger isLoading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing, { onSuccess: () => setRemoving(null) })}>{SERVICES[removing].about} until you connect it again.</ConfirmDialog>}
    </Panel>
  );
}

// The other service calls these addresses, so they are entered there.
function AddressList({ rows, name }: { rows: { label: string; url: string }[]; name: string }) {
  const { say } = useText();
  return (
    <details className="w-full text-sm">
      <summary className="cursor-pointer font-semibold text-brand">{say("Addresses to enter in")} <bdi>{name}</bdi></summary>
      <dl className="mt-2 grid gap-2">
        {rows.map(({ label, url }) => <div key={label}><dt className="text-ink-soft">{say(label)}</dt><dd dir="ltr" className="rounded-control bg-canvas px-3 py-2 break-all select-all">{url}</dd></div>)}
      </dl>
    </details>
  );
}

const number = (label: string) => Yup.string().trim().matches(/^\+[1-9]\d{7,14}$/, { message: `${label} must look like +923001234567`, excludeEmptyString: true });
const twilioSchema = Yup.object({ accountSid: required("Account SID", 40).matches(/^AC[0-9a-f]{32}$/i, "The account SID starts with AC"), authToken: required("Auth token", 100), smsFrom: number("SMS number").when("whatsappFrom", { is: (value?: string) => !value, then: (schema) => schema.required("Add an SMS number or a WhatsApp number") }), whatsappFrom: number("WhatsApp number"), whatsappTemplateSid: optional("WhatsApp template", 60), countryCode: required("Country code", 4).matches(/^\+\d{1,3}$/, "Use a code such as +92") });

const TwilioDialog = ({ onClose }: { onClose: () => void }) => (
  <FormDialog title="Connect Twilio" initialValues={{ accountSid: "", authToken: "", smsFrom: "", whatsappFrom: "", whatsappTemplateSid: "", countryCode: "+92" }} schema={twilioSchema} save={(values) => saveConnection({ kind: "TWILIO", ...values })} refresh={[KEYS.connections]} success="Connection saved" submitLabel="Save connection" onClose={onClose}>
    {() => <div className="grid gap-4 sm:grid-cols-2"><TextField name="accountSid" label="Account SID" required autoComplete="off" /><TextField name="authToken" label="Auth token" type="password" required autoComplete="off" /><TextField name="smsFrom" label="SMS number" type="tel" /><TextField name="whatsappFrom" label="WhatsApp number" type="tel" /><TextField name="whatsappTemplateSid" label="WhatsApp template" hint="Approved by WhatsApp. Needed to write first." /><TextField name="countryCode" label="Country code" required hint="Added to local patient numbers" /></div>}
  </FormDialog>
);

const stripeSchema = Yup.object({ secretKey: required("Secret key", 255).matches(/^(sk|rk)_(test|live)_\w+$/, "The secret key starts with sk_ or rk_"), webhookSecret: required("Signing secret", 255).matches(/^whsec_\S+$/, "The signing secret starts with whsec_") });

const StripeDialog = ({ onClose }: { onClose: () => void }) => (
  <FormDialog title="Connect Stripe" width="sm" initialValues={{ secretKey: "", webhookSecret: "" }} schema={stripeSchema} save={(values) => saveConnection({ kind: "STRIPE", ...values })} refresh={[KEYS.connections]} success="Connection saved" submitLabel="Save connection" onClose={onClose}>
    {() => <><TextField name="secretKey" label="Secret key" type="password" required autoComplete="off" /><TextField name="webhookSecret" label="Signing secret" type="password" required autoComplete="off" hint="From the webhook you add in Stripe with the address on this page" /></>}
  </FormDialog>
);
