"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useField } from "formik";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FieldMessage, FormActions, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { humanize } from "@/utils/format";
import { optional, required } from "@/utils/validation";
import { CLINICAL_PERMISSIONS, deleteRole, fetchPermissions, fetchRoles, saveRole, type PermissionInfo, type Role, type RoleInput } from "../service";

// A group admin may give clinical rights to staff without having them.
const canGive = (own: string[], key: string): boolean => own.includes(key) || CLINICAL_PERMISSIONS.includes(key);

const roleSchema = Yup.object({ name: required("Role name", 80), description: optional("Description", 255), permissions: Yup.array().min(1, "Choose at least one permission") });

export function RolesScreen() {
  const { say } = useText();
  const user = useCurrentUser();
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const query = useQuery({ queryKey: [KEYS.roles], queryFn: fetchRoles });
  const remove = useSave({ save: deleteRole, refresh: [KEYS.roles], success: "Role deleted" });
  const canEdit = (role: Role): boolean => role.name !== "Group admin" && role.permissions.every((key) => canGive(user.permissions, key));
  return (
    <>
      <PageHeader title="Roles" description="A role decides what people can see and do." actions={<Button onClick={() => setEditing("new")}>New role</Button>} />
      <Panel flush>
        <QueryView query={query}>
          {(roles) => (
            <ul className="divide-y divide-line">
              {roles.map((role) => (
                <li key={role.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                  <div className="min-w-0"><p className="flex items-center gap-2 font-semibold">{role.name}{!role.isSystem && <Badge tone="brand">Custom</Badge>}</p><p className="text-sm text-ink-soft">{say(role.description ?? "")}</p><p className="text-sm text-ink-faint">{role.permissions.length}{" "}{say("permissions,")}{" "}{role.userCount} {say(role.userCount === 1 ? "person" : "people")}</p></div>
                  <div className="flex gap-2">{canEdit(role) && <Button size="sm" variant="secondary" aria-label={`Edit ${role.name}`} onClick={() => setEditing(role)}>Edit</Button>}{!role.isSystem && <Button size="sm" variant="quiet" disabled={role.userCount > 0} title={role.userCount ? "Move the people in this role first" : undefined} aria-label={`Delete ${role.name}`} onClick={() => setDeleting(role)}>Delete</Button>}</div>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </Panel>
      {editing && <RoleDialog role={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDialog title={`Delete ${deleting.name}?`} confirmLabel="Delete role" isDanger isLoading={remove.isPending} onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}>Nobody uses this role. It cannot be restored.</ConfirmDialog>}
    </>
  );
}

function RoleDialog({ role, onClose }: { role?: Role; onClose: () => void }) {
  const [confirming, setConfirming] = useState<RoleInput | null>(null);
  const query = useQuery({ queryKey: [KEYS.roles, "permissions"], queryFn: fetchPermissions, staleTime: Infinity });
  const save = useSave({ save: saveRole, refresh: [KEYS.roles, KEYS.me], success: "Role saved", showError: Boolean(confirming) });
  const submit = async (values: RoleInput): Promise<void> => {
    if (role?.userCount) return setConfirming(values);
    await save.mutateAsync({ id: role?.id, ...values });
    onClose();
  };
  if (confirming && role) return <ConfirmDialog title="Change permissions?" confirmLabel="Change permissions" isLoading={save.isPending} onClose={() => setConfirming(null)} onConfirm={() => save.mutate({ id: role.id, ...confirming }, { onSuccess: onClose })}>This changes what {role.userCount} {role.userCount === 1 ? "person" : "people"} can do, starting now.</ConfirmDialog>;
  return (
    <Modal title={role ? `Edit ${role.name}` : "New role"} onClose={onClose} width="lg">
      <AppForm initialValues={{ name: role?.name ?? "", description: role?.description ?? "", permissions: role?.permissions ?? [] }} schema={roleSchema} onSubmit={submit}>
        {(form) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="name" label="Role name" required disabled={role?.isSystem} hint={role?.isSystem ? "Built-in roles keep their name" : undefined} /><TextField name="description" label="Description" /></div>
            <QueryView query={query}>{(permissions) => <PermissionGrid permissions={permissions} />}</QueryView>
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save role</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}

// Groups permissions by module. Ones this person may not give are locked.
function PermissionGrid({ permissions }: { permissions: PermissionInfo[] }) {
  const { say } = useText();
  const user = useCurrentUser();
  const [field, meta, helpers] = useField<string[]>("permissions");
  const modules = Map.groupBy(permissions, (item) => item.module);
  const toggle = (key: string): void => { void helpers.setTouched(true, false); void helpers.setValue(field.value.includes(key) ? field.value.filter((item) => item !== key) : [...field.value, key]); };
  return (
    <div>
      <FieldMessage>{meta.touched && typeof meta.error === "string" ? meta.error : null}</FieldMessage>
      <div className="mt-1 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {[...modules].map(([module, items]) => (
          <fieldset key={module}>
            <legend className="mb-1 font-bold">{say(humanize(module))}</legend>
            {items.map((item) => <label key={item.key} className="flex items-start gap-2.5 py-1 text-sm has-disabled:text-ink-faint"><input type="checkbox" checked={field.value.includes(item.key)} disabled={!canGive(user.permissions, item.key)} onChange={() => toggle(item.key)} className="mt-0.5 size-4.5 shrink-0 accent-brand" />{say(item.description)}</label>)}
          </fieldset>
        ))}
      </div>
    </div>
  );
}
