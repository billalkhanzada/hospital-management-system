"use client";
import type { FormikProps, FormikValues } from "formik";
import type { ReactNode } from "react";
import type * as Yup from "yup";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { QueryName } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { AppForm } from "./app-form";
import { FormActions } from "./fields";

type FormDialogProps<T> = {
  title: string; initialValues: T; schema: Yup.Schema; save: (values: T) => Promise<unknown>; refresh: QueryName[]; success: string; submitLabel: string;
  width?: "sm" | "md" | "lg"; onClose: () => void; children: (form: FormikProps<T>) => ReactNode;
};

// A form in a dialog. It closes after the server has accepted the values.
export function FormDialog<T extends FormikValues>({ title, initialValues, schema, save, refresh, success, submitLabel, width, onClose, children }: FormDialogProps<T>) {
  const mutation = useSave({ save, refresh, success, showError: false });
  return (
    <Modal title={title} onClose={onClose} width={width}>
      <AppForm initialValues={initialValues} schema={schema} onSubmit={async (values: T) => { await mutation.mutateAsync(values); onClose(); }}>
        {(form) => <>{children(form)}<FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>{submitLabel}</Button></FormActions></>}
      </AppForm>
    </Modal>
  );
}
