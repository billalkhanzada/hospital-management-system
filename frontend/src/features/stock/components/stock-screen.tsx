"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { useText } from "@/i18n/use-text";
import { formatDateTime, formatDay, formatMoney, humanize, localDay } from "@/utils/format";
import { chosen, money, numberIn, required } from "@/utils/validation";
import { adjustLot, fetchMovements, fetchStock, receiveStock, type Lot, type StockRow } from "../service";

const FILTERS = { low: "Low stock", expiring: "Expired or expiring" };

export function StockScreen() {
  const { can } = usePermissions();
  const { locationId } = useActiveLocation();
  const [filter, setFilter] = useState("");
  const [isReceiving, setIsReceiving] = useState(false);
  const query = useQuery({ queryKey: [KEYS.stock, { locationId }], queryFn: () => fetchStock({ locationId }) });
  const matches = (row: StockRow): boolean => (filter === "low" ? row.isLow : filter === "expiring" ? row.hasExpired || row.expiresSoon : row.isActive || row.inStock > 0);
  return (
    <>
      <PageHeader title="Stock" description="Clinic supplies by lot and expiry date. Add new items in Clinic lists." actions={can("inventory.manage") && <Button onClick={() => setIsReceiving(true)}>Receive stock</Button>} />
      <Select aria-label="Show" value={filter} onChange={(event) => setFilter(event.target.value)} options={Object.entries(FILTERS).map(([value, label]) => ({ value, label }))} placeholder="Everything" className="mb-4 sm:w-56" />
      <QueryView query={query}>
        {(rows) => { const shown = rows.filter(matches); return shown.length ? <div className="space-y-4">{shown.map((row) => <StockCard key={row.id} item={row} />)}</div> : <Panel flush><EmptyState title="Nothing to show here" /></Panel>; }}
      </QueryView>
      {isReceiving && <ReceiveDialog onClose={() => setIsReceiving(false)} />}
    </>
  );
}

function StockCard({ item }: { item: StockRow }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { currency, timezone } = useCurrentUser().organization;
  const [open, setOpen] = useState<{ lot: Lot; view: "adjust" | "history" } | null>(null);
  const today = localDay(new Date(), timezone);
  const columns: Column<Lot>[] = [
    { label: "Lot", hideLabelOnMobile: true, render: (lot) => <span className="font-semibold">{lot.lotNumber}</span> }, { label: "Location", render: (lot) => lot.location.name },
    { label: "Expires", render: (lot) => (lot.expiresOn ? <span className={lot.expiresOn.slice(0, 10) < today ? "font-semibold text-bad" : ""}>{formatDay(lot.expiresOn)}{lot.expiresOn.slice(0, 10) < today && `, ${say("expired")}`}</span> : "-") },
    { label: "Left", align: "right", render: (lot) => lot.quantity }, { label: "Unit cost", align: "right", render: (lot) => formatMoney(lot.unitCost, currency) },
    { label: "Change", align: "right", render: (lot) => <span className="inline-flex gap-1"><Button size="sm" variant="quiet" aria-label={`History of lot ${lot.lotNumber}`} onClick={() => setOpen({ lot, view: "history" })}>History</Button>{can("inventory.manage") && <Button size="sm" variant="secondary" aria-label={`Correct lot ${lot.lotNumber}`} onClick={() => setOpen({ lot, view: "adjust" })}>Correct</Button>}</span> },
  ];
  const badges = <span className="flex flex-wrap items-center gap-2 text-sm">{item.isLow && <Badge tone="warn">Low stock</Badge>}{item.hasExpired && <Badge tone="bad">Expired lot</Badge>}{item.expiresSoon && <Badge tone="warn">Expires soon</Badge>}<strong>{item.inStock} {item.unit}</strong></span>;
  return (
    <Panel title={item.name} actions={badges} flush>
      {item.batches.length ? <DataTable caption={item.name} rows={item.batches} columns={columns} rowKey={(lot) => lot.id} /> : <p className="p-4 text-ink-soft">{say("Nothing in stock.")}</p>}
      {open?.view === "adjust" && <AdjustDialog lot={open.lot} onClose={() => setOpen(null)} />}
      {open?.view === "history" && <HistoryDialog lot={open.lot} timezone={timezone} onClose={() => setOpen(null)} />}
    </Panel>
  );
}

const receiveSchema = Yup.object({ itemId: chosen("Item"), locationId: chosen("Location"), lotNumber: required("Lot number", 60), quantity: numberIn("Quantity", 1, 1_000_000).required("Quantity is required"), unitCost: money("Unit cost") });

function ReceiveDialog({ onClose }: { onClose: () => void }) {
  const { locationId, locations } = useActiveLocation();
  const { currency } = useCurrentUser().organization;
  const items = useActiveItems("stock-items");
  return (
    <FormDialog title="Receive stock" initialValues={{ itemId: "", locationId: locationId ?? "", lotNumber: "", expiresOn: "", quantity: "", unitCost: "" }} schema={receiveSchema} save={receiveStock} refresh={[KEYS.stock]} success="Stock received" submitLabel="Receive stock" onClose={onClose}>
      {() => (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField name="itemId" label="Item" required placeholder="Choose an item" options={items.map((item) => ({ value: item.id, label: item.name }))} /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} />
          <TextField name="lotNumber" label="Lot number" required /><TextField name="expiresOn" label="Expiry date" type="date" /><TextField name="quantity" label="Quantity" inputMode="numeric" required /><TextField name="unitCost" label={`Unit cost (${currency})`} inputMode="decimal" required />
        </div>
      )}
    </FormDialog>
  );
}

const adjustSchema = Yup.object({ quantity: numberIn("Quantity", 0, 100_000).required("Counted quantity is required"), note: required("Reason", 255) });

function AdjustDialog({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  return (
    <FormDialog title={`Correct lot ${lot.lotNumber}`} width="sm" initialValues={{ quantity: String(lot.quantity), note: "" }} schema={adjustSchema} save={({ quantity, note }) => adjustLot({ id: lot.id, quantity: Number(quantity), note })} refresh={[KEYS.stock]} success="Stock corrected" submitLabel="Save correction" onClose={onClose}>
      {() => <><TextField name="quantity" label="Counted quantity" inputMode="numeric" required hint="How many are really on the shelf" /><TextField name="note" label="Reason" required /></>}
    </FormDialog>
  );
}

function HistoryDialog({ lot, timezone, onClose }: { lot: Lot; timezone: string; onClose: () => void }) {
  const query = useQuery({ queryKey: [KEYS.stock, lot.id], queryFn: () => fetchMovements(lot.id) });
  return <Modal title={`Lot ${lot.lotNumber}`} onClose={onClose}><QueryView query={query}>{(rows) => <ul className="space-y-3">{rows.map((row) => <li key={row.id} className="flex justify-between gap-4"><span><span className="font-semibold">{humanize(row.type)}</span><span className="block text-sm text-ink-soft">{formatDateTime(row.createdAt, timezone)}{row.note && `, ${row.note}`}</span></span><strong className="tabular-nums">{row.quantity > 0 && "+"}{row.quantity}</strong></li>)}</ul>}</QueryView></Modal>;
}
