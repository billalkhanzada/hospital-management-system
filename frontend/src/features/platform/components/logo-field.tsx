"use client";
import { useField, useFormikContext } from "formik";
import { useState } from "react";
import { FieldMessage } from "@/components/forms/fields";
import { FileUpload } from "@/components/ui/file-upload";
import { useText } from "@/i18n/use-text";

const MAX_BYTES = 1024 * 1024;

// Chooses a logo and keeps it in the form until the clinic is saved.
export function LogoField({ name, currentUrl }: { name: string; currentUrl?: string }) {
  const { say } = useText();
  const [{ value }] = useField<File | null>(name);
  const { setFieldValue, errors } = useFormikContext<Record<string, unknown>>();
  const [problem, setProblem] = useState<string>();
  const choose = (file: File): void => {
    const reason = !file.type.startsWith("image/") || file.size > MAX_BYTES ? "Choose a PNG or JPG picture up to 1 MB" : undefined;
    setProblem(reason);
    if (reason) return;
    void setFieldValue(name, file);
    // A data address needs no clean-up when the form closes.
    const reader = new FileReader();
    reader.onload = () => void setFieldValue("logoPreview", reader.result);
    reader.readAsDataURL(file);
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{say("Logo")}</p>
      <FileUpload label={value?.name ?? (currentUrl ? "Change the logo" : "Choose a logo")} hint="PNG or JPG, up to 1 MB" isUploading={false} onFile={choose} />
      <FieldMessage>{problem ?? (typeof errors.file === "string" ? errors.file : undefined)}</FieldMessage>
    </div>
  );
}
