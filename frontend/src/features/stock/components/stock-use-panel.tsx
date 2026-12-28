"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useText } from "@/i18n/use-text";
import { formatDay, localDay } from "@/utils/format";
import { chosen, numberIn, optional } from "@/utils/validation";
import { fetchStock, fetchStockUse, recordStockUse } from "../service";

type StockUsePanelProps = { patientId: string; visit?: { id: string; locationId: string }; canAdd?: boolean };

// Injectables and supplies used for a patient, with lot and expiry date.
export function StockUsePanel({ patientId, visit, canAdd = false }: StockUsePanelProps) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const query = useQuery({ queryKey: [KEYS.stock, "use", patientId], queryFn: () => fetchStockUse(patientId) });
  return (
    <Panel title="Supplies used" actions={canAdd && visit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Record supplies</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.some((row) => !visit || row.encounterId === visit.id)} empty={<p className="text-ink-soft">{say("Nothing used.")}</p>}>
        {(rows) => <ul className="space-y-3">{rows.filter((row) => !visit || row.encounterId === visit.id).map((row) => <li key={row.id}><p className="font-semibold">{row.batch.item.name}, {Math.abs(row.quantity)} {row.batch.item.unit}</p><p className="text-sm text-ink-soft">{say("Lot")} {row.batch.lotNumber}{row.batch.expiresOn && `, ${say("expires")} ${formatDay(row.batch.expiresOn)}`}, {formatDay(row.createdAt)}{row.note && `, ${row.note}`}</p></li>)}</ul>}
      </QueryView>
      {isAdding && visit && <UseDialog visit={visit} onClose={() => setIsAdding(false)} />}
    </Panel>
  );
}

const usageSchema = Yup.object({ batchId: chosen("Lot"), quantity: numberIn("Quantity", 1, 100_000).required("Quantity is required"), note: optional("Note", 255) });

function UseDialog({ visit, onClose }: { visit: { id: string; locationId: string }; onClose: () => void }) {
  const { data = [] } = useQuery({ queryKey: [KEYS.stock, { locationId: visit.locationId }], queryFn: () => fetchStock({ locationId: visit.locationId }) });
  const today = localDay(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  const lots = data.flatMap((item) => item.batches.filter((lot) => lot.quantity > 0 && (!lot.expiresOn || lot.expiresOn.slice(0, 10) >= today)).map((lot) => ({ value: lot.id, label: `${item.name}, lot ${lot.lotNumber}, ${lot.quantity} left` })));
  return (
    <FormDialog title="Record supplies" width="sm" initialValues={{ batchId: "", quantity: "1", note: "" }} schema={usageSchema} save={(values) => recordStockUse({ encounterId: visit.id, ...values })} refresh={[KEYS.stock]} success="Supplies recorded" submitLabel="Save supplies" onClose={onClose}>
      {() => <><SelectField name="batchId" label="Item and lot" required placeholder="Choose" options={lots} /><TextField name="quantity" label="Quantity" inputMode="numeric" required /><TextField name="note" label="Note" placeholder="Forehead, 10 units" /></>}
    </FormDialog>
  );
}
