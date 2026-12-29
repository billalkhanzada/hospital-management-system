"use client";
import { useState, type ReactNode } from "react";
import { useText } from "@/i18n/use-text";
import { Button } from "./button";
import { controlClass } from "./control";
import { Modal } from "./modal";

type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  isDanger?: boolean;
  isLoading?: boolean;
  // When set, the person must give a reason.
  reasonLabel?: string;
  onConfirm: (reason: string) => void;
  onClose: () => void;
};

export function ConfirmDialog({ title, children, confirmLabel, isDanger, isLoading, reasonLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const { say, show } = useText();
  const [reason, setReason] = useState("");
  const [showError, setShowError] = useState(false);
  const confirm = (): void => {
    if (reasonLabel && !reason.trim()) return setShowError(true);
    onConfirm(reason.trim());
  };
  return (
    <Modal title={title} onClose={onClose} width="sm">
      <div className="text-ink-soft">{show(children)}</div>
      {reasonLabel && (
        <label className="mt-4 block text-sm font-semibold">
          {say(reasonLabel)} <span className="text-bad" aria-hidden>*</span>
          <textarea rows={2} maxLength={255} required value={reason} aria-invalid={showError && !reason.trim()} onChange={(event) => setReason(event.target.value)} className={`${controlClass} mt-1.5 py-2 font-normal`} />
          {showError && !reason.trim() && <span role="alert" className="mt-1 block text-[0.8125rem] font-normal text-bad">{say(`${reasonLabel} is required`)}</span>}
        </label>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Go back</Button>
        <Button variant={isDanger ? "danger" : "primary"} isLoading={isLoading} onClick={confirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
