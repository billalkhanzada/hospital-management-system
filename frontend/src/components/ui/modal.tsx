"use client";
import { X } from "@/components/ui/icons";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { Button } from "./button";

const WIDTHS = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl" } as const;
type ModalProps = { title: string; onClose: () => void; children: ReactNode; width?: keyof typeof WIDTHS };

// Uses the native dialog, which traps focus and closes with Escape. Render it only while open.
export function Modal({ title, onClose, children, width = "md" }: ModalProps) {
  const { say } = useText();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      className={cn("m-0 mt-auto max-h-[92dvh] w-full max-w-none animate-panel-in flex-col overflow-hidden rounded-t-panel bg-surface text-ink shadow-float open:flex sm:m-auto sm:rounded-panel", WIDTHS[width])}
    >
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-line py-3 pe-3 ps-5">
        <h2 id={titleId} className="text-lg font-bold">{say(title)}</h2>
        <Button variant="quiet" size="icon" onClick={onClose} aria-label="Close"><X className="size-5" aria-hidden /></Button>
      </header>
      <div className="overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}
