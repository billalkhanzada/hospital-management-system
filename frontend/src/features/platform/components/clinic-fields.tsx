"use client";
import { useField, useFormikContext } from "formik";
import type { ReactNode } from "react";
import { ColorField } from "@/components/forms/color-field";
import { SelectField, TextField } from "@/components/forms/fields";
import { CURRENCIES, TIMEZONES } from "@/constants/timezones";
import { useText } from "@/i18n/use-text";
import { brandStyle } from "@/utils/brand";
import { CheckedEmailField } from "./checked-email-field";
import { LogoField } from "./logo-field";

export const EMPTY_DETAILS = { name: "", licenseNumber: "", taxNumber: "", phone: "", whatsapp: "", email: "", website: "", address: "", city: "", brandColor: "#12506b", timezone: "Asia/Karachi", currency: "PKR", phoneCode: "92", logo: null as File | null };

// One part of a long form: what it is about on the side, its fields beside it.
export function FormPart({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  const { say } = useText();
  return (
    <section className="grid gap-x-10 gap-y-5 border-t border-line py-8 first:border-0 first:pt-0 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div><h2 className="text-lg font-bold">{say(title)}</h2><p className="mt-1 text-sm text-ink-soft">{say(about)}</p></div>
      <div className="grid content-start gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

// Everything a clinic is known by. New and existing clinics use the same fields.
export function ClinicFields({ currentLogo }: { currentLogo?: string }) {
  return (
    <>
      <FormPart title="Clinic" about="The name patients know. It appears on the website, invoices and prescriptions.">
        <TextField name="name" label="Clinic name" required className="sm:col-span-2" /><TextField name="licenseNumber" label="Licence number" hint="From the healthcare commission" /><TextField name="taxNumber" label="NTN" hint="Printed on invoices" />
      </FormPart>
      <FormPart title="Contact" about="How patients reach the clinic. Each branch can add its own numbers later.">
        <TextField name="phone" label="Phone" type="tel" required placeholder="+92 21 3456 7890" /><TextField name="whatsapp" label="WhatsApp number" type="tel" placeholder="+92 300 1234567" /><CheckedEmailField name="email" label="Contact email" /><TextField name="website" label="Website" type="url" placeholder="https://" />
        <TextField name="address" label="Address" required className="sm:col-span-2" /><TextField name="city" label="City" required /><TextField name="phoneCode" label="Country code" inputMode="numeric" required hint="For WhatsApp links, such as 92" />
      </FormPart>
      <FormPart title="Brand" about="Every branch uses the same logo and color. The admin can change both.">
        <div className="space-y-5"><LogoField name="logo" currentUrl={currentLogo} /><ColorField name="brandColor" label="Brand color" /></div>
        <BrandPreview currentLogo={currentLogo} />
      </FormPart>
      <FormPart title="Region" about="Used for appointment times and prices.">
        <SelectField name="timezone" label="Timezone" required options={TIMEZONES} /><SelectField name="currency" label="Currency" required options={CURRENCIES} />
      </FormPart>
    </>
  );
}

// Shows the top of a printed paper with the chosen name, logo and color.
function BrandPreview({ currentLogo }: { currentLogo?: string }) {
  const { say } = useText();
  const { values } = useFormikContext<typeof EMPTY_DETAILS>();
  const [{ value: preview }] = useField<string | undefined>("logoPreview");
  const color = /^#[0-9a-f]{6}$/i.test(values.brandColor) ? values.brandColor : "#12506b";
  const logo = preview || currentLogo;
  return (
    <figure style={brandStyle(color)} className="self-start">
      <div className="rounded-panel border border-line border-t-4 border-t-brand bg-white p-5 text-[#1c2a33]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file */}
        {logo && <img src={logo} alt="" className="mb-3 max-h-12 max-w-36 object-contain" />}
        <p className="font-bold break-words">{values.name || say("Clinic name")}</p>
        <p className="mt-0.5 text-sm break-words opacity-70">{[values.address, values.city, values.phone].filter(Boolean).join(", ") || say("Address and phone")}</p>
        <span className="mt-4 inline-flex h-9 items-center rounded-control bg-brand px-4 text-sm font-semibold text-on-brand" aria-hidden>{say("Book a visit")}</span>
      </div>
      <figcaption className="mt-2 text-[0.8125rem] text-ink-faint">{say("How the brand looks on papers and buttons")}</figcaption>
    </figure>
  );
}
