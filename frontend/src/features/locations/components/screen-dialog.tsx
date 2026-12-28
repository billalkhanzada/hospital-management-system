"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { createScreenKey } from "../service";
import type { Location } from "../types";

// Creates the private address that a waiting room TV opens.
export function ScreenDialog({ location, onClose }: { location: Location; onClose: () => void }) {
  const { say } = useText();
  const [address, setAddress] = useState<string | null>(null);
  const create = useSave({ save: createScreenKey, refresh: [] });
  return (
    <Modal title={`Waiting room screen, ${location.name}`} onClose={onClose} width="sm">
      <p>{say("Open the address on the TV's browser. It shows token numbers only, never names.")}</p>
      {address ? <p dir="ltr" data-testid="screen-address" className="my-4 rounded-control bg-canvas px-3 py-2 text-sm break-all select-all">{address}</p> : <p className="my-4 text-sm text-ink-soft">{say("A new address stops the old one from working.")}</p>}
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>{address ? "Close" : "Go back"}</Button>{!address && <Button isLoading={create.isPending} onClick={() => create.mutate(location.id, { onSuccess: ({ key }) => setAddress(`${window.location.origin}/display#key=${key}`) })}>Create address</Button>}</div>
    </Modal>
  );
}
