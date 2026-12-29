"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Facts, PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { SchedulePanel } from "@/features/schedules/components/schedule-panel";
import { TimeOffPanel } from "@/features/schedules/components/time-off-panel";
import { useSave } from "@/hooks/use-save";
import { Say } from "@/i18n/say";
import { formatMoney, fullName } from "@/utils/format";
import { chosen, money, optional } from "@/utils/validation";
import { fetchDoctor, updateDoctor } from "../service";
import type { DoctorProfile } from "../types";

const doctorSchema = Yup.object({ specialty: chosen("Specialty"), qualifications: optional("Qualifications", 255), licenseNumber: optional("License number", 60), consultationFee: money("Consultation fee"), bio: optional("About", 2000) });

export function DoctorProfileScreen({ id }: { id: string }) {
  const query = useQuery({ queryKey: [KEYS.doctors, id], queryFn: () => fetchDoctor(id), placeholderData: undefined });
  return <QueryView query={query}>{(doctor) => <Profile doctor={doctor} />}</QueryView>;
}

function Profile({ doctor }: { doctor: DoctorProfile }) {
  const { can } = usePermissions();
  const { organization } = useCurrentUser();
  const [isEditing, setIsEditing] = useState(false);
  return (
    <>
      <PageHeader
        title={`Dr. ${fullName(doctor)}`} description={<span className="flex items-center gap-3"><Say text={SPECIALTY_LABELS[doctor.specialty]} /> {doctor.status === "INACTIVE" && <Badge>Inactive</Badge>}</span>}
        actions={can("doctors.manage") && <Button variant="secondary" onClick={() => setIsEditing(true)}>Edit profile</Button>}
      />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SchedulePanel key={doctor.schedules.map((shift) => shift.id).join()} doctor={doctor} />
        <div className="space-y-5">
          <Panel title="Profile"><Facts className="sm:grid-cols-1" items={[["Email", doctor.email], ["Phone", doctor.phone], ["Qualifications", doctor.qualifications], ["License number", doctor.licenseNumber], ["Consultation fee", formatMoney(doctor.consultationFee, organization.currency)], ["Online booking", doctor.acceptsOnline ? "Yes" : "No"], ["Locations", doctor.locations.map((item) => item.name).join(", ")], ["About", doctor.bio]]} /></Panel>
          <TimeOffPanel doctor={doctor} />
        </div>
      </div>
      {isEditing && <EditDialog doctor={doctor} onClose={() => setIsEditing(false)} />}
    </>
  );
}

function EditDialog({ doctor, onClose }: { doctor: DoctorProfile; onClose: () => void }) {
  const { organization } = useCurrentUser();
  const save = useSave({ save: updateDoctor, refresh: [KEYS.doctors], success: "Doctor saved", showError: false });
  const initialValues = { specialty: doctor.specialty as string, qualifications: doctor.qualifications ?? "", licenseNumber: doctor.licenseNumber ?? "", consultationFee: Number(doctor.consultationFee).toFixed(2), bio: doctor.bio ?? "", acceptsOnline: doctor.acceptsOnline };
  return (
    <Modal title="Edit doctor profile" onClose={onClose}>
      <AppForm initialValues={initialValues} schema={doctorSchema} onSubmit={async (values) => { await save.mutateAsync({ id: doctor.id, ...values }); onClose(); }}>
        {(form) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="specialty" label="Specialty" required options={toOptions(SPECIALTY_LABELS)} /><TextField name="consultationFee" label={`Consultation fee (${organization.currency})`} inputMode="decimal" required />
              <TextField name="qualifications" label="Qualifications" /><TextField name="licenseNumber" label="License number" />
            </div>
            <TextareaField name="bio" label="About" hint="Shown on the clinic's web page" /><CheckboxField name="acceptsOnline" label="Patients can book online" />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save profile</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
