import * as Yup from "yup";
import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict } from "../../common/errors.js";
import { pageFields } from "../../common/pagination.js";
import { DAY, dateOnly, toLocal } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import { MessageStatus } from "../../generated/prisma/enums.js";
import { choice, optionalId, optionalText, requiredDate, requiredId } from "../../validators/fields.js";
import { getActiveDoctor } from "../appointments/availability.operations.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { bookingAddress, formatWhen } from "../messages/appointment-messages.js";
import { messagePatient, recipientSelect } from "../messages/messages.operations.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { getActivePatient } from "../patients/patients.operations.js";

export const waitlistSchema = Yup.object({
  patientId: requiredId("Patient"), locationId: requiredId("Location"), doctorId: optionalId("Doctor"), fromDate: requiredDate("From date"),
  toDate: requiredDate("Until date").test("order", "Must not be before the first date", (value, context) => value >= (context.parent.fromDate ?? "")), note: optionalText("Note", 255),
});
export const placeSchema = Yup.object({ locationId: optionalId("Location") });
export const messageQuerySchema = Yup.object({ ...pageFields, patientId: optionalId("Patient"), appointmentId: optionalId("Appointment"), status: choice(MessageStatus, "Status") });

const person = { select: { id: true, firstName: true, lastName: true, patientNumber: true, phone: true } } as const;
const place = { select: { id: true, name: true } } as const;
const doctorName = { select: { id: true, user: { select: { firstName: true, lastName: true } } } } as const;

export const listWaitlist = (auth: AuthContext, locationId?: string | null) =>
  prisma.waitlistEntry.findMany({
    where: { organizationId: auth.organizationId, locationId: locationScope(auth, locationId), status: { in: ["WAITING", "OFFERED"] }, toDate: { gte: new Date(Date.now() - DAY) } },
    omit: { organizationId: true }, include: { patient: person, location: place, doctor: doctorName }, orderBy: { createdAt: "asc" }, take: 200,
  });

export const addToWaitlist = async (auth: AuthContext, input: Yup.InferType<typeof waitlistSchema>) => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, input.patientId);
  if (input.doctorId) await getActiveDoctor(auth, input.doctorId);
  const entry = await prisma.waitlistEntry.create({ data: { ...input, fromDate: dateOnly(input.fromDate) as Date, toDate: dateOnly(input.toDate) as Date, organizationId: auth.organizationId }, select: { id: true } });
  await writeAudit(prisma, auth, "waitlist.added", "Patient", input.patientId);
  return entry;
};

export const closeWaitlistEntry = async (auth: AuthContext, id: string, status: "BOOKED" | "CLOSED"): Promise<void> => {
  const changed = await prisma.waitlistEntry.updateMany({ where: { id, organizationId: auth.organizationId, locationId: locationScope(auth), status: { in: ["WAITING", "OFFERED"] } }, data: { status } });
  if (!changed.count) throw conflict("This entry is already closed. Please refresh.");
  await writeAudit(prisma, auth, "waitlist.closed", "WaitlistEntry", id, { status });
};

type FreedSlot = { organizationId: string; locationId: string; doctorId: string; startsAt: Date };

// Offers a freed time to the person who has waited longest for it.
export const offerFreedSlot = async (slot: FreedSlot): Promise<void> => {
  if (slot.startsAt <= new Date()) return;
  const location = await prisma.location.findUniqueOrThrow({ where: { id: slot.locationId }, select: { name: true, timezone: true, organization: { select: { name: true, slug: true, onlineBookingOn: true } } } });
  const day = dateOnly(toLocal(slot.startsAt, location.timezone).date) as Date;
  const next = await prisma.waitlistEntry.findFirst({
    where: { locationId: slot.locationId, status: "WAITING", fromDate: { lte: day }, toDate: { gte: day }, OR: [{ doctorId: null }, { doctorId: slot.doctorId }], patient: { archivedAt: null } },
    include: { patient: { select: recipientSelect } }, orderBy: { createdAt: "asc" },
  });
  if (!next) return;
  const claimed = await prisma.waitlistEntry.updateMany({ where: { id: next.id, status: "WAITING" }, data: { status: "OFFERED", offeredAt: new Date() } });
  if (!claimed.count) return;
  const { organization } = location;
  const action = organization.onlineBookingOn ? `Book it here: ${bookingAddress(organization.slug)}` : "Call us to book it.";
  await messagePatient(slot.organizationId, next.patient, { kind: "waitlist", subject: "A time is free", body: `Hello ${next.patient.firstName},\n\nA time is free on ${formatWhen(slot.startsAt, location.timezone)} at ${location.name}. It goes to the first person who books. ${action}\n\n${organization.name}` });
  for (const userId of await findRecipients(prisma, slot.organizationId, slot.locationId, "followups.manage", "")) {
    await createNotification(prisma, userId, "MESSAGE", "Waiting list", "A freed time was offered to the next person on the waiting list.", "/follow-ups");
  }
};

