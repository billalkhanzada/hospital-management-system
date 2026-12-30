"use client";
import { AppForm } from "@/components/forms/app-form";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { useCurrentUser, useLogout } from "../hooks";
import { changePasswordSchema } from "../schema";
import { changePassword } from "../service";

// Shown after the first sign-in, until the password from the email is replaced.
export function NewPasswordGate() {
  const { say } = useText();
  const { firstName, organization } = useCurrentUser();
  const logout = useLogout();
  const save = useSave({ save: changePassword, refresh: [KEYS.me], success: "Your password is saved", showError: false });
  return (
    <main id="main" className="mx-auto min-h-dvh max-w-md px-4 py-10 sm:px-6">
      <Logo className="mb-10" />
      <h1 className="text-2xl font-bold tracking-tight">{say("Choose your own password")}</h1>
      <p className="mt-2 mb-6 text-ink-soft">{firstName}, {say("the password from the email was only for the first sign-in to")} {organization.name}.</p>
      <Panel>
        <AppForm initialValues={{ currentPassword: "", newPassword: "", confirm: "" }} schema={changePasswordSchema} onSubmit={({ currentPassword, newPassword }) => save.mutateAsync({ currentPassword, newPassword })}>
          {(form) => (
            <>
              <TextField name="currentPassword" label="Password from the email" type="password" autoComplete="current-password" required />
              <TextField name="newPassword" label="New password" type="password" autoComplete="new-password" required hint="At least 10 characters, with a letter and a number" />
              <TextField name="confirm" label="Repeat new password" type="password" autoComplete="new-password" required />
              <Button type="submit" isLoading={form.isSubmitting} className="w-full">Save and continue</Button>
            </>
          )}
        </AppForm>
      </Panel>
      <Button variant="quiet" className="mt-4" isLoading={logout.isPending} onClick={() => logout.mutate()}>Sign out</Button>
    </main>
  );
}
