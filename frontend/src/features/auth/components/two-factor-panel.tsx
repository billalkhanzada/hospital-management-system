"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { required } from "@/utils/validation";
import { useCurrentUser } from "../hooks";
import { disableTwoFactor, enableTwoFactor, startTwoFactor } from "../service";

type Setup = { secret: string; image: string };

// Adds a phone code to sign-in, or turns it off after a password check.
export function TwoFactorPanel() {
  const { say } = useText();
  const { isTwoFactorOn, organization } = useCurrentUser();
  const queryClient = useQueryClient();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const start = useSave({ save: startTwoFactor, refresh: [] });
  const enable = useSave({ save: enableTwoFactor, refresh: [], success: "Two-step sign-in is on", showError: false });
  const disable = useSave({ save: disableTwoFactor, refresh: [KEYS.me], success: "Two-step sign-in is off", showError: false });
  // The page changes only after the codes were read, because they are never shown again.
  const finish = (): void => { setCodes(null); void queryClient.invalidateQueries({ queryKey: [KEYS.me] }); };
  return (
    <Panel title="Two-step sign-in" actions={<Badge tone={isTwoFactorOn ? "good" : "neutral"}>{isTwoFactorOn ? "On" : "Off"}</Badge>}>
      <p className="mb-4 text-ink-soft">{say("Sign in with your password and a code from an app such as Google Authenticator.")}</p>
      {isTwoFactorOn ? organization.staffNeedTwoStep ? <p className="text-sm">{say("Your clinic asks everyone to keep this on.")}</p> : <Button variant="secondary" onClick={() => setIsStopping(true)}>Turn off</Button> : <Button isLoading={start.isPending} onClick={() => start.mutate(undefined, { onSuccess: setSetup })}>Set up</Button>}
      {setup && (
        <Modal title="Set up two-step sign-in" onClose={() => setSetup(null)} width="sm">
          <p>{say("Scan this picture with your authenticator app, then enter the 6 numbers it shows.")}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small picture inside the answer */}
          <img src={setup.image} alt={say("Code to scan")} className="mx-auto my-4 size-48" />
          <p className="mb-4 text-sm text-ink-soft">{say("Cannot scan? Type this key:")} <code dir="ltr" data-testid="two-factor-key" className="break-all text-ink select-all">{setup.secret}</code></p>
          <AppForm initialValues={{ code: "" }} schema={Yup.object({ code: required("Code", 10) })} onSubmit={async ({ code }) => { const { recoveryCodes } = await enable.mutateAsync({ code: code.trim() }); setSetup(null); setCodes(recoveryCodes); }}>
            {(form) => <><TextField name="code" label="Code" inputMode="numeric" autoComplete="one-time-code" required /><FormActions><Button variant="secondary" onClick={() => setSetup(null)}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Turn on</Button></FormActions></>}
          </AppForm>
        </Modal>
      )}
      {codes && (
        <Modal title="Save your recovery codes" onClose={finish} width="sm">
          <p>{say("Each code works once if you lose your phone. They are shown only now. Print them or write them down.")}</p>
          <ul dir="ltr" data-testid="recovery-codes" className="my-4 grid grid-cols-2 gap-2 rounded-control bg-canvas p-4 font-semibold select-all">{codes.map((code) => <li key={code}>{code}</li>)}</ul>
          <FormActions><Button onClick={finish}>I saved them</Button></FormActions>
        </Modal>
      )}
      {isStopping && (
        <Modal title="Turn off two-step sign-in" onClose={() => setIsStopping(false)} width="sm">
          <AppForm initialValues={{ password: "" }} schema={Yup.object({ password: Yup.string().required("Password is required") })} onSubmit={async (values) => { await disable.mutateAsync(values); setIsStopping(false); }}>
            {(form) => <><TextField name="password" label="Your password" type="password" autoComplete="current-password" required /><FormActions><Button variant="secondary" onClick={() => setIsStopping(false)}>Go back</Button><Button type="submit" variant="danger" isLoading={form.isSubmitting}>Turn off</Button></FormActions></>}
          </AppForm>
        </Modal>
      )}
    </Panel>
  );
}
