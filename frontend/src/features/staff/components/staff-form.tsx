"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, CheckboxGroup, FormActions, SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { CLINICAL_PERMISSIONS, fetchRoles } from "@/features/roles-permissions/service";
import { useSave } from "@/hooks/use-save";
import { chosen, email, money, optional, phone, required } from "@/utils/validation";
import { createStaff, updateStaff } from "../service";
import type { StaffInput, StaffMember } from "../types";

const account = { firstName: required("First name", 80), lastName: required("Last name", 80), phone, jobTitle: optional("Job title", 100), qualifications: optional("Qualifications", 255), roleIds: Yup.array().min(1, "Choose at least one role") };
const whenDoctor = (schema: Yup.StringSchema) => Yup.string().when("isDoctor", { is: true, then: () => schema });
const newSchema = Yup.object({ ...account, email: email.required("Email is required"), specialty: whenDoctor(chosen("Specialty")), consultationFee: whenDoctor(money("Consultation fee")), licenseNumber: optional("License number", 60) });
const editSchema = Yup.object(account);

const sameItems = (a: string[], b: string[]): boolean => a.length === b.length && a.every((item) => b.includes(item));

export function StaffFormDialog({ member, startAsDoctor = false, onClose }: { member?: StaffMember; startAsDoctor?: boolean; onClose: () => void }) {
  const { can } = usePermissions();
  const { permissions, organization } = useCurrentUser();
  const { locations } = useActiveLocation();
  const [confirming, setConfirming] = useState<StaffInput | null>(null);
  const { data: roles = [] } = useQuery({ queryKey: [KEYS.roles], queryFn: fetchRoles });
  const refresh = [KEYS.users, KEYS.doctors, KEYS.roles, KEYS.dashboard];
  const create = useSave({ save: createStaff, refresh, success: "Account created. An invitation email is on its way.", showError: false });
  const update = useSave({ save: updateStaff, refresh, success: "Staff member saved", showError: Boolean(confirming) });
  // Same rule as the API: give only what you hold, plus clinical rights if you manage roles.
  const canGive = (keys: string[]): boolean => {
    const givable: string[] = [...permissions, ...(can("roles.manage") && !keys.includes("roles.manage") ? CLINICAL_PERMISSIONS : [])];
    return keys.every((key) => givable.includes(key));
  };
  const grantable = roles.filter((role) => canGive(role.permissions) || member?.roles.some((item) => item.id === role.id));
  const initialValues = {
    firstName: member?.firstName ?? "", lastName: member?.lastName ?? "", phone: member?.phone ?? "", jobTitle: member?.jobTitle ?? "", qualifications: member?.qualifications ?? "", joinedOn: member?.joinedOn?.slice(0, 10) ?? "",
    roleIds: member?.roles.map((role) => role.id) ?? [], locationIds: member?.locations.map((item) => item.id).filter((id) => locations.some((item) => item.id === id)) ?? (locations.length === 1 ? locations.map((item) => item.id) : []),
    email: "", isDoctor: startAsDoctor, specialty: "", consultationFee: "", licenseNumber: "",
  };
  const submit = async ({ email: address, isDoctor, specialty, consultationFee, licenseNumber, ...details }: typeof initialValues): Promise<void> => {
    if (!member) {
      await create.mutateAsync({ ...details, email: address, doctor: isDoctor ? { specialty, consultationFee, licenseNumber, qualifications: details.qualifications } : null });
      return onClose();
    }
    // Changing access needs a second look.
    if (!sameItems(details.roleIds, initialValues.roleIds)) return setConfirming(details);
    await update.mutateAsync({ id: member.id, ...details });
    onClose();
  };
  if (confirming && member) {
    const names = roles.filter((role) => confirming.roleIds.includes(role.id)).map((role) => role.name).join(", ");
    return <ConfirmDialog title="Change this person's access?" confirmLabel="Change access" isLoading={update.isPending} onClose={() => setConfirming(null)} onConfirm={() => update.mutate({ id: member.id, ...confirming }, { onSuccess: onClose })}>{member.firstName} {member.lastName} will have this role from their next click: {names}.</ConfirmDialog>;
  }
  return (
    <Modal title={member ? "Edit staff member" : "Add staff member"} onClose={onClose} width="lg">
      <AppForm initialValues={initialValues} schema={member ? editSchema : newSchema} onSubmit={submit}>
        {(form) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="firstName" label="First name" required /><TextField name="lastName" label="Last name" required />
              {!member && <TextField name="email" label="Email" type="email" required hint="We send a link to choose a password" />}<TextField name="phone" label="Phone" type="tel" />
              <TextField name="jobTitle" label="Job title" /><TextField name="qualifications" label="Qualifications" /><TextField name="joinedOn" label="Joined on" type="date" />
            </div>
            <CheckboxGroup name="roleIds" label="Role" required options={grantable.map((role) => ({ value: role.id, label: role.name }))} />
            <CheckboxGroup name="locationIds" label="Locations" required options={locations.map((item) => ({ value: item.id, label: item.name }))} />
            {!member && can("doctors.manage") && can("roles.manage") && <CheckboxField name="isDoctor" label="This person sees patients as a doctor" hint="Adds a doctor profile with a calendar" />}
            {!member && form.values.isDoctor && <div className="grid gap-4 sm:grid-cols-3"><SelectField name="specialty" label="Specialty" required placeholder="Choose" options={toOptions(SPECIALTY_LABELS)} /><TextField name="consultationFee" label={`Consultation fee (${organization.currency})`} inputMode="decimal" required /><TextField name="licenseNumber" label="License number" /></div>}
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>{member ? "Save changes" : "Create account"}</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
