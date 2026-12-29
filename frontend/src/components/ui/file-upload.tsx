"use client";
import { Upload } from "@/components/ui/icons";
import { useId, useState, type DragEvent } from "react";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

const TYPES = ["application/pdf", "image/png", "image/jpeg"];
const MAX_BYTES = 10 * 1024 * 1024;

type FileUploadProps = { label: string; isUploading: boolean; onFile: (file: File) => void; hint?: string };

// Accepts one PDF or image by click or drop. The API checks the content again.
export function FileUpload({ label, isUploading, onFile, hint = "PDF, PNG or JPG, up to 10 MB" }: FileUploadProps) {
  const id = useId();
  const { say } = useText();
  const [problem, setProblem] = useState<string | null>(null);
  const accept = (file: File | undefined): void => {
    if (!file) return;
    const reason = !TYPES.includes(file.type) ? "Choose a PDF, PNG or JPG file" : file.size > MAX_BYTES ? "Choose a file smaller than 10 MB" : null;
    setProblem(reason);
    if (!reason) onFile(file);
  };
  const drop = (event: DragEvent): void => { event.preventDefault(); if (!isUploading) accept(event.dataTransfer.files[0]); };
  return (
    <div>
      <label htmlFor={id} onDragOver={(event) => event.preventDefault()} onDrop={drop} className={cn("flex cursor-pointer flex-col items-center rounded-control border border-dashed border-line-strong px-4 py-6 text-center text-sm hover:bg-canvas has-focus-visible:outline-2 has-focus-visible:outline-brand", isUploading && "pointer-events-none opacity-60")}>
        <Upload className="mb-2 size-5 text-brand" aria-hidden /><span className="font-semibold">{say(isUploading ? "Uploading" : label)}</span><span className="text-ink-faint">{say(hint)}</span>
        <input id={id} type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={isUploading} onChange={(event) => { accept(event.target.files?.[0]); event.target.value = ""; }} className="sr-only" />
      </label>
      {problem && <p role="alert" className="mt-1.5 text-sm text-bad">{say(problem)}</p>}
    </div>
  );
}
