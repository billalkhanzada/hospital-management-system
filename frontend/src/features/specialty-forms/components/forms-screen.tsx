"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { SPECIALTY_LABELS } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { fetchForms, type SpecialtyForm } from "../service";
import { FormBuilder } from "./form-builder";

export function FormsScreen() {
  const { can } = usePermissions();
  const [editing, setEditing] = useState<SpecialtyForm | "new" | null>(null);
  const query = useQuery({ queryKey: [KEYS.forms], queryFn: fetchForms });
  const columns: Column<SpecialtyForm>[] = [
    { label: "Form", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{row.name}</span> }, { label: "Specialty", render: (row) => SPECIALTY_LABELS[row.specialty] }, { label: "Questions", render: (row) => row.fields.length }, { label: "Version", render: (row) => row.version },
    { label: "Status", render: (row) => <Badge tone={row.isActive ? "good" : "neutral"}>{row.isActive ? "In use" : "Off"}</Badge> },
    ...(can("forms.manage") ? [{ label: "Edit", align: "right" as const, render: (row: SpecialtyForm) => <Button size="sm" variant="secondary" aria-label={`Edit ${row.name}`} onClick={() => setEditing(row)}>Edit</Button> }] : []),
  ];
  return (
    <>
      <PageHeader title="Specialty forms" description="Questions doctors answer during a visit, by specialty." actions={can("forms.manage") && <Button onClick={() => setEditing("new")}>New form</Button>} />
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.length} empty={<EmptyState title="No forms yet" />}>{(data) => <DataTable caption="Specialty forms" rows={data} columns={columns} rowKey={(row) => row.id} />}</QueryView></Panel>
      {editing && <FormBuilder form={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
