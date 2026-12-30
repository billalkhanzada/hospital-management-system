"use client";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { fetchMailState, sendTestMail } from "../service";

const STEPS = [
  "Switch on 2-Step Verification in your Google account.", "Create an app password at myaccount.google.com/apppasswords.", "Write both into SMTP_URL and MAIL_FROM in backend/.env, as the example there shows.", "Restart the API and send a test email from this page.",
];

// Shows whether the product can send email, and how to connect Google.
export function EmailScreen() {
  const { say } = useText();
  const { email } = useCurrentUser();
  const query = useQuery({ queryKey: [KEYS.platform, "mail"], queryFn: fetchMailState });
  const test = useSave({ save: sendTestMail, refresh: [], success: "Test email sent. Look in your inbox." });
  return (
    <>
      <PageHeader title="Email" description="New admins receive their sign-in details by email, so this must work before you add a clinic." />
      <QueryView query={query}>
        {({ isOn, from }) => (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Mail server" actions={<Badge tone={isOn ? "good" : "warn"}>{isOn ? "Connected" : "Not connected"}</Badge>}>
              {isOn ? <><p>{say("Emails are sent from")} <strong className="break-words">{from}</strong>.</p><p className="mt-1 mb-4 text-ink-soft">{say("The test goes to")} {email}.</p><Button isLoading={test.isPending} onClick={() => test.mutate()}>Send test email</Button></> : <p className="text-ink-soft">{say("No mail server is set. Emails are only saved in the folder .local/mail on this computer.")}</p>}
            </Panel>
            <Panel title="Connect Google"><ol className="list-decimal space-y-2.5 ps-5">{STEPS.map((step) => <li key={step}>{say(step)}</li>)}</ol></Panel>
          </div>
        )}
      </QueryView>
    </>
  );
}
