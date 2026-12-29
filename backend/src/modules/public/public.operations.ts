import { createReadStream } from "node:fs";
import { join, resolve } from "node:path";
import * as Yup from "yup";
import { openAccessLink } from "../../common/access-links.js";
import { systemAuth } from "../../common/auth-context.js";
import { appError, conflict, notFound } from "../../common/errors.js";
import { nextNumber } from "../../common/sequence.js";
import { addDays, dateOnly, dateRange, today } from "../../common/time.js";
import { env } from "../../config/env.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { AppointmentMode, Gender } from "../../generated/prisma/enums.js";
import { choice, optionalEmail, optionalText, requiredDate, requiredId, requiredInstant, requiredNumber, requiredPhone, requiredText } from "../../validators/fields.js";
import { cancelAppointment, createAppointment } from "../appointments/appointments.operations.js";
import { getAvailability } from "../appointments/availability.operations.js";
import { isClosed } from "../auth/session.operations.js";
import { videoLink } from "../messages/appointment-messages.js";
import { toIdentityKey } from "../patients/patients.operations.js";

const MAX_DAYS_AHEAD = 90;
const MAX_OPEN_BOOKINGS = 3;

export const slotsSchema = Yup.object({ doctorId: requiredId("Doctor"), locationId: requiredId("Location"), date: requiredDate("Date") });
export const bookingSchema = Yup.object({
  doctorId: requiredId("Doctor"), locationId: requiredId("Location"), startsAt: requiredInstant("Time"), mode: choice(AppointmentMode, "Visit type").default("IN_PERSON"), reason: optionalText("Reason", 255),
  firstName: requiredText("First name", 80), lastName: requiredText("Last name", 80), gender: choice(Gender, "Gender").required("Gender is required"), phone: requiredPhone, email: optionalEmail,
  dateOfBirth: requiredDate("Date of birth").test("past", "Date of birth must be in the past", (value) => !value || (value <= new Date().toISOString().slice(0, 10) && value >= "1900-01-01")),
});
export const feedbackSchema = Yup.object({ rating: requiredNumber("Rating", 1, 5).integer(), comment: optionalText("Comment", 1000) });

const findClinic = async (slug: string) => {
  const clinic = await prisma.organization.findUnique({ where: { slug } });
  if (!clinic || clinic.status === "SUSPENDED") throw notFound("Clinic");
  return clinic;
};

const isBookingOpen = (clinic: { onlineBookingOn: boolean; status: string; trialEndsAt: Date | null }): boolean => clinic.onlineBookingOn && !isClosed(clinic);

// Loads a clinic that accepts online bookings.
export const findBookableClinic = async (slug: string) => {
  const clinic = await findClinic(slug);
  if (!isBookingOpen(clinic)) throw conflict("Online booking is closed. Please call the clinic.");
  return clinic;
};

// Lists the doctors a visitor may book and where they work.
export const listOnlineDoctors = async (organizationId: string) => {
  const doctors = await prisma.doctor.findMany({
    where: { organizationId, acceptsOnline: true, user: { status: "ACTIVE" }, schedules: { some: { location: { isActive: true } } } }, orderBy: { user: { firstName: "asc" } },
    select: { id: true, specialty: true, qualifications: true, bio: true, consultationFee: true, user: { select: { firstName: true, lastName: true } }, schedules: { where: { location: { isActive: true } }, select: { locationId: true }, distinct: ["locationId"] } },
  });
  return doctors.map(({ user, schedules, ...doctor }) => ({ ...doctor, ...user, locationIds: schedules.map((shift) => shift.locationId) }));
};

export const getClinicPage = async (slug: string) => {
  const clinic = await findClinic(slug);
  const [locations, doctors] = await Promise.all([
    prisma.location.findMany({ where: { organizationId: clinic.id, isActive: true }, select: { id: true, name: true, address: true, city: true, phone: true, timezone: true, hours: { select: { weekday: true, opensAt: true, closesAt: true }, orderBy: { weekday: "asc" } } }, orderBy: { name: "asc" } }), listOnlineDoctors(clinic.id),
  ]);
  return {
    name: clinic.name, slug: clinic.slug, about: clinic.about, phone: clinic.phone, email: clinic.email, brandColor: clinic.brandColor, currency: clinic.currency, bookingNotice: clinic.bookingNotice, isBookingOpen: isBookingOpen(clinic),
    hasLogo: Boolean(clinic.logoStoredName), hasVideo: Boolean(clinic.videoBaseUrl), locations, doctors,
  };
};

