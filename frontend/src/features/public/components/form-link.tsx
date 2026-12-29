"use client";
import { EmptyState } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { fetchLinkedForm, saveLinkedForm, sendLinkedForm, uploadToForm } from "../service";
import type { PublicForm } from "../types";
import { LinkPage } from "./link-page";
import { PatientFormFill } from "./patient-form-fill";

export function FormLinkScreen() {
  return <LinkPage kind="form" load={fetchLinkedForm} clinicOf={(data) => data.organization}>{(data, token) => <Fill form={data} token={token} />}</LinkPage>;
}

function Fill({ form, token }: { form: PublicForm; token: string }) {
  const send = useSave({ save: sendLinkedForm, refresh: [KEYS.public], showError: false });
  if (form.status === "COMPLETED") return <EmptyState title="Thank you, we have your form">You can close this page.</EmptyState>;
  return (
    <PatientFormFill form={form} hasTitle onSend={(input) => send.mutateAsync({ token, ...input })} onSave={(answers) => saveLinkedForm({ token, answers })} onFile={(key, file) => uploadToForm("/public/form/files", key, file, token)} />
  );
}
