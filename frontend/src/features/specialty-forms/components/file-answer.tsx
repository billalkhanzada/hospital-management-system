"use client";
import { useField } from "formik";
import { useState } from "react";
import { FieldMessage } from "@/components/forms/fields";
import { FileUpload } from "@/components/ui/file-upload";
import { useText } from "@/i18n/use-text";
import { toApiError } from "@/lib/api";

export type SaveFile = (key: string, file: File) => Promise<{ id: string }>;
type FileAnswerProps = { name: string; label: string; required: boolean; onFile: SaveFile; fileNames?: Record<string, string> };

// Uploads a photo or PDF for one question. The answer keeps only its id.
export function FileAnswer({ name, label, required, onFile, fileNames }: FileAnswerProps) {
  const { say } = useText();
  const [field, meta, helpers] = useField<string>(name);
  const [added, setAdded] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const fileName = added ?? fileNames?.[field.value];
  const upload = async (file: File): Promise<void> => {
    setIsUploading(true);
    setProblem(null);
    try {
      const { id } = await onFile(name.replace("answers.", ""), file);
      setAdded(file.name);
      await helpers.setValue(id);
    } catch (error) {
      setProblem(toApiError(error).message);
    }
    setIsUploading(false);
  };
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say(label)} {required && <span className="text-bad" aria-hidden>*</span>}</legend>
      <FileUpload label={fileName ? "Choose another file" : "Take a photo or choose a file"} isUploading={isUploading} onFile={(file) => void upload(file)} />
      {field.value && fileName && <p role="status" className="mt-1.5 text-sm break-all text-good">{say("Added:")} {fileName}</p>}
      <FieldMessage>{problem ?? (meta.touched ? meta.error : null)}</FieldMessage>
    </fieldset>
  );
}
