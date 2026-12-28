"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { cancelPrescription } from "../service";

// Visible only to doctors who may write prescriptions.
export function CancelPrescriptionButton({ id }: { id: string }) {
  const { can } = usePermissions();
  const { doctorId } = useCurrentUser();
  const [isOpen, setIsOpen] = useState(false);
  const cancel = useSave({ save: cancelPrescription, refresh: [KEYS.prescriptions, KEYS.encounters], success: "Prescription cancelled" });
  if (!can("prescriptions.create") || !doctorId) return null;
  return (
    <>
      <Button size="sm" variant="quiet" className="mt-1 -ms-3 text-bad" onClick={() => setIsOpen(true)}>Cancel prescription</Button>
      {isOpen && <ConfirmDialog title="Cancel this prescription?" confirmLabel="Cancel prescription" isDanger reasonLabel="Reason" isLoading={cancel.isPending} onClose={() => setIsOpen(false)} onConfirm={(reason) => cancel.mutate({ id, reason }, { onSuccess: () => setIsOpen(false) })}>It stays in the record, marked as cancelled with your reason.</ConfirmDialog>}
    </>
  );
}
