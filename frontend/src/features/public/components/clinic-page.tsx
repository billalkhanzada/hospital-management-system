"use client";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck } from "@/components/ui/icons";
import Link from "next/link";
import { useRef, useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { ErrorState, SkeletonRows } from "@/components/ui/states";
import { SPECIALTY_LABELS, toOptions, WEEK_ORDER, WEEKDAYS } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { GENDER_LABELS } from "@/features/patients/types";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { clock, formatDateTime, formatMoney, fullName } from "@/utils/format";
import { visitorSchema } from "../schema";
import { bookVisit, fetchClinicPage } from "../service";
import type { ClinicPage, PublicLocation } from "../types";
import { ClinicFrame } from "./clinic-frame";
import { emptyVisit, VisitFields } from "./visit-fields";

// The clinic's own page on the web, with its doctors, places and online booking.
export function ClinicPageScreen({ slug }: { slug: string }) {
  const query = useQuery({ queryKey: [KEYS.public, "clinic", slug], queryFn: () => fetchClinicPage(slug) });
  if (query.isPending) return <SkeletonRows />;
  if (query.isError) return <main className="grid min-h-dvh place-items-center"><ErrorState error={query.error} onRetry={() => void query.refetch()} /></main>;
  return <ClinicContent clinic={query.data} />;
}

function ClinicContent({ clinic }: { clinic: ClinicPage }) {
  const { say } = useText();
  const [doctorId, setDoctorId] = useState("");
  const booking = useRef<HTMLElement>(null);
  const choose = (id: string): void => { setDoctorId(id); booking.current?.scrollIntoView({ behavior: "smooth" }); };
  return (
    <ClinicFrame name={clinic.name} brandColor={clinic.brandColor} labels={clinic.labels} logoSlug={clinic.hasLogo ? clinic.slug : null} isWide actions={<Link href={`/portal?clinic=${clinic.slug}`} className="grid h-10 place-items-center rounded-control px-3 text-sm font-semibold hover:bg-white/15">{say("Patient portal")}</Link>}>
      <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-10">
          <section>
            <h1 className="text-3xl leading-tight font-bold tracking-tight">{clinic.name}</h1>
            {clinic.about && <p className="mt-3 max-w-prose whitespace-pre-line text-ink-soft">{clinic.about}</p>}
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 font-semibold text-brand">{clinic.phone && <a href={`tel:${clinic.phone.replace(/[^+\d]/g, "")}`} dir="ltr" className="hover:underline">{clinic.phone}</a>}{clinic.email && <a href={`mailto:${clinic.email}`} className="hover:underline">{clinic.email}</a>}</p>
          </section>
          {clinic.doctors.length > 0 && (
            <section>
              <h2 className="text-xl font-bold">{say("Doctors")}</h2>
              <ul className="mt-2 divide-y divide-line">
                {clinic.doctors.map((doctor) => (
                  <li key={doctor.id} className="flex items-start justify-between gap-4 py-4">
                    <div className="min-w-0"><p className="font-semibold">{say("Dr.")}{" "}{fullName(doctor)}</p><p className="text-sm text-ink-soft">{say(SPECIALTY_LABELS[doctor.specialty])}{doctor.qualifications && `, ${doctor.qualifications}`}</p>{doctor.bio && <p className="mt-1 text-sm">{doctor.bio}</p>}<p className="mt-1 text-sm font-semibold">{formatMoney(doctor.consultationFee, clinic.currency)}</p></div>
                    {clinic.isBookingOpen && <Button size="sm" variant="secondary" aria-label={`Book Dr. ${fullName(doctor)}`} onClick={() => choose(doctor.id)}>Book</Button>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="text-xl font-bold">{say("Locations and hours")}</h2>
            <div className="mt-2 divide-y divide-line">{clinic.locations.map((location) => <Place key={location.id} location={location} />)}</div>
          </section>
        </div>
        <section ref={booking} aria-labelledby="book" className="scroll-mt-4 rounded-panel border border-line bg-canvas p-5 sm:p-7">
          <h2 id="book" className="mb-1 text-xl font-bold">{say("Book a visit")}</h2>
          {clinic.isBookingOpen && clinic.doctors.length > 0 ? <BookingForm key={doctorId} clinic={clinic} doctorId={doctorId} /> : <p className="text-ink-soft">{say("Online booking is closed. Please call the clinic.")}</p>}
        </section>
      </div>
    </ClinicFrame>
  );
}

function Place({ location }: { location: PublicLocation }) {
  const { say } = useText();
  return (
    <div className="grid gap-3 py-4 sm:grid-cols-2">
      <div><h3 className="font-semibold">{location.name}</h3><p className="text-sm text-ink-soft">{[location.address, location.city].filter(Boolean).join(", ")}</p>{location.phone && <p className="text-sm text-ink-soft" dir="auto">{location.phone}</p>}</div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
        {WEEK_ORDER.map((weekday) => { const hours = location.hours.find((item) => item.weekday === weekday); return <div key={weekday} className="contents"><dt className="text-ink-soft">{say(WEEKDAYS[weekday])}</dt><dd>{hours ? `${clock(hours.opensAt)} - ${clock(hours.closesAt)}` : <span className="text-ink-faint">{say("Closed")}</span>}</dd></div>; })}
      </dl>
    </div>
  );
}

function BookingForm({ clinic, doctorId }: { clinic: ClinicPage; doctorId: string }) {
  const { say } = useText();
  const [done, setDone] = useState<{ when: string; email: string } | null>(null);
  const book = useSave({ save: bookVisit, refresh: [KEYS.public], showError: false });
  if (done) {
    return (
      <div role="status" className="py-6">
        <CircleCheck className="mb-3 size-8 text-good" aria-hidden />
        <p className="text-lg font-bold">{say("Your visit is booked")}</p><p className="mt-1">{done.when}</p>
        <p className="mt-2 text-ink-soft">{say("We send the details, with a link to cancel, to")} {done.email}</p>
        <Button variant="secondary" className="mt-5" onClick={() => setDone(null)}>Book another visit</Button>
      </div>
    );
  }
  return (
    <>
      {clinic.bookingNotice && <p className="mb-4 whitespace-pre-line text-ink-soft">{clinic.bookingNotice}</p>}
      <AppForm
        initialValues={{ ...emptyVisit(clinic, doctorId), firstName: "", lastName: "", gender: "", phone: "", email: "", dateOfBirth: "" }} schema={visitorSchema} className="mt-4"
        onSubmit={async (values) => {
          await book.mutateAsync({ slug: clinic.slug, ...values });
          const timezone = clinic.locations.find((item) => item.id === values.locationId)?.timezone ?? "UTC";
          setDone({ when: formatDateTime(values.startsAt, timezone), email: values.email });
        }}
      >
        {(form) => (
          <>
            <VisitFields clinic={clinic} values={form.values} />
            <h3 className="border-t border-line pt-5 font-bold">{say("Who is the visit for?")}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="firstName" label="First name" required autoComplete="given-name" /><TextField name="lastName" label="Last name" required autoComplete="family-name" />
              <TextField name="dateOfBirth" label="Date of birth" type="date" required autoComplete="bday" /><SelectField name="gender" label="Gender" required placeholder="Choose" options={toOptions(GENDER_LABELS)} />
              <TextField name="phone" label="Phone" type="tel" required autoComplete="tel" /><TextField name="email" label="Email" type="email" required autoComplete="email" />
            </div>
            <Button type="submit" isLoading={form.isSubmitting} className="w-full">Book this visit</Button>
          </>
        )}
      </AppForm>
    </>
  );
}