export const openLogo = async (slug: string) => {
  const { logoStoredName } = await findClinic(slug);
  if (!logoStoredName) throw notFound("Logo");
  return { stream: createReadStream(join(resolve(env.UPLOAD_DIR), logoStoredName)), type: logoStoredName.endsWith(".png") ? "image/png" : "image/jpeg" };
};

type SlotQuery = Yup.InferType<typeof slotsSchema>;

// Lists free times for doctors who accept online bookings.
export const listSlots = async (clinic: { id: string; timezone: string }, query: SlotQuery) => {
  if (query.date > addDays(today(clinic.timezone), MAX_DAYS_AHEAD)) throw conflict(`Choose a date within ${MAX_DAYS_AHEAD} days.`);
  if (!(await prisma.doctor.count({ where: { id: query.doctorId, organizationId: clinic.id, acceptsOnline: true } }))) throw notFound("Doctor");
  const { slots, timezone, isWorkingDay } = await getAvailability(systemAuth(clinic.id, clinic.timezone), query.doctorId, { locationId: query.locationId, date: query.date });
  return { slots, timezone, isWorkingDay };
};

type Visit = { doctorId: string; locationId: string; startsAt: Date; mode: "IN_PERSON" | "VIDEO"; reason?: string | null };

// Accepts only a time that is shown as free, and returns the length of the visit.
const assertFree = async (clinic: { id: string; timezone: string }, visit: Visit): Promise<number | null> => {
  const location = await prisma.location.findFirst({ where: { id: visit.locationId, organizationId: clinic.id }, select: { timezone: true, slotMinutes: true } });
  if (!location) throw notFound("Location");
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: location.timezone }).format(visit.startsAt);
  const { slots } = await listSlots(clinic, { doctorId: visit.doctorId, locationId: visit.locationId, date });
  if (!slots.some((slot) => slot.getTime() === visit.startsAt.getTime())) throw conflict("This time was just taken. Please choose another one.", { startsAt: "Choose another time" });
  return location.slotMinutes;
};

// Books for a patient without a staff member.
export const bookOnline = async (clinic: { id: string; timezone: string }, patientId: string, visit: Visit, source: "ONLINE" | "PORTAL") => {
  const auth = systemAuth(clinic.id, clinic.timezone);
  const open = await prisma.appointment.count({ where: { patientId, status: "SCHEDULED", source: { not: "STAFF" }, startsAt: { gt: new Date() } } });
  if (open >= MAX_OPEN_BOOKINGS) throw conflict("You already have several online bookings. Please call the clinic to add another.");
  const minutes = await assertFree(clinic, visit);
  const { slotMinutes } = await prisma.organization.findUniqueOrThrow({ where: { id: clinic.id }, select: { slotMinutes: true } });
  const { doctorId, locationId, startsAt, mode, reason } = visit;
  return createAppointment(auth, { doctorId, locationId, startsAt, mode, reason, patientId, duration: minutes ?? slotMinutes, type: "CONSULTATION" }, source);
};

type BookingInput = Yup.InferType<typeof bookingSchema>;

