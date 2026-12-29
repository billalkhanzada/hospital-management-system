"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { useText } from "@/i18n/use-text";
import { formatDay } from "@/utils/format";
import { chosen, numberIn, required } from "@/utils/validation";
import { fetchPolicies, savePolicy } from "../service";

const policySchema = Yup.object({ insurerId: chosen("Insurance company"), policyNumber: required("Policy number", 60), coveragePercent: numberIn("Coverage", 1, 100, false).required("Coverage is required") });

// The insurance policies of one patient. The billing check reads them.
export function PoliciesPanel({ patientId, isArchived }: { patientId: string; isArchived: boolean }) {
  const { say } = useText();
  const { can } = usePermissions();
  const [isAdding, setIsAdding] = useState(false);
  const insurers = useActiveItems("insurers");
  const query = useQuery({ queryKey: [KEYS.policies, patientId], queryFn: () => fetchPolicies(patientId) });
  return (
    <Panel title="Insurance" actions={can("insurance.update") && !isArchived && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add or change policy</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No insurance recorded" />}>
        {(rows) => <ul className="space-y-3">{rows.map((row) => <li key={row.id}><p className="font-semibold">{row.insurer.name}</p><p className="text-sm text-ink-soft">{row.policyNumber}, {Number(row.coveragePercent)}% {say("covered")}{row.expiresOn && `, ${say("until")} ${formatDay(row.expiresOn)}`}</p></li>)}</ul>}
      </QueryView>
      {isAdding && (
        <FormDialog title="Insurance policy" width="sm" initialValues={{ insurerId: "", policyNumber: "", coveragePercent: "", expiresOn: "" }} schema={policySchema} save={(values) => savePolicy({ patientId, ...values })} refresh={[KEYS.policies, KEYS.billingChecks]} success="Insurance saved" submitLabel="Save policy" onClose={() => setIsAdding(false)}>
          {() => <><SelectField name="insurerId" label="Insurance company" required placeholder="Choose" options={insurers.map((item) => ({ value: item.id, label: item.name }))} hint="One policy per company. Saving again replaces it." /><TextField name="policyNumber" label="Policy number" required /><TextField name="coveragePercent" label="Covered percent" inputMode="decimal" required /><TextField name="expiresOn" label="Valid until" type="date" /></>}
        </FormDialog>
      )}
    </Panel>
  );
}
