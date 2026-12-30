"use client";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Facts, PageHeader, Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { IS_OWNER_SITE } from "@/lib/site";
import { useCurrentUser } from "../hooks";
import { changePasswordSchema, profileSchema } from "../schema";
import { changePassword, updateProfile } from "../service";
import { TwoFactorPanel } from "./two-factor-panel";

export function ProfileScreen() {
  const user = useCurrentUser();
  const saveProfile = useSave({ save: updateProfile, refresh: [KEYS.me], success: "Profile saved", showError: false });
  const savePassword = useSave({ save: changePassword, refresh: [], success: "Password changed. Other devices were signed out.", showError: false });
  return (
    <>
      <PageHeader title="My profile" />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Panel title="Details">
          <AppForm initialValues={{ firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? "" }} schema={profileSchema} onSubmit={(values) => saveProfile.mutateAsync(values)}>
            {(form) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2"><TextField name="firstName" label="First name" required /><TextField name="lastName" label="Last name" required /></div>
                <TextField name="phone" label="Phone" type="tel" autoComplete="tel" />
                <FormActions><Button type="submit" isLoading={form.isSubmitting} disabled={!form.dirty}>Save profile</Button></FormActions>
              </>
            )}
          </AppForm>
          <Facts className="mt-5 border-t border-line pt-5" items={[["Email", user.email], ...(IS_OWNER_SITE ? [] : [["Role", user.roles.join(", ")] as [string, string], ["Locations", user.hasAllLocations ? "All locations" : user.locations.map((item) => item.name).join(", ")] as [string, string]])]} />
        </Panel>
        <Panel title="Password">
          <AppForm
            initialValues={{ currentPassword: "", newPassword: "", confirm: "" }} schema={changePasswordSchema}
            onSubmit={async ({ currentPassword, newPassword }, helpers) => { await savePassword.mutateAsync({ currentPassword, newPassword }); helpers.resetForm(); }}
          >
            {(form) => (
              <>
                <TextField name="currentPassword" label="Current password" type="password" autoComplete="current-password" required />
                <TextField name="newPassword" label="New password" type="password" autoComplete="new-password" required hint="At least 10 characters, with a letter and a number" />
                <TextField name="confirm" label="Repeat new password" type="password" autoComplete="new-password" required />
                <FormActions><Button type="submit" isLoading={form.isSubmitting}>Change password</Button></FormActions>
              </>
            )}
          </AppForm>
        </Panel>
        <TwoFactorPanel />
      </div>
    </>
  );
}
