"use client";
import { useQuery } from "@tanstack/react-query";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { ColorField } from "@/components/forms/color-field";
import { CheckboxField, CheckboxGroup, FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { CURRENCIES, SLOT_LENGTHS, TIMEZONES } from "@/constants/timezones";
import { useSave } from "@/hooks/use-save";
import { LABEL_KEYS, LABEL_WORDS, type LabelKey } from "@/i18n/labels";
import { useText } from "@/i18n/use-text";
import { chosen, email, link, optional, phone, required } from "@/utils/validation";
import { LogoPanel } from "./logo-panel";
import { fetchSettings, saveSettings, type Settings } from "../service";

// Both forms of a word are needed, or neither.
const ownWord = (other: string) => Yup.string().trim().max(30, "Use 30 characters or fewer").when(other, { is: (value: string | undefined) => Boolean(value?.trim()), then: (word) => word.required("Fill in both words") });

const settingsSchema = Yup.object({
  name: required("Clinic name", 150), phone, email, address: optional("Address", 255), city: optional("City", 80), whatsapp: phone, website: link, licenseNumber: optional("Licence number", 60), timezone: chosen("Timezone"), currency: chosen("Currency"), brandColor: Yup.string().matches(/^#[0-9a-fA-F]{6}$/, "Use a color such as #12506b").required("Brand color is required"),
  reminderHours: Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter hours").integer("Enter whole hours").min(1, "At least 1 hour").max(168, "At most 168 hours").required("Reminder time is required"),
  taxRate: Yup.string().matches(/^\d{1,2}(\.\d{1,2})?$/, "Enter a rate from 0 to 99.99").required("Tax rate is required"), specialties: Yup.array().min(1, "Choose at least one specialty"),
  bookingNotice: optional("Booking notice", 500), about: optional("About the clinic", 5000), reviewUrl: link, phoneCode: Yup.string().trim().matches(/^[1-9]\d{0,2}$/, "Use a code such as 92").required("Country code is required"), transferDetails: optional("Mobile wallet details", 500), taxNumber: optional("NTN", 40), salesTaxNumber: optional("STRN", 40), emailSender: optional("Sender name", 80), replyTo: email,
  slug: Yup.string().trim().matches(/^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/, "Use 3 to 60 small letters, numbers and hyphens").required("Web address is required"),
  labels: Yup.object(Object.fromEntries(LABEL_KEYS.map((key) => [key, Yup.object().shape({ one: ownWord("many"), many: ownWord("one") }, [["one", "many"]])]))),
});

const OPTIONAL_TEXTS = ["city", "whatsapp", "website", "licenseNumber", "bookingNotice", "about", "reviewUrl", "transferDetails", "taxNumber", "salesTaxNumber", "emailSender", "replyTo"] as const;

export function SettingsScreen() {
  const query = useQuery({ queryKey: [KEYS.settings], queryFn: fetchSettings, refetchOnWindowFocus: false });
  return <><PageHeader title="Clinic settings" /><QueryView query={query}>{(settings) => <><SettingsForm key={JSON.stringify(settings)} settings={settings} /><LogoPanel /></>}</QueryView></>;
}

function SettingsForm({ settings }: { settings: Settings }) {
  const { say } = useText();
  const save = useSave({ save: saveSettings, refresh: [KEYS.settings, KEYS.me, KEYS.dashboard], success: "Settings saved", showError: false });
  const texts = Object.fromEntries(OPTIONAL_TEXTS.map((key) => [key, settings[key] ?? ""])) as Record<(typeof OPTIONAL_TEXTS)[number], string>;
  const initialValues = { ...settings, ...texts, phone: settings.phone ?? "", email: settings.email ?? "", address: settings.address ?? "", slotMinutes: String(settings.slotMinutes), reminderHours: String(settings.reminderHours), taxRate: String(Number(settings.taxRate)), labels: Object.fromEntries(LABEL_KEYS.map((key) => [key, settings.labels?.[key] ?? { one: "", many: "" }])) as Record<LabelKey, { one: string; many: string }> };
  return (
    <AppForm initialValues={initialValues} schema={settingsSchema} onSubmit={({ labels, ...values }) => save.mutateAsync({ ...values, labels: Object.fromEntries(LABEL_KEYS.map((key) => [key, labels[key].one.trim() ? labels[key] : null])) })} className="space-y-5">
      {(form) => (
        <>
          <Panel title="Clinic and branding">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="name" label="Clinic name" required /><TextField name="licenseNumber" label="Licence number" hint="Printed on papers" /><TextField name="phone" label="Phone" type="tel" /><TextField name="email" label="Email" type="email" /><TextField name="address" label="Address" /><TextField name="city" label="City" /><TextField name="whatsapp" label="WhatsApp number" type="tel" /><TextField name="website" label="Website" type="url" placeholder="https://" /><ColorField name="brandColor" label="Brand color" hint="All branches use this color for buttons, links and papers" /><TextField name="phoneCode" label="Country code" inputMode="numeric" required hint="Added to local phone numbers for WhatsApp, such as 92" />
              <SelectField name="timezone" label="Timezone" required options={TIMEZONES} hint="Used for reports across locations" /><SelectField name="currency" label="Currency" required options={CURRENCIES} hint="Changes the label only. Amounts are not converted." />
              <TextField name="emailSender" label="Email sender name" hint="Patients see this name on emails" /><TextField name="replyTo" label="Answers go to" type="email" hint="Used when a patient replies to an email" />
            </div>
          </Panel>
          <Panel title="Your own words">
            <p className="mb-4 text-ink-soft">{say("Leave a row empty to keep the word on the left. Your words appear on English screens for staff and patients.")}</p>
            <div className="space-y-4">{LABEL_KEYS.map((key) => <div key={key} className="grid gap-4 sm:grid-cols-2"><TextField name={`labels.${key}.one`} label={`Instead of ${LABEL_WORDS[key][0]}`} /><TextField name={`labels.${key}.many`} label={`Instead of ${LABEL_WORDS[key][1]}`} /></div>)}</div>
          </Panel>
          <Panel title="Security and privacy">
            <CheckboxField name="staffNeedTwoStep" label="Everyone must use two-step sign-in" hint="Staff who have not set it up see only the setup page, starting with you" />
            <CheckboxField name="privateMessages" label="Keep patient details out of emails and WhatsApp" hint="Messages say only that something is waiting and carry a private link" />
          </Panel>
          <Panel title="Appointments and billing">
            <div className="grid gap-4 sm:grid-cols-3"><SelectField name="slotMinutes" label="Appointment times every" required options={SLOT_LENGTHS} /><TextField name="reminderHours" label="Remind patients (hours before)" inputMode="numeric" required /><TextField name="taxRate" label="Tax rate (%)" inputMode="decimal" required hint="Applies to new invoices" /></div>
            <CheckboxGroup name="specialties" label="Specialties offered" required options={toOptions(SPECIALTY_LABELS)} className="mt-5" />
          </Panel>
          <Panel title="Web page and online booking">
            <TextField name="slug" label="Web address name" required hint="Your page ends with /c/ and this name. Old links stop working when you change it." className="mb-4 sm:w-1/2" />
            <CheckboxField name="onlineBookingOn" label="Patients can book online" hint="Choose the doctors on their profile pages" />
            <div className="mt-4 grid gap-4 sm:grid-cols-2"><TextareaField name="about" label="About the clinic" rows={4} /><TextareaField name="bookingNotice" label="Booking notice" rows={4} hint="Shown before a patient books" /></div>
          </Panel>
          <Panel title="Invoices and payments">
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="taxNumber" label="NTN" hint="Printed on invoices" /><TextField name="salesTaxNumber" label="STRN" hint="Printed on invoices" /><TextareaField name="transferDetails" label="Mobile wallet details" rows={3} hint="JazzCash or Easypaisa name and number that patients see" className="sm:col-span-2" /></div>
          </Panel>
          <Panel title="After the visit">
            <CheckboxField name="recallsOn" label="Remind patients to come back" /><CheckboxField name="feedbackOn" label="Ask for feedback after a visit" /><TextField name="reviewUrl" label="Google review page" type="url" placeholder="https://" hint="Every patient sees this link after giving feedback" className="mt-4" />
          </Panel>
          <Panel title="Notifications"><CheckboxField name="appointmentRemindersOn" label="Appointment reminders" hint="Emails go out by themselves. WhatsApp messages wait for staff to send." /><CheckboxField name="taskRemindersOn" label="Task and follow-up reminders" hint="Notify the assigned person a day before" /><CheckboxField name="paymentNotificationsOn" label="Payment notifications" hint="Notify people who can see financial reports" /></Panel>
          <FormActions><Button type="submit" disabled={!form.dirty} isLoading={form.isSubmitting}>Save settings</Button></FormActions>
        </>
      )}
    </AppForm>
  );
}
