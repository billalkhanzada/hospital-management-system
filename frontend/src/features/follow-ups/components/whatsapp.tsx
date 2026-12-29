"use client";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "@/components/ui/icons";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField } from "@/components/forms/fields";
import { Button, ButtonAnchor } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { KEYS } from "@/constants/query-keys";
import type { Appointment } from "@/features/appointments/types";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";
import { required } from "@/utils/validation";
import { toWhatsappNumber, whatsappUrl } from "@/utils/whatsapp";
import { fetchMessages, markMessageSent } from "../service";

type WhatsappLinkProps = { phone: string; text: string; messageId?: string | null; size?: "sm" | "md"; variant?: "primary" | "secondary"; label?: string; name?: string; onOpened?: () => void };

// Opens WhatsApp with this patient's number and message. Staff press send there themselves.
export function WhatsappLink({ phone, text, messageId, size = "md", variant, label = "Send on WhatsApp", name, onOpened }: WhatsappLinkProps) {
  const { say } = useText();
  const number = toWhatsappNumber(phone, useCurrentUser().organization.phoneCode);
  const mark = useSave({ save: markMessageSent, refresh: [KEYS.followUps] });
  if (!number) return <span className="text-sm text-bad">{say("This phone number does not work with WhatsApp.")}</span>;
  const open = (): void => {
    if (messageId) mark.mutate(messageId);
    onOpened?.();
  };
  return <ButtonAnchor href={whatsappUrl(number, text)} size={size} variant={variant} aria-label={name} onClick={open}><MessageCircle className="size-4" aria-hidden /> {label}</ButtonAnchor>;
}

type DialogProps = { patient: { firstName: string; lastName: string; phone: string }; text: string; messageId?: string; onClose: () => void };

// Lets staff read and change the message before WhatsApp opens.
export function WhatsappDialog({ patient, text, messageId, onClose }: DialogProps) {
  const { say } = useText();
  return (
    <Modal title="Send on WhatsApp" onClose={onClose} width="sm">
      <p className="mb-4"><span className="font-semibold">{fullName(patient)}</span>, <span dir="ltr">{patient.phone}</span></p>
      <AppForm initialValues={{ text }} schema={Yup.object({ text: required("Message", 2000) })} onSubmit={() => Promise.resolve()}>
        {(form) => (
          <>
            <TextareaField name="text" label="Message" required rows={7} />
            <p className="text-sm text-ink-soft">{say("WhatsApp opens with this message. Press send there.")}</p>
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button>{form.values.text.trim() && <WhatsappLink phone={patient.phone} text={form.values.text} messageId={messageId} label="Open WhatsApp" onOpened={onClose} />}</FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}

// Uses the message that already waits for this appointment, or writes a short one.
export function AppointmentWhatsapp({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const { can } = usePermissions();
  const { organization } = useCurrentUser();
  const canSeeMessages = can("followups.manage");
  const params = { appointmentId: appointment.id, status: "TO_SEND", pageSize: 1 };
  const query = useQuery({ queryKey: [KEYS.followUps, "messages", params], queryFn: () => fetchMessages(params), enabled: canSeeMessages, staleTime: 0 });
  if (canSeeMessages && query.isFetching) return null;
  const waiting = query.data?.items[0];
  const { patient, doctor, location } = appointment;
  const text = `Hello ${patient.firstName},\nyour appointment at ${organization.name} is on ${formatDateTime(appointment.startsAt, location.timezone)} with Dr. ${fullName(doctor)}, ${location.name}.`;
  return <WhatsappDialog patient={patient} text={waiting?.body ?? text} messageId={waiting?.id} onClose={onClose} />;
}
