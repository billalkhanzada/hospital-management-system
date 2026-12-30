"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Letterhead, PaperFooter } from "@/components/print/letterhead";
import { PrintButton } from "@/components/print/print-button";
import { PageHeader } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchEncounter } from "@/features/encounters/service";
import { useText } from "@/i18n/use-text";
import { ageFrom, formatDay, fullName } from "@/utils/format";

// The paper a patient takes home. Instructions print in the language the doctor wrote.
export function PrescriptionPaper({ encounterId, id }: { encounterId: string; id: string }) {
  const { say } = useText();
  const query = useQuery({ queryKey: [KEYS.encounters, encounterId], queryFn: () => fetchEncounter(encounterId), placeholderData: undefined });
  return (
    <>
      <PageHeader title="Prescription" description={<Link href={`/encounters/${encounterId}`} className="font-semibold text-brand hover:underline">{say("Back to the visit")}</Link>} actions={<PrintButton />} />
      <QueryView query={query} isEmpty={(visit) => !visit.prescriptions.some((item) => item.id === id)} empty={<EmptyState title="Prescription not found" />}>
        {(visit) => {
          const prescription = visit.prescriptions.find((item) => item.id === id);
          if (!prescription) return null;
          const { doctor } = prescription;
          return (
            <article className="print-sheet max-w-3xl rounded-panel border border-line bg-surface p-6 sm:p-10">
              <Letterhead branchId={visit.location.id} />
              {prescription.status === "CANCELLED" && <p className="mb-4 font-bold text-bad">{say("Cancelled")}</p>}
              <p className="flex flex-wrap justify-between gap-x-8 gap-y-1"><span><strong>{fullName(visit.patient)}</strong>, {ageFrom(visit.patient.dateOfBirth)} {say("years")}, {visit.patient.patientNumber}</span><span>{formatDay(prescription.createdAt)}</span></p>
              <ol className="mt-6 space-y-5">
                {prescription.items.map((item, index) => (
                  <li key={item.id} className="grid grid-cols-[1.5rem_1fr] gap-2 break-inside-avoid"><span className="text-ink-soft">{index + 1}.</span><div><p className="text-lg font-bold">{item.medicine} {item.dosage}</p><p>{item.frequency}, {item.durationDays} {say(item.durationDays === 1 ? "day" : "days")}</p>{item.instructions && <p dir="auto" className="text-lg">{item.instructions}</p>}</div></li>
                ))}
              </ol>
              {prescription.notes && <p dir="auto" className="mt-6 border-t border-line pt-4 whitespace-pre-line">{prescription.notes}</p>}
              <Signature name={fullName(doctor)} qualifications={doctor.qualifications} license={doctor.licenseNumber} />
              <PaperFooter />
            </article>
          );
        }}
      </QueryView>
    </>
  );
}

export function Signature({ name, qualifications, license }: { name: string; qualifications?: string | null; license?: string | null }) {
  const { say } = useText();
  return <div className="mt-16 ms-auto w-64 border-t border-ink pt-2 break-inside-avoid"><p className="font-bold">{say("Dr.")}{" "}{name}</p>{qualifications && <p className="text-sm">{qualifications}</p>}{license && <p className="text-sm">{say("Licence")} {license}</p>}</div>;
}
