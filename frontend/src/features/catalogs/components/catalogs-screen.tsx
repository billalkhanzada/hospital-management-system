"use client";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { SPECIALTY_LABELS } from "@/constants/labels";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatMoney, humanize } from "@/utils/format";
import { CATALOGS, type CatalogRow } from "../catalogs";
import { useCatalog } from "../hooks";
import { deleteCatalogItem, type CatalogKind, type FormTemplate } from "../service";
import { CatalogDialog } from "./catalog-dialog";
import { TranslationsDialog } from "./translations-dialog";

const KINDS = Object.keys(CATALOGS) as CatalogKind[];

// All lists the clinic keeps for itself, drawn from one description each.
export function CatalogsScreen() {
  const { say } = useText();
  const { can } = usePermissions();
  const kinds = KINDS.filter((kind) => can(CATALOGS[kind].view));
  const [kind, setKind] = useState<CatalogKind>(kinds.find((item) => CATALOGS[item].manage.some(can)) ?? kinds[0] ?? "form-templates");
  const catalog = CATALOGS[kind];
  const [editing, setEditing] = useState<CatalogRow | "new" | null>(null);
  const canManage = catalog.manage.some(can);
  return (
    <>
      <PageHeader title="Clinic lists" description={catalog.description} actions={canManage && <Button onClick={() => setEditing("new")}>{`New ${catalog.single}`}</Button>} />
      <label className="mb-4 block text-sm font-semibold sm:w-72">{say("List")}<Select value={kind} onChange={(event) => setKind(event.target.value as CatalogKind)} options={kinds.map((item) => ({ value: item, label: CATALOGS[item].label }))} className="mt-1.5 font-normal" /></label>
      <CatalogTable key={kind} kind={kind} canManage={canManage} onEdit={setEditing} />
      {editing && <CatalogDialog kind={kind} item={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CatalogTable({ kind, canManage, onEdit }: { kind: CatalogKind; canManage: boolean; onEdit: (row: CatalogRow) => void }) {
  const catalog = CATALOGS[kind];
  const { currency } = useCurrentUser().organization;
  const [search, setSearch] = useState("");
  const [removing, setRemoving] = useState<CatalogRow | null>(null);
  const [translating, setTranslating] = useState<FormTemplate | null>(null);
  const query = useCatalog(kind);
  const remove = useSave({ save: deleteCatalogItem, refresh: [KEYS.catalogs], success: "Deleted" });
  const nameOf = (row: CatalogRow): string => ("first" in row ? `${row.first} and ${row.second}` : kind.endsWith("-codes") && "code" in row ? `${row.code} ${row.name}` : row.name);
  const show = (row: CatalogRow, name: string): string => {
    const value = (row as Record<string, unknown>)[name];
    if (value === null || value === undefined) return name === "specialty" ? "Every specialty" : "-";
    if (Array.isArray(value)) return value.map((item: { medicine?: string }) => item.medicine).join(", ");
    if (name === "price") return formatMoney(String(value), currency);
    if (name === "specialty") return SPECIALTY_LABELS[value as keyof typeof SPECIALTY_LABELS];
    return name === "kind" || name === "severity" ? humanize(String(value)) : String(value);
  };
  const columns: Column<CatalogRow>[] = [
    ...catalog.columns.map(([label, name], index): Column<CatalogRow> => ({ label, hideLabelOnMobile: index === 0, render: (row) => <span className={index === 0 ? "font-semibold" : "line-clamp-2"}>{show(row, name)}</span> })),
    ...(catalog.canDelete ? [] : [{ label: "Status", render: (row: CatalogRow) => <Badge tone={"isActive" in row && row.isActive ? "good" : "neutral"}>{"isActive" in row && row.isActive ? "In use" : "Off"}</Badge> }]),
    ...(canManage ? [{ label: "Change", align: "right" as const, render: (row: CatalogRow) => <span className="inline-flex gap-1">{"fields" in row && <Button size="sm" variant="secondary" aria-label={`Languages of ${nameOf(row)}`} onClick={() => setTranslating(row)}>Languages</Button>}<Button size="sm" variant="secondary" aria-label={`Edit ${nameOf(row)}`} onClick={() => onEdit(row)}>Edit</Button>{catalog.canDelete && <Button size="sm" variant="quiet" aria-label={`Delete ${nameOf(row)}`} onClick={() => setRemoving(row)}>Delete</Button>}</span> }] : []),
  ];
  return (
    <>
      <SearchField label="Search this list" onSearch={setSearch} className="mb-4 sm:w-72" />
      <Panel flush>
        <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="This list is empty">Add the first entry to use it in the clinic.</EmptyState>}>
          {(rows) => <DataTable caption={catalog.label} rows={(rows as CatalogRow[]).filter((row) => nameOf(row).toLowerCase().includes(search.toLowerCase()))} columns={columns} rowKey={(row) => row.id} />}
        </QueryView>
      </Panel>
      {translating && <TranslationsDialog template={translating} onClose={() => setTranslating(null)} />}
      {removing && <ConfirmDialog title={`Delete ${nameOf(removing)}?`} confirmLabel="Delete" isDanger isLoading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate({ kind, id: removing.id }, { onSettled: () => setRemoving(null) })}>It leaves this list. Records already written keep their text.</ConfirmDialog>}
    </>
  );
}
