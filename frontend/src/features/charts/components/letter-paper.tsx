"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Letterhead, PaperFooter } from "@/components/print/letterhead";
import { PrintButton } from "@/components/print/print-button";
import { PageHeader } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchPatient } from "@/features/patients/service";
import { Signature } from "@/features/prescriptions/components/prescription-paper";
import { useText } from "@/i18n/use-text";
import { formatDay, fullName } from "@/utils/format";
import { useRecords } from "../hooks";
import { LETTER_LABELS } from "../service";

// A referral letter or medical certificate on the clinic's paper.
export function LetterPaper({ patientId, id }: { patientId: string; id: string }) {
  const { say } = useText();
  const { data: patient } = useQuery({ queryKey: [KEYS.patients, patientId], queryFn: () => fetchPatient(patientId), placeholderData: undefined });
  const query = useRecords(patientId, "letters");
  return (
    <>
      <PageHeader title="Letter" description={<Link href={`/patients/${patientId}`} className="font-semibold text-brand hover:underline">{say("Back to the patient")}</Link>} actions={<PrintButton />} />
      <QueryView query={query} isEmpty={(rows) => !rows.some((row) => row.id === id)} empty={<EmptyState title="Letter not found" />}>
        {(rows) => {
          const letter = rows.find((row) => row.id === id);
          if (!letter || !patient) return null;
          return (
            <article className="print-sheet max-w-3xl rounded-panel border border-line bg-surface p-6 sm:p-10">
              <Letterhead branchId={patient.locationId} />
              <p className="text-end">{formatDay(letter.createdAt)}</p>
              {letter.recipient && <p className="mt-4 whitespace-pre-line">{say("To")}: {letter.recipient}</p>}
              <h2 className="mt-6 text-xl font-bold">{say(LETTER_LABELS[letter.type])}</h2>
              <p className="mt-2">{say("Patient")}: <strong>{fullName(patient)}</strong>, {say("born")} {formatDay(patient.dateOfBirth)}, {patient.patientNumber}</p>
              <p dir="auto" className="mt-6 whitespace-pre-line">{letter.body}</p>
              {letter.restFrom && <p className="mt-6 font-semibold">{say("Rest advised from")} {formatDay(letter.restFrom)}{letter.restTo && ` ${say("to")} ${formatDay(letter.restTo)}`}</p>}
              <Signature name={fullName(letter.doctor.user)} qualifications={letter.doctor.qualifications} license={letter.doctor.licenseNumber} />
              <PaperFooter />
            </article>
          );
        }}
      </QueryView>
    </>
  );
}
