"use client";
import { useQuery } from "@tanstack/react-query";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { ExerciseList } from "@/features/charts/components/exercise-list";
import { ResultTable } from "@/features/labs/components/result-table";
import { MedicineList } from "@/features/prescriptions/components/medicine-list";
import { useText } from "@/i18n/use-text";
import { formatDay, fullName } from "@/utils/format";
import { fetchPortalHealth } from "../service";
import type { PortalHealth } from "../types";

// Medicines, results a doctor has reviewed, exercises and vaccinations.
export function PortalHealthView({ patientId }: { patientId: string }) {
  const query = useQuery({ queryKey: [KEYS.portal, "health"], queryFn: fetchPortalHealth });
  return <QueryView query={query}>{(data) => <Health data={data} patientId={patientId} />}</QueryView>;
}

function Health({ data, patientId }: { data: PortalHealth; patientId: string }) {
  const { say } = useText();
  const own = <T extends { patientId: string }>(rows: T[]): T[] => rows.filter((row) => row.patientId === patientId);
  const [prescriptions, labs, plans, vaccinations] = [own(data.prescriptions), own(data.labs), own(data.exercisePlans), own(data.vaccinations)];
  const none = <p className="text-ink-soft">{say("Nothing here yet.")}</p>;
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <Panel title="Medicines">{prescriptions.length ? <ul className="space-y-5 divide-y divide-line">{prescriptions.map((row) => <li key={row.id} className="not-first:pt-5"><p className="mb-1.5 text-sm text-ink-soft">{formatDay(row.createdAt)}{say(", Dr.")}{" "}{fullName(row.doctor)}</p><MedicineList items={row.items} />{row.notes && <p className="mt-1.5 text-sm">{row.notes}</p>}</li>)}</ul> : none}</Panel>
      <Panel title="Vaccinations">{vaccinations.length ? <ul className="space-y-3">{vaccinations.map((row) => <li key={row.id}><p className="font-semibold">{row.vaccine}{row.dose && `, ${row.dose}`}</p><p className="text-sm text-ink-soft">{say("Given")} {formatDay(row.givenOn)}{row.nextDueOn && `, ${say("next")} ${formatDay(row.nextDueOn)}`}</p></li>)}</ul> : none}</Panel>
      {labs.map((row) => <Panel key={row.id} title={`${say("Lab results")}, ${formatDay(row.createdAt)}`} flush className="lg:col-span-2"><ResultTable items={row.items} /></Panel>)}
      {plans.map((row) => <Panel key={row.id} title={row.title}><ExerciseList items={row.items} /></Panel>)}
    </div>
  );
}
