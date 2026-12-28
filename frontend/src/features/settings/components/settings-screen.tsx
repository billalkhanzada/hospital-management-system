"use client";
import { useQuery } from "@tanstack/react-query";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, CheckboxGroup, FormActions, SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { CURRENCIES, SLOT_LENGTHS, TIMEZONES } from "@/constants/timezones";
import { useSave } from "@/hooks/use-save";
import { chosen, email, optional, phone, required } from "@/utils/validation";
import { fetchSettings, saveSettings, type Settings } from "../service";

const settingsSchema = Yup.object({
  name: required("Clinic name", 150), phone, email, address: optional("Address", 255), timezone: chosen("Timezone"), currency: chosen("Currency"), brandColor: Yup.string().matches(/^#[0-9a-fA-F]{6}$/, "Use a color such as #12506b").required("Brand color is required"),
  reminderHours: Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter hours").integer("Enter whole hours").min(1, "At least 1 hour").max(168, "At most 168 hours").required("Reminder time is required"),
  taxRate: Yup.string().matches(/^\d{1,2}(\.\d{1,2})?$/, "Enter a rate from 0 to 99.99").required("Tax rate is required"), specialties: Yup.array().min(1, "Choose at least one specialty"),
});

export function SettingsScreen() {
  const query = useQuery({ queryKey: [KEYS.settings], queryFn: fetchSettings, refetchOnWindowFocus: false });
  return <><PageHeader title="Clinic settings" /><QueryView query={query}>{(settings) => <SettingsForm key={JSON.stringify(settings)} settings={settings} />}</QueryView></>;
}

function SettingsForm({ settings }: { settings: Settings }) {
  const save = useSave({ save: saveSettings, refresh: [KEYS.settings, KEYS.me, KEYS.dashboard], success: "Settings saved", showError: false });
  const initialValues = { ...settings, phone: settings.phone ?? "", email: settings.email ?? "", address: settings.address ?? "", slotMinutes: String(settings.slotMinutes), reminderHours: String(settings.reminderHours), taxRate: String(Number(settings.taxRate)) };
  return (
    <AppForm initialValues={initialValues} schema={settingsSchema} onSubmit={(values) => save.mutateAsync(values)} className="space-y-5">
      {(form) => (
        <>
          <Panel title="Clinic and branding">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="name" label="Clinic name" required /><TextField name="brandColor" label="Brand color" required hint="Used for buttons and links" /><TextField name="phone" label="Phone" type="tel" /><TextField name="email" label="Email" type="email" /><TextField name="address" label="Address" className="sm:col-span-2" />
              <SelectField name="timezone" label="Timezone" required options={TIMEZONES} hint="Used for reports across locations" /><SelectField name="currency" label="Currency" required options={CURRENCIES} hint="Changes the label only. Amounts are not converted." />
            </div>
          </Panel>
          <Panel title="Appointments and billing">
            <div className="grid gap-4 sm:grid-cols-3"><SelectField name="slotMinutes" label="Appointment times every" required options={SLOT_LENGTHS} /><TextField name="reminderHours" label="Remind patients (hours before)" inputMode="numeric" required /><TextField name="taxRate" label="Tax rate (%)" inputMode="decimal" required hint="Applies to new invoices" /></div>
            <CheckboxGroup name="specialties" label="Specialties offered" required options={toOptions(SPECIALTY_LABELS)} className="mt-5" />
          </Panel>
          <Panel title="Notifications"><CheckboxField name="appointmentRemindersOn" label="Appointment reminders" hint="Email the patient and notify the doctor" /><CheckboxField name="taskRemindersOn" label="Task and follow-up reminders" hint="Notify the assigned person a day before" /><CheckboxField name="paymentNotificationsOn" label="Payment notifications" hint="Notify people who can see financial reports" /></Panel>
          <FormActions><Button type="submit" disabled={!form.dirty} isLoading={form.isSubmitting}>Save settings</Button></FormActions>
        </>
      )}
    </AppForm>
  );
}
