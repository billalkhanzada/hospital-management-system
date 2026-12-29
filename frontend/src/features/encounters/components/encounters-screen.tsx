"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useDoctorOptions } from "@/features/doctors/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { useFilters } from "@/hooks/use-filters";
import { useSave } from "@/hooks/use-save";
import { chosen, required } from "@/utils/validation";
import { fetchEncounters, startEncounter } from "../service";
import { EncounterTable } from "./encounter-table";

const walkInSchema = Yup.object({ patientId: chosen("Patient"), locationId: chosen("Location"), doctorId: chosen("Doctor"), chiefComplaint: required("Main complaint", 255) });

export function EncountersScreen() {
  const { can } = usePermissions();
  const { doctorId } = useCurrentUser();
  const { locationId } = useActiveLocation();
  const [isStarting, setIsStarting] = useState(false);
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "", doctorId: "" });
  const params = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.encounters, params], queryFn: ({ signal }) => fetchEncounters(params, signal) });
  return (
    <>
      <PageHeader title="Visits" actions={can("encounters.create") && <Button onClick={() => setIsStarting(true)}>Start walk-in visit</Button>} />
      <div className="mb-4 grid gap-2 sm:flex">
        <SearchField label="Search by patient" onSearch={(search) => setFilter({ search })} className="sm:w-72" />
        <Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={[{ value: "OPEN", label: "Not signed" }, { value: "SIGNED", label: "Signed" }]} placeholder="Any status" className="sm:w-40" />
        {doctorId && <Select aria-label="Doctor" value={filters.doctorId} onChange={(event) => setFilter({ doctorId: event.target.value })} options={[{ value: doctorId, label: "My visits" }]} placeholder="All doctors" className="sm:w-40" />}
      </div>
      <Panel flush>
        <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No visits found">Start a visit from an appointment, or add a walk-in.</EmptyState>}>
          {(data) => <><EncounterTable rows={data.items} /><Pagination data={data} onPage={setPage} /></>}
        </QueryView>
      </Panel>
      {isStarting && <WalkInDialog onClose={() => setIsStarting(false)} />}
    </>
  );
}

function WalkInDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { doctorId } = useCurrentUser();
  const { locationId, locations } = useActiveLocation();
  const start = useSave({ save: startEncounter, refresh: [KEYS.encounters, KEYS.dashboard], success: "Visit started", showError: false });
  return (
    <Modal title="Start walk-in visit" onClose={onClose}>
      <AppForm initialValues={{ patientId: "", locationId: locationId ?? "", doctorId: doctorId ?? "", chiefComplaint: "" }} schema={walkInSchema} onSubmit={async (values) => router.push(`/encounters/${(await start.mutateAsync(values)).id}`)}>
        {(form) => (
          <>
            <PatientPicker name="patientId" label="Patient" required />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} onPick={() => void form.setFieldValue("doctorId", "")} />
              <DoctorField locationId={form.values.locationId} />
            </div>
            <TextareaField name="chiefComplaint" label="Main complaint" required rows={2} />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Start visit</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}

function DoctorField({ locationId }: { locationId: string }) {
  const options = useDoctorOptions(locationId, Boolean(locationId));
  return <SelectField name="doctorId" label="Doctor" required placeholder="Choose a doctor" disabled={!locationId} options={options} />;
}
