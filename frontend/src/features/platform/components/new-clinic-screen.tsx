"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextField } from "@/components/forms/fields";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/panel";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { toast } from "@/stores/toast-store";
import { CLINIC_LABELS, createClinic, fetchAllPlans, fetchMailState } from "../service";
import { newClinicSchema } from "../schema";
import { CheckedEmailField } from "./checked-email-field";
import { ClinicFields, EMPTY_DETAILS, FormPart } from "./clinic-fields";

const START = { ...EMPTY_DETAILS, logoPreview: "", adminFirstName: "", adminLastName: "", adminEmail: "", adminPhone: "", status: "ACTIVE", planKey: "", trialEndsOn: "" };

// Opens the account of a clinic that bought the product.
export function NewClinicScreen() {
  const router = useRouter();
  const { say } = useText();
  const { data: mail } = useQuery({ queryKey: [KEYS.platform, "mail"], queryFn: fetchMailState });
  const { data: plans = [] } = useQuery({ queryKey: [KEYS.platform, "plans"], queryFn: fetchAllPlans });
  const create = useSave({ save: ({ logo, logoPreview, ...details }: typeof START) => createClinic(details, logoPreview ? logo : null), refresh: [KEYS.platform], showError: false });
  const submit = async (values: typeof START): Promise<void> => {
    const { id, isEmailSent } = await create.mutateAsync(values);
    if (isEmailSent) toast.success("Clinic created. The sign-in details were sent.");
    else toast.error("Clinic created, but the email could not be sent. Send it again from this page.");
    router.push(`/clinics/${id}`);
  };
  return (
    <>
      <PageHeader title="New clinic" description="The admin receives an email with a random first password. You never see it." />
      {mail && !mail.isOn && <p role="note" className="mb-5 rounded-control bg-warn-tint px-4 py-3 text-sm text-warn">{say("No mail server is set. Emails are only saved in the folder .local/mail on this computer.")} <Link href="/email" className="font-semibold underline">{say("Connect Google")}</Link></p>}
      <Panel>
        <AppForm initialValues={START} schema={newClinicSchema} onSubmit={submit} className="space-y-0">
          {(form) => (
            <>
              <ClinicFields />
              <FormPart title="Admin" about="This person runs the clinic: branches, staff, doctors and settings.">
                <TextField name="adminFirstName" label="First name" required /><TextField name="adminLastName" label="Last name" required />
                <CheckedEmailField name="adminEmail" label="Admin email" hint="The first password goes to this address" /><TextField name="adminPhone" label="Admin phone" type="tel" />
              </FormPart>
              <FormPart title="Plan" about="Decides how many branches and staff accounts are included.">
                <SelectField name="planKey" label="Plan" placeholder="No limit" options={plans.map((plan) => ({ value: plan.key, label: plan.name }))} /><SelectField name="status" label="Status" required options={toOptions(CLINIC_LABELS).filter((option) => option.value !== "SUSPENDED")} />
                {form.values.status === "TRIAL" && <TextField name="trialEndsOn" label="Trial ends" type="date" required />}
              </FormPart>
              <div className="border-t border-line pt-3"><FormActions><ButtonLink href="/clinics" variant="secondary">Go back</ButtonLink><Button type="submit" isLoading={form.isSubmitting}>Create clinic and send email</Button></FormActions></div>
            </>
          )}
        </AppForm>
      </Panel>
    </>
  );
}
