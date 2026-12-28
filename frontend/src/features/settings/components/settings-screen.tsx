"use client";
import { useQuery } from "@tanstack/react-query";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, CheckboxGroup, FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { CURRENCIES, SLOT_LENGTHS, TIMEZONES } from "@/constants/timezones";
import { useSave } from "@/hooks/use-save";
import { chosen, email, link, optional, phone, required } from "@/utils/validation";
import { LogoPanel } from "./logo-panel";
import { fetchSettings, saveSettings, type Settings } from "../service";

const settingsSchema = Yup.object({
  name: required("Clinic name", 150), phone, email, address: optional("Address", 255), timezone: chosen("Timezone"), currency: chosen("Currency"), brandColor: Yup.string().matches(/^#[0-9a-fA-F]{6}$/, "Use a color such as #12506b").required("Brand color is required"),
  reminderHours: Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter hours").integer("Enter whole hours").min(1, "At least 1 hour").max(168, "At most 168 hours").required("Reminder time is required"),
  taxRate: Yup.string().matches(/^\d{1,2}(\.\d{1,2})?$/, "Enter a rate from 0 to 99.99").required("Tax rate is required"), specialties: Yup.array().min(1, "Choose at least one specialty"),
  bookingNotice: optional("Booking notice", 500), about: optional("About the clinic", 5000), reviewUrl: link, videoBaseUrl: link, transferDetails: optional("Mobile wallet details", 500), taxNumber: optional("NTN", 40), salesTaxNumber: optional("STRN", 40),
});

const OPTIONAL_TEXTS = ["bookingNotice", "about", "reviewUrl", "videoBaseUrl", "transferDetails", "taxNumber", "salesTaxNumber"] as const;

export function SettingsScreen() {
  const query = useQuery({ queryKey: [KEYS.settings], queryFn: fetchSettings, refetchOnWindowFocus: false });
  return <><PageHeader title="Clinic settings" /><QueryView query={query}>{(settings) => <><SettingsForm key={JSON.stringify(settings)} settings={settings} /><LogoPanel /></>}</QueryView></>;
}

function SettingsForm({ settings }: { settings: Settings }) {
  const save = useSave({ save: saveSettings, refresh: [KEYS.settings, KEYS.me, KEYS.dashboard], success: "Settings saved", showError: false });
  const texts = Object.fromEntries(OPTIONAL_TEXTS.map((key) => [key, settings[key] ?? ""])) as Record<(typeof OPTIONAL_TEXTS)[number], string>;
  const initialValues = { ...settings, ...texts, phone: settings.phone ?? "", email: settings.email ?? "", address: settings.address ?? "", slotMinutes: String(settings.slotMinutes), reminderHours: String(settings.reminderHours), taxRate: String(Number(settings.taxRate)) };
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
          <Panel title="Web page and online booking">
            <CheckboxField name="onlineBookingOn" label="Patients can book online" hint="Choose the doctors on their profile pages" /><CheckboxField name="assistantOn" label="AI answers questions on the web page" hint="Needs an OpenRouter key on the server. It never sees patient records." />
            <div className="mt-4 grid gap-4 sm:grid-cols-2"><TextareaField name="about" label="About the clinic" rows={4} /><TextareaField name="bookingNotice" label="Booking notice" rows={4} hint="Shown before a patient books" /><TextField name="videoBaseUrl" label="Video service" type="url" placeholder="https://meet.example.com" hint="A Jitsi address. Leave empty for no video visits." className="sm:col-span-2" /></div>
          </Panel>
          <Panel title="Invoices and payments">
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="taxNumber" label="NTN" hint="Printed on invoices" /><TextField name="salesTaxNumber" label="STRN" hint="Printed on invoices" /><TextareaField name="transferDetails" label="Mobile wallet details" rows={3} hint="JazzCash or Easypaisa name and number that patients see" className="sm:col-span-2" /></div>
          </Panel>
          <Panel title="After the visit">
            <CheckboxField name="recallsOn" label="Remind patients to come back" /><CheckboxField name="feedbackOn" label="Ask for feedback after a visit" /><TextField name="reviewUrl" label="Google review page" type="url" placeholder="https://" hint="Every patient sees this link after giving feedback" className="mt-4" />
          </Panel>
          <Panel title="Notifications"><CheckboxField name="appointmentRemindersOn" label="Appointment reminders" hint="Email the patient and notify the doctor" /><CheckboxField name="taskRemindersOn" label="Task and follow-up reminders" hint="Notify the assigned person a day before" /><CheckboxField name="paymentNotificationsOn" label="Payment notifications" hint="Notify people who can see financial reports" /></Panel>
          <FormActions><Button type="submit" disabled={!form.dirty} isLoading={form.isSubmitting}>Save settings</Button></FormActions>
        </>
      )}
    </AppForm>
  );
}
