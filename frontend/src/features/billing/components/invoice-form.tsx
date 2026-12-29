"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { FieldArray } from "formik";
import { Plus, X } from "@/components/ui/icons";
import { useRouter } from "next/navigation";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { KEYS } from "@/constants/query-keys";
import type { Appointment } from "@/features/appointments/types";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { fetchDoctors } from "@/features/doctors/service";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { useSave } from "@/hooks/use-save";
import { formatMoney, fullName } from "@/utils/format";
import { chosen, money, optional } from "@/utils/validation";
import { createInvoice, fetchServices } from "../service";

type Line = { serviceId: string; quantity: string };
const invoiceSchema = Yup.object({
  patientId: chosen("Patient"), locationId: chosen("Location"), discount: money("Discount"), notes: optional("Notes", 500),
  items: Yup.array().of(Yup.object({ serviceId: chosen("Service"), quantity: Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter a number").integer("Enter a whole number").min(1, "At least 1").max(999, "At most 999").required("Quantity is required") })),
  consultationDoctorId: Yup.string().test("something", "Choose a consultation or add a service", (value, context) => Boolean(value) || (context.parent.items as Line[]).length > 0),
});

export function InvoiceFormDialog({ appointment, onClose }: { appointment?: Appointment; onClose: () => void }) {
  const { say } = useText();
  const router = useRouter();
  const { can } = usePermissions();
  const { organization } = useCurrentUser();
  const { locationId, locations } = useActiveLocation();
  const { data: services = [] } = useQuery({ queryKey: [KEYS.services], queryFn: fetchServices });
  const { data: doctors } = useQuery({ queryKey: [KEYS.doctors, "options", "billing"], queryFn: () => fetchDoctors({ activeOnly: true, pageSize: 100 }), enabled: can("doctors.view") });
  const create = useSave({ save: createInvoice, refresh: [KEYS.invoices, KEYS.dashboard, KEYS.reports], success: "Invoice created", showError: false });
  const prices = new Map(services.map((service) => [service.id, Number(service.price)]));
  const fees = new Map(doctors?.items.map((doctor) => [doctor.id, Number(doctor.consultationFee)]));
  const initialValues = { patientId: appointment?.patient.id ?? "", locationId: appointment?.location.id ?? locationId ?? "", consultationDoctorId: appointment?.doctor.id ?? "", items: [] as Line[], discount: "0", dueOn: "", notes: "" };

  // A preview only. The API calculates the real total from stored prices.
  const estimate = (values: typeof initialValues): number => {
    const subtotal = (fees.get(values.consultationDoctorId) ?? 0) + values.items.reduce((sum, item) => sum + (prices.get(item.serviceId) ?? 0) * (Number(item.quantity) || 0), 0);
    return Math.max(0, subtotal - (Number(values.discount) || 0)) * (1 + Number(organization.taxRate) / 100);
  };
  const submit = async (values: typeof initialValues): Promise<void> => {
    const invoice = await create.mutateAsync({ ...values, appointmentId: appointment?.id, items: values.items.map((item) => ({ serviceId: item.serviceId, quantity: Number(item.quantity) })) });
    router.push(`/billing/${invoice.id}`);
  };
  return (
    <Modal title="New invoice" onClose={onClose} width="lg">
      <AppForm initialValues={initialValues} schema={invoiceSchema} onSubmit={submit}>
        {(form) => (
          <>
            <PatientPicker name="patientId" label="Patient" required initial={appointment?.patient} />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="locationId" label="Location" required placeholder="Choose a location" disabled={Boolean(appointment)} options={locations.map((item) => ({ value: item.id, label: item.name }))} />
              <SelectField name="consultationDoctorId" label="Consultation fee" placeholder="No consultation" options={(doctors?.items ?? []).map((doctor) => ({ value: doctor.id, label: `Dr. ${fullName(doctor)}, ${formatMoney(doctor.consultationFee, organization.currency)}` }))} />
            </div>
            <FieldArray name="items">
              {(list) => (
                <div className="space-y-3">
                  {form.values.items.map((_, index) => (
                    <div key={index} className="grid grid-cols-[1fr_5.5rem_2.5rem] items-start gap-2">
                      <SelectField name={`items.${index}.serviceId`} label="Service" required placeholder="Choose a service" options={services.filter((service) => service.isActive).map((service) => ({ value: service.id, label: `${service.name}, ${formatMoney(service.price, organization.currency)}` }))} />
                      <TextField name={`items.${index}.quantity`} label="Quantity" inputMode="numeric" /><Button variant="quiet" size="icon" className="mt-7" aria-label={`Remove service ${index + 1}`} onClick={() => list.remove(index)}><X className="size-4" aria-hidden /></Button>
                    </div>
                  ))}
                  <Button variant="secondary" size="sm" onClick={() => list.push({ serviceId: "", quantity: "1" })}><Plus className="size-4" aria-hidden /> Add service</Button>
                </div>
              )}
            </FieldArray>
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="discount" label={`Discount (${organization.currency})`} inputMode="decimal" disabled={!can("billing.discount")} hint={can("billing.discount") ? undefined : "Your role cannot give discounts"} /><TextField name="dueOn" label="Due date" type="date" /></div>
            <TextareaField name="notes" label="Notes on invoice" rows={2} />
            <p className="flex items-baseline justify-between border-t border-line pt-4"><span className="text-ink-soft">{say("Estimated total with")}{" "}{Number(organization.taxRate)}{say("% tax")}</span><strong className="text-xl">{formatMoney(estimate(form.values), organization.currency)}</strong></p>
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Create invoice</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
