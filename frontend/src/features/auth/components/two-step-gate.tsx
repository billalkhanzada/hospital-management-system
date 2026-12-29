"use client";
import { Button } from "@/components/ui/button";
import { useText } from "@/i18n/use-text";
import { useCurrentUser, useLogout } from "../hooks";
import { TwoFactorPanel } from "./two-factor-panel";

// Shown instead of the app until the person has a second sign-in step.
export function TwoStepGate() {
  const { say } = useText();
  const { organization, firstName } = useCurrentUser();
  const logout = useLogout();
  return (
    <main id="main" className="mx-auto min-h-dvh max-w-xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold">{say("Protect your account first")}</h1>
      <p className="mt-2 mb-6 text-ink-soft">{firstName}, {organization.name} {say("asks everyone to sign in with a second step. It takes about a minute.")}</p>
      <TwoFactorPanel />
      <Button variant="quiet" className="mt-4" isLoading={logout.isPending} onClick={() => logout.mutate()}>Sign out</Button>
    </main>
  );
}
