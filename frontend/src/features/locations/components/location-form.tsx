"use client";
import { useText } from "@/i18n/use-text";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, FormActions, SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { WEEK_ORDER, WEEKDAYS } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { SLOT_LENGTHS, TIMEZONES } from "@/constants/timezones";
import { useCurrentUser } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { minutesToTime, timeToMinutes } from "@/utils/format";
import { chosen, email, optional, phone, required } from "@/utils/validation";
import { saveLocation } from "../service";
import type { Location } from "../types";

const locationSchema = Yup.object({
  name: required("Name", 120), code: Yup.string().trim().matches(/^[A-Za-z0-9-]{2,12}$/, "Use 2 to 12 letters, numbers or dashes").required("Code is required"), phone, whatsapp: phone, email, address: optional("Address", 255), city: optional("City", 80), timezone: chosen("Timezone"),
  days: Yup.array().of(Yup.object({ isOpen: Yup.boolean(), opens: Yup.string(), closes: Yup.string().test("order", "Must be after opening", (value, context) => !context.parent.isOpen || Boolean(value && value > (context.parent.opens ?? ""))) })),
});

export function LocationFormDialog({ location, onClose }: { location?: Location; onClose: () => void }) {
  const { say } = useText();
  const { organization } = useCurrentUser();
  const save = useSave({ save: saveLocation, refresh: [KEYS.locations, KEYS.me, KEYS.appointments], success: "Location saved", showError: false });
  const days = WEEK_ORDER.map((weekday) => {
    const hours = location?.hours.find((item) => item.weekday === weekday);
    return { weekday, isOpen: location ? Boolean(hours) : weekday !== 0, opens: minutesToTime(hours?.opensAt ?? 540), closes: minutesToTime(hours?.closesAt ?? 1080) };
  });
  const initialValues = { name: location?.name ?? "", code: location?.code ?? "", phone: location?.phone ?? "", whatsapp: location?.whatsapp ?? "", email: location?.email ?? "", address: location?.address ?? "", city: location?.city ?? "", timezone: location?.timezone ?? organization.timezone, slotMinutes: location?.slotMinutes ? String(location.slotMinutes) : "", days };
  const submit = async ({ days: week, slotMinutes, ...details }: typeof initialValues): Promise<void> => {
    await save.mutateAsync({ id: location?.id, ...details, slotMinutes: slotMinutes ? Number(slotMinutes) : null, hours: week.filter((day) => day.isOpen).map((day) => ({ weekday: day.weekday, opensAt: timeToMinutes(day.opens), closesAt: timeToMinutes(day.closes) })) });
    onClose();
  };
  return (
    <Modal title={location ? "Edit location" : "New location"} onClose={onClose} width="lg">
      <AppForm initialValues={initialValues} schema={locationSchema} onSubmit={submit}>
        {(form) => (
          <>
            <p className="text-ink-soft">{say("Branches share the clinic's name, logo and brand color. Add what is different here.")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="name" label="Name" required /><TextField name="code" label="Short code" required placeholder="NORTH" /><TextField name="phone" label="Phone" type="tel" /><TextField name="whatsapp" label="WhatsApp number" type="tel" /><TextField name="email" label="Email" type="email" /><TextField name="address" label="Address" /><TextField name="city" label="City" />
              <SelectField name="timezone" label="Timezone" required options={TIMEZONES} /><SelectField name="slotMinutes" label="Appointment times every" placeholder="Use clinic setting" options={SLOT_LENGTHS} />
            </div>
            <fieldset className="border-t border-line pt-5">
              <legend className="float-left mb-3 w-full font-bold">{say("Opening hours")}</legend>
              <ul className="clear-both space-y-3">
                {form.values.days.map((day, index) => (
                  <li key={day.weekday} className="grid min-h-10 grid-cols-2 items-start gap-3 sm:grid-cols-[9rem_1fr_1fr]">
                    <CheckboxField name={`days.${index}.isOpen`} label={WEEKDAYS[day.weekday]} className="max-sm:col-span-2 sm:pt-8" />
                    {day.isOpen ? <><TextField name={`days.${index}.opens`} label="Opens" type="time" /><TextField name={`days.${index}.closes`} label="Closes" type="time" /></> : <span className="text-ink-faint sm:pt-8">{say("Closed")}</span>}
                  </li>
                ))}
              </ul>
            </fieldset>
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save location</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
