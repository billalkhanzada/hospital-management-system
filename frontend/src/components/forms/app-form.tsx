"use client";
import { Form, Formik, setIn, type FormikErrors, type FormikHelpers, type FormikProps, type FormikValues } from "formik";
import type { ReactNode } from "react";
import type { ISchema } from "yup";
import { useText } from "@/i18n/use-text";
import { toApiError } from "@/lib/api";
import { cn } from "@/utils/cn";

type AppFormProps<T extends FormikValues> = {
  initialValues: T;
  schema: ISchema<unknown>;
  onSubmit: (values: T, helpers: FormikHelpers<T>) => Promise<unknown>;
  children: (form: FormikProps<T>) => ReactNode;
  className?: string;
};

// Runs every form the same way: live validation, server errors beside fields, one summary line.
export function AppForm<T extends FormikValues>({ initialValues, schema, onSubmit, children, className }: AppFormProps<T>) {
  const { say } = useText();
  const submit = async (values: T, helpers: FormikHelpers<T>): Promise<void> => {
    helpers.setStatus(undefined);
    try {
      await onSubmit(values, helpers);
    } catch (error) {
      const { message, fields } = toApiError(error);
      const errors = Object.entries(fields ?? {}).reduce<FormikErrors<T>>((all, [path, text]) => setIn(all, path, text) as FormikErrors<T>, {});
      helpers.setErrors(errors);
      helpers.setStatus(message);
    }
  };
  return (
    <Formik initialValues={initialValues} validationSchema={schema} validateOnChange validateOnBlur onSubmit={submit}>
      {(form) => (
        <Form noValidate className={cn("space-y-4", className)}>
          {typeof form.status === "string" && <p role="alert" className="rounded-control bg-bad-tint px-3.5 py-2.5 text-sm text-bad">{say(form.status)}</p>}
          {children(form)}
        </Form>
      )}
    </Formik>
  );
}
