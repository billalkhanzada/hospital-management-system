"use client";
import { useText } from "@/i18n/use-text";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { AppForm } from "@/components/forms/app-form";
import { TextField } from "@/components/forms/fields";
import { Button, ButtonLink } from "@/components/ui/button";
import { forgotSchema, resetSchema } from "../schema";
import { requestReset, resetPassword } from "../service";

export function ForgotPasswordForm() {
  const { say } = useText();
  const [isSent, setIsSent] = useState(false);
  if (isSent) {
    return (
      <div role="status">
        <h1 className="text-2xl font-bold tracking-tight">{say("Check your email")}</h1>
        <p className="mt-2 mb-6 text-ink-soft">{say("If the address belongs to an active account, a reset link is on its way. It works for one hour.")}</p>
        <ButtonLink href="/login" variant="secondary" className="w-full">Back to sign in</ButtonLink>
      </div>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{say("Reset your password")}</h1>
      <p className="mt-1 mb-6 text-ink-soft">{say("Enter your email and we will send you a link.")}</p>
      <AppForm initialValues={{ email: "" }} schema={forgotSchema} onSubmit={async (values) => { await requestReset(values); setIsSent(true); }}>
        {(form) => (
          <>
            <TextField name="email" label="Email" type="email" autoComplete="username" required />
            <Button type="submit" isLoading={form.isSubmitting} className="w-full">Send reset link</Button>
            <p className="text-center text-sm"><Link href="/login" className="font-semibold text-brand hover:underline">{say("Back to sign in")}</Link></p>
          </>
        )}
      </AppForm>
    </>
  );
}

// The token sits after # in the link, so it never reaches a server log.
const readToken = (): string => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
const subscribe = (notify: () => void) => { window.addEventListener("hashchange", notify); return () => window.removeEventListener("hashchange", notify); };

export function ResetPasswordForm() {
  const { say } = useText();
  const token = useSyncExternalStore(subscribe, readToken, () => null);
  const [isDone, setIsDone] = useState(false);
  if (token === null) return null;
  if (isDone || !token) {
    return (
      <div role="status">
        <h1 className="text-2xl font-bold tracking-tight">{isDone ? "Password saved" : "This link is incomplete"}</h1>
        <p className="mt-2 mb-6 text-ink-soft">{isDone ? "Sign in with your new password." : "Open the full link from your email, or ask for a new one."}</p>
        <ButtonLink href={isDone ? "/login" : "/forgot-password"} className="w-full">{isDone ? "Sign in" : "Get a new link"}</ButtonLink>
      </div>
    );
  }
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">{say("Choose a password")}</h1>
      <AppForm initialValues={{ password: "", confirm: "" }} schema={resetSchema} onSubmit={async ({ password }) => { await resetPassword({ token, password }); setIsDone(true); }}>
        {(form) => (
          <>
            <TextField name="password" label="New password" type="password" autoComplete="new-password" required hint="At least 10 characters, with a letter and a number" />
            <TextField name="confirm" label="Repeat password" type="password" autoComplete="new-password" required />
            <Button type="submit" isLoading={form.isSubmitting} className="w-full">Save password</Button>
          </>
        )}
      </AppForm>
    </>
  );
}
