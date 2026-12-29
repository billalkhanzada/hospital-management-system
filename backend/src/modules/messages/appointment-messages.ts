import { createAccessLink } from "../../common/access-links.js";
import { DAY } from "../../common/time.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { messagePatient, recipientSelect } from "./messages.operations.js";

// Formats a time for people at the clinic location.
export const formatWhen = (date: Date, timezone: string): string => new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(date);

type Kind = "confirmation" | "reminder" | "cancellation" | "moved";
const SUBJECTS: Record<Kind, string> = { confirmation: "Appointment booked", reminder: "Appointment reminder", cancellation: "Appointment cancelled", moved: "Appointment moved" };
const INTROS: Record<Kind, string> = {
  confirmation: "Your appointment is booked", reminder: "This is a reminder of your appointment", cancellation: "Your appointment was cancelled", moved: "Your appointment has a new time",
};

// Tells a patient about one appointment.
export const messageAboutAppointment = async (id: string, kind: Kind): Promise<void> => {
  const item = await prisma.appointment.findUniqueOrThrow({
    where: { id },
    include: {
      patient: { select: recipientSelect }, doctor: { select: { user: { select: { firstName: true, lastName: true } } } }, location: { select: { name: true, address: true, timezone: true } },
      organization: { select: { name: true } },
    },
  });
  const { patient, location, organization } = item;
  const doctor = `Dr. ${item.doctor.user.firstName} ${item.doctor.user.lastName}`;
  const when = formatWhen(item.startsAt, location.timezone);
  const isActive = kind !== "cancellation";
  const link = isActive ? await createAccessLink(prisma, item.organizationId, "APPOINTMENT", id, Math.max(1, Math.ceil((item.endsAt.getTime() - Date.now()) / DAY) + 1)) : null;
  const lines = [
    `Hello ${patient.firstName},`,
    `${INTROS[kind]}: ${when}, ${doctor}, ${[location.name, location.address].filter(Boolean).join(", ")}.`,
    link && `See or cancel it here: ${link}`,
    organization.name,
  ];
  // An older message that nobody sent yet would now be wrong.
  await prisma.message.updateMany({ where: { appointmentId: id, status: "TO_SEND" }, data: { status: "SKIPPED", error: "A newer message replaced this one." } });
  await messagePatient(item.organizationId, patient, { kind, appointmentId: id, subject: SUBJECTS[kind], body: lines.filter(Boolean).join("\n\n") });
};

export const bookingAddress = (slug: string): string => `${env.WEB_ORIGIN}/c/${slug}`;
