"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, FormActions, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { formatMoney } from "@/utils/format";
import { money, required } from "@/utils/validation";
import { fetchServices, saveService } from "../service";
import type { Service } from "../types";

const serviceSchema = Yup.object({ name: required("Name", 150), code: Yup.string().trim().matches(/^[A-Za-z0-9-]{2,20}$/, "Use 2 to 20 letters, numbers or dashes").required("Code is required"), price: money("Price") });

export function ServicesScreen() {
  const { can } = usePermissions();
  const { currency } = useCurrentUser().organization;
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const query = useQuery({ queryKey: [KEYS.services], queryFn: fetchServices });
  const save = useSave({ save: saveService, refresh: [KEYS.services], success: "Service saved", showError: false });
  const current = editing === "new" ? undefined : (editing ?? undefined);
  const columns: Column<Service>[] = [
    { label: "Service", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{row.name}</span> }, { label: "Code", render: (row) => row.code }, { label: "Price", align: "right", render: (row) => formatMoney(row.price, currency) }, { label: "Status", render: (row) => <Badge tone={row.isActive ? "good" : "neutral"}>{row.isActive ? "Available" : "Off"}</Badge> },
    ...(can("services.manage") ? [{ label: "Edit", align: "right" as const, render: (row: Service) => <Button size="sm" variant="secondary" aria-label={`Edit ${row.name}`} onClick={() => setEditing(row)}>Edit</Button> }] : []),
  ];
  return (
    <>
      <PageHeader title="Services" description="Prices used on new invoices. Existing invoices never change." actions={can("services.manage") && <Button onClick={() => setEditing("new")}>New service</Button>} />
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.length} empty={<EmptyState title="No services yet">Add the services your clinic charges for.</EmptyState>}>{(data) => <DataTable caption="Services" rows={data} columns={columns} rowKey={(row) => row.id} />}</QueryView></Panel>
      {editing && (
        <Modal title={current ? "Edit service" : "New service"} onClose={() => setEditing(null)} width="sm">
          <AppForm initialValues={{ name: current?.name ?? "", code: current?.code ?? "", price: current ? Number(current.price).toFixed(2) : "", isActive: current?.isActive ?? true }} schema={serviceSchema} onSubmit={async (values) => { await save.mutateAsync({ id: current?.id, ...values }); setEditing(null); }}>
            {(form) => (
              <>
                <TextField name="name" label="Name" required /><div className="grid grid-cols-2 gap-4"><TextField name="code" label="Code" required /><TextField name="price" label={`Price (${currency})`} inputMode="decimal" required /></div><CheckboxField name="isActive" label="Available on new invoices" />
                <FormActions><Button variant="secondary" onClick={() => setEditing(null)}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save service</Button></FormActions>
              </>
            )}
          </AppForm>
        </Modal>
      )}
    </>
  );
}