// Finds the same person by name, birth date and phone, or registers a new patient.
const findOrCreatePatient = (clinic: { id: string }, input: BookingInput): Promise<string> =>
  inTransaction(async (tx) => {
    const { firstName, lastName, gender, phone, email, locationId, dateOfBirth } = input;
    const identityKey = toIdentityKey(input);
    // Locking the clinic row stops a double click from registering one person twice.
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${clinic.id} FOR UPDATE`;
    const known = await tx.patient.findFirst({ where: { organizationId: clinic.id, identityKey }, select: { id: true, archivedAt: true } });
    if (known?.archivedAt) throw conflict("This booking could not be completed online. Please call the clinic.");
    if (known) return known.id;
    const patientNumber = await nextNumber(tx, clinic.id, "patient");
    const patient = await tx.patient.create({ data: { organizationId: clinic.id, patientNumber, identityKey, firstName, lastName, gender, phone, email, locationId, dateOfBirth: dateOnly(dateOfBirth) as Date }, select: { id: true } });
    return patient.id;
  });

export const bookAsVisitor = async (slug: string, input: BookingInput): Promise<void> => {
  const clinic = await findBookableClinic(slug);
  if (!(await prisma.location.count({ where: { id: input.locationId, organizationId: clinic.id, isActive: true } }))) throw notFound("Location");
  // A time that is already gone must not leave a new patient behind.
  await assertFree(clinic, input);
  await bookOnline(clinic, await findOrCreatePatient(clinic, input), input, "ONLINE");
};

// Shows one appointment to the person who holds its private link.
export const openAppointment = async (token: string | undefined) => {
  const { referenceId } = await openAccessLink(prisma, "APPOINTMENT", token);
  const item = await prisma.appointment.findUniqueOrThrow({
    where: { id: referenceId },
    select: { status: true, startsAt: true, mode: true, videoRoom: true, patient: { select: { firstName: true } }, doctor: { select: { user: { select: { firstName: true, lastName: true } } } }, location: { select: { name: true, address: true, phone: true, timezone: true } }, organization: { select: { name: true, brandColor: true, videoBaseUrl: true } } },
  });
  const { videoRoom, organization, doctor, ...rest } = item;
  return { ...rest, doctor: doctor.user, clinic: { name: organization.name, brandColor: organization.brandColor }, videoLink: item.status === "SCHEDULED" || item.status === "CHECKED_IN" || item.status === "IN_PROGRESS" ? videoLink(organization.videoBaseUrl, videoRoom) : null };
};

export const cancelByLink = async (token: string | undefined): Promise<void> => {
  const { referenceId, organizationId } = await openAccessLink(prisma, "APPOINTMENT", token);
  await cancelAsPatient(organizationId, referenceId);
};

// Cancels a future appointment for the patient.
export const cancelAsPatient = async (organizationId: string, id: string): Promise<void> => {
  const { timezone } = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { timezone: true } });
  if (!(await prisma.appointment.count({ where: { id, organizationId, status: "SCHEDULED", startsAt: { gt: new Date() } } }))) throw conflict("This appointment can no longer be cancelled online. Please call the clinic.");
  await cancelAppointment(systemAuth(organizationId, timezone), id, "Cancelled online by the patient");
};

export const openFeedback = async (token: string | undefined) => {
  const { referenceId } = await openAccessLink(prisma, "FEEDBACK", token);
  const item = await prisma.appointment.findUniqueOrThrow({ where: { id: referenceId }, select: { feedback: { select: { rating: true } }, patient: { select: { firstName: true } }, organization: { select: { name: true, brandColor: true, reviewUrl: true } } } });
  return { clinic: item.organization, firstName: item.patient.firstName, isDone: Boolean(item.feedback) };
};

// Saves feedback once. Everyone gets the same review link, whatever they rated.
export const saveFeedback = async (token: string | undefined, input: Yup.InferType<typeof feedbackSchema>): Promise<void> => {
  const { referenceId, organizationId } = await openAccessLink(prisma, "FEEDBACK", token);
  const saved = await prisma.feedback.createMany({ data: { ...input, organizationId, appointmentId: referenceId }, skipDuplicates: true });
  if (!saved.count) throw conflict("You already sent feedback. Thank you.");
};

// Lists today's tokens for the waiting-room screen, without any names.
export const getDisplay = async (key: string | undefined) => {
  const location = key ? await prisma.location.findUnique({ where: { displayKey: key }, select: { id: true, name: true, timezone: true, organization: { select: { name: true, brandColor: true } } } }) : null;
  if (!location) throw appError(404, "SCREEN_INVALID", "This screen address is no longer valid. Create a new one in Locations.");
  const day = today(location.timezone);
  const rows = await prisma.appointment.findMany({
    where: { locationId: location.id, tokenNumber: { not: null }, checkedInAt: dateRange(day, day, location.timezone), status: { in: ["CHECKED_IN", "IN_PROGRESS"] } }, orderBy: { tokenNumber: "asc" },
    select: { tokenNumber: true, calledAt: true, status: true, doctor: { select: { user: { select: { firstName: true, lastName: true } } } } },
  });
  return { clinic: location.organization, location: location.name, timezone: location.timezone, tokens: rows.map(({ doctor, ...row }) => ({ ...row, doctor: `Dr. ${doctor.user.firstName} ${doctor.user.lastName}` })) };
};
