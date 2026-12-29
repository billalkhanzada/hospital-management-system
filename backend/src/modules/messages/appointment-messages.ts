import { createAccessLink } from "../../common/access-links.js";
import { DAY } from "../../common/time.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { messagePatient, recipientSelect } from "./messages.operations.js";

// Formats a time for people at the clinic location.
export const formatWhen = (date: Date, timezone: string, language: "EN" | "UR" = "EN"): string =>
  new Intl.DateTimeFormat(language === "UR" ? "ur-PK" : "en", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(date);

type Kind = "confirmation" | "reminder" | "cancellation" | "moved";
const SUBJECTS: Record<Kind, [string, string]> = {
  confirmation: ["Appointment booked", "اپائنٹمنٹ بک ہو گئی"], reminder: ["Appointment reminder", "اپائنٹمنٹ کی یاد دہانی"], cancellation: ["Appointment cancelled", "اپائنٹمنٹ منسوخ ہو گئی"], moved: ["Appointment moved", "اپائنٹمنٹ کا وقت بدل گیا"],
};
const INTROS: Record<Kind, [string, string]> = {
  confirmation: ["Your appointment is booked", "آپ کی اپائنٹمنٹ بک ہو گئی ہے"], reminder: ["This is a reminder of your appointment", "یہ آپ کی اپائنٹمنٹ کی یاد دہانی ہے"],
  cancellation: ["Your appointment was cancelled", "آپ کی اپائنٹمنٹ منسوخ کر دی گئی ہے"], moved: ["Your appointment has a new time", "آپ کی اپائنٹمنٹ کا نیا وقت یہ ہے"],
};

// Tells a patient about one appointment, in their language.
export const messageAboutAppointment = async (id: string, kind: Kind): Promise<void> => {
  const item = await prisma.appointment.findUniqueOrThrow({
    where: { id },
    include: {
      patient: { select: { ...recipientSelect, language: true } }, doctor: { select: { user: { select: { firstName: true, lastName: true } } } }, location: { select: { name: true, address: true, timezone: true } },
      organization: { select: { name: true } },
    },
  });
  const { patient, location, organization } = item;
  const index = patient.language === "UR" ? 1 : 0;
  const say = (english: string, urdu: string): string => (index ? urdu : english);
  const doctor = `Dr. ${item.doctor.user.firstName} ${item.doctor.user.lastName}`;
  const when = formatWhen(item.startsAt, location.timezone, patient.language);
  const isActive = kind !== "cancellation";
  const link = isActive ? await createAccessLink(prisma, item.organizationId, "APPOINTMENT", id, Math.max(1, Math.ceil((item.endsAt.getTime() - Date.now()) / DAY) + 1)) : null;
  const lines = [
    say(`Hello ${patient.firstName},`, `السلام علیکم ${patient.firstName}،`),
    `${INTROS[kind][index]}: ${when}, ${doctor}, ${[location.name, location.address].filter(Boolean).join(", ")}.`,
    link && `${say("See or cancel it here", "یہاں دیکھیں یا منسوخ کریں")}: ${link}`,
    organization.name,
  ];
  // An older message that nobody sent yet would now be wrong.
  await prisma.message.updateMany({ where: { appointmentId: id, status: "TO_SEND" }, data: { status: "SKIPPED", error: "A newer message replaced this one." } });
  await messagePatient(item.organizationId, patient, { kind, appointmentId: id, subject: SUBJECTS[kind][index] as string, body: lines.filter(Boolean).join("\n\n") });
};

export const bookingAddress = (slug: string): string => `${env.WEB_ORIGIN}/c/${slug}`;
