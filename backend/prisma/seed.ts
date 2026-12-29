// DEMO DATA ONLY. Every person here is invented. Refuses to run in production.
import { systemAuth } from "../src/common/auth-context.js";
import { hashPassword, sha256 } from "../src/common/crypto.js";
import { addDays, dateOnly, toUtc, today } from "../src/common/time.js";
import { env } from "../src/config/env.js";
import { inTransaction, prisma } from "../src/database/prisma.js";
import type { AppointmentStatus, Specialty } from "../src/generated/prisma/enums.js";
import { checkVisit } from "../src/modules/billing-checks/check-visit.js";
import { createOrganization } from "../src/modules/platform/create-organization.js";
import { addWorkflows } from "./seed-workflows.js";

const SLUG = "demo-harbor-clinics";
const TIMEZONE = "America/New_York";

const password = process.env.SEED_PASSWORD;
if (env.isProduction) throw new Error("Demo data must not be added in production.");
if (!password) throw new Error("Set SEED_PASSWORD in backend/.env first.");
const existing = await prisma.organization.findUnique({ where: { slug: SLUG }, select: { id: true } });
if (existing) {
  // An older demo database only receives the examples it does not have yet.
  const isAdded = await addWorkflows(existing.id, TIMEZONE);
  console.log(isAdded ? "Demo data already existed. The missing examples were added." : "Demo data already exists. Nothing was changed.");
  process.exit(0);
}

// A fixed random sequence keeps the demo data the same on every machine.
let state = 7;
const random = (): number => (state = (state * 16807) % 2147483647) / 2147483647;
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
const day = today(TIMEZONE);
const at = (offset: number, minutes: number): Date => toUtc(addDays(day, offset), minutes, TIMEZONE);

const { organization, roles } = await createOrganization({ name: "Harbor Clinics (Demo)", slug: SLUG, timezone: TIMEZONE, staffNeedTwoStep: false, privateMessages: false });
const organizationId = organization.id;

// ---------- Locations ----------
const createLocation = (name: string, code: string, address: string, weekdays: number[], opensAt: number, closesAt: number) =>
  prisma.location.create({
    data: { organizationId, name, code, address, city: "Springfield", phone: "+1 555 010 0000", timezone: TIMEZONE, hours: { create: weekdays.map((weekday) => ({ weekday, opensAt, closesAt })) } },
  });
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const weekdaysOnly = [1, 2, 3, 4, 5, 6];
const central = await createLocation("Harbor Central", "CENTRAL", "12 Example Road", everyDay, 540, 1260);
const north = await createLocation("Harbor North", "NORTH", "48 Sample Avenue", weekdaysOnly, 540, 1080);
const garden = await createLocation("Harbor Garden", "GARDEN", "7 Placeholder Street", weekdaysOnly, 600, 1140);

// ---------- Staff ----------
const passwordHash = await hashPassword(password);
const createUser = (email: string, firstName: string, lastName: string, role: string, jobTitle: string, locationIds: string[]) =>
  prisma.user.create({
    data: {
      organizationId, email: `${email}@demo.test`, passwordHash, firstName, lastName, phone: "+1 555 010 0001", roles: { create: { roleId: roles[role] as string } },
      locations: { create: locationIds.map((locationId) => ({ locationId })) }, staffProfile: { create: { jobTitle, joinedOn: new Date("2024-01-15T00:00:00Z") } },
    },
  });
const all = [central.id, north.id, garden.id];
const admin = await createUser("admin", "Ayesha", "Siddiqui", "Group admin", "Practice administrator", all);
await createUser("manager", "Nadia", "Rahim", "Location manager", "Location manager", [central.id, north.id]);
const receptionist = await createUser("reception", "Hina", "Aslam", "Front desk", "Front desk", [central.id]);
await createUser("northdesk", "Usman", "Tariq", "Front desk", "Front desk", [north.id]);
const nurse = await createUser("nurse", "Sana", "Iqbal", "Clinical assistant", "Medical assistant", [central.id]);
await createUser("billing", "Farhan", "Malik", "Billing staff", "Billing specialist", all);

type Shift = { locationId: string; weekdays: number[]; startsAt: number; endsAt: number };
const createDoctor = async (email: string, firstName: string, lastName: string, specialty: Specialty, qualifications: string, shifts: Shift[]) => {
  const user = await createUser(email, firstName, lastName, "Provider", "Provider", [...new Set(shifts.map((shift) => shift.locationId))]);
  return prisma.doctor.create({
    data: {
      organizationId, userId: user.id, specialty, qualifications, licenseNumber: `DEMO-${1000 + email.length}`,
      schedules: { create: shifts.flatMap(({ weekdays, ...shift }) => weekdays.map((weekday) => ({ ...shift, weekday }))) },
    },
  });
};
const doctors = [
  { record: await createDoctor("doctor", "Bilal", "Ahmed", "GENERAL", "MD", [{ locationId: central.id, weekdays: everyDay, startsAt: 540, endsAt: 1020 }]), locationId: central.id, weekdays: everyDay, from: 540, slots: 16 },
  { record: await createDoctor("dentist", "Mehreen", "Shah", "DENTAL", "DDS", [{ locationId: central.id, weekdays: everyDay, startsAt: 600, endsAt: 1140 }]), locationId: central.id, weekdays: everyDay, from: 600, slots: 18 },
  { record: await createDoctor("skin", "Omar", "Farooq", "DERMATOLOGY", "MD, Dermatology", [{ locationId: north.id, weekdays: weekdaysOnly, startsAt: 540, endsAt: 1020 }]), locationId: north.id, weekdays: weekdaysOnly, from: 540, slots: 16 },
  { record: await createDoctor("physio", "Zara", "Hussain", "PHYSIOTHERAPY", "DPT", [{ locationId: garden.id, weekdays: weekdaysOnly, startsAt: 600, endsAt: 1080 }]), locationId: garden.id, weekdays: weekdaysOnly, from: 600, slots: 16 },
];

// ---------- Patients ----------
const women = ["Amna", "Fatima", "Zainab", "Maryam", "Rabia", "Saima", "Noor", "Iqra", "Hafsa", "Mahnoor"];
const men = ["Ali", "Hamza", "Ahsan", "Danish", "Faisal", "Imran", "Junaid", "Kashif", "Saad", "Waleed"];
const surnames = ["Khan", "Qureshi", "Baig", "Butt", "Chaudhry", "Mirza", "Sheikh", "Javed", "Abbasi", "Raza", "Nawaz"];
const patients = [];
for (let index = 0; index < 48; index += 1) {
  const isWoman = index % 2 === 0;
  const firstName = (isWoman ? women : men)[Math.floor(index / 2) % 10] as string;
  const lastName = surnames[(index * 3) % surnames.length] as string;
  const phone = `+1 555 010 ${String(1000 + index)}`;
  const born = `${1950 + Math.floor(random() * 65)}-${String(1 + Math.floor(random() * 12)).padStart(2, "0")}-${String(1 + Math.floor(random() * 28)).padStart(2, "0")}`;
  patients.push(await prisma.patient.create({
    data: {
      organizationId, locationId: ([central, central, north, garden][index % 4] as typeof central).id, patientNumber: `P-${String(index + 1).padStart(6, "0")}`,
      identityKey: sha256([firstName, lastName, born, phone.replace(/\D/g, "")].join("|").toLowerCase()), firstName, lastName, phone, dateOfBirth: new Date(`${born}T00:00:00Z`),
      gender: isWoman ? "FEMALE" : "MALE", email: `patient${index + 1}@demo.test`, city: "Springfield", bloodGroup: pick(["A+", "B+", "O+", "AB+", "O-"]),
      emergencyName: `${pick(men)} ${lastName}`, emergencyPhone: "+1 555 010 0001", emergencyRelation: "Family", createdAt: at(-Math.floor(random() * 60), 600 + index),
    },
  }));
}
for (const patient of patients.filter((_, index) => index % 5 === 0)) {
  await prisma.patientMedicalHistory.createMany({
    data: [{ patientId: patient.id, type: "ALLERGY", title: pick(["Penicillin", "Latex", "Ibuprofen"]), recordedById: nurse.id }, { patientId: patient.id, type: "CONDITION", title: pick(["Hypertension", "Type 2 diabetes", "Asthma"]), recordedById: nurse.id }],
  });
}

// ---------- Appointments and visits ----------
// Codes that only look real enough for the demo. A clinic loads its own licensed code lists.
const DIAGNOSES: Record<Specialty, readonly [string, string]> = { GENERAL: ["Z00.00", "General examination"], DENTAL: ["K02.9", "Dental caries"], DERMATOLOGY: ["L30.9", "Dermatitis"], PHYSIOTHERAPY: ["M54.50", "Low back pain"] };
const PROCEDURES: Record<Specialty, readonly [string, string]> = { GENERAL: ["DEMO1", "Office visit (demo code)"], DENTAL: ["DEMO2", "Dental procedure (demo code)"], DERMATOLOGY: ["DEMO3", "Skin procedure (demo code)"], PHYSIOTHERAPY: ["DEMO4", "Therapy session (demo code)"] };
await prisma.clinicalCode.createMany({ data: [...Object.values(DIAGNOSES).map(([code, name]) => ({ organizationId, kind: "DIAGNOSIS" as const, code, name })), ...Object.values(PROCEDURES).map(([code, name]) => ({ organizationId, kind: "PROCEDURE" as const, code, name }))] });
const COMPLAINTS: Record<Specialty, string[]> = { GENERAL: ["Fever and sore throat", "Persistent headache", "Blood pressure review"], DENTAL: ["Toothache", "Routine cleaning", "Broken filling"], DERMATOLOGY: ["Itchy rash", "Acne review", "Dry skin"], PHYSIOTHERAPY: ["Lower back pain", "Knee stiffness", "Shoulder pain"] };
const createVisit = async (appointment: { id: string; locationId: string; patientId: string; startsAt: Date }, doctor: (typeof doctors)[number], complaint: string): Promise<string> => {
  const { id } = await prisma.encounter.create({
    data: {
      organizationId, locationId: appointment.locationId, patientId: appointment.patientId, doctorId: doctor.record.id, appointmentId: appointment.id, specialty: doctor.record.specialty, status: "SIGNED",
      chiefComplaint: complaint, symptoms: "Symptoms started a few days ago.", notes: "Examined and advised. Demo record.", startedAt: appointment.startsAt, signedAt: appointment.startsAt, signedById: doctor.record.userId,
      vitals: { create: { systolic: 110 + Math.floor(random() * 30), diastolic: 70 + Math.floor(random() * 15), heartRate: 64 + Math.floor(random() * 25), temperatureC: "36.8", oxygenSaturation: 98, recordedById: nurse.id } },
      diagnoses: { create: { code: DIAGNOSES[doctor.record.specialty][0], description: complaint, recordedById: doctor.record.userId } },
      procedures: { create: { code: PROCEDURES[doctor.record.specialty][0], name: PROCEDURES[doctor.record.specialty][1], createdById: doctor.record.userId } },
    },
  });
  return id;
};

const visitTypes = await prisma.visitType.findMany({ where: { organizationId } });
const typeId = (name: string): string => visitTypes.find((type) => type.name === name)?.id as string;
const VISIT_TYPES = { CONSULTATION: typeId("Consultation"), FOLLOW_UP: typeId("Follow-up"), CHECKUP: typeId("Check-up") } as const;
const recentVisits: string[] = [];
const pastStatus = (): AppointmentStatus => { const roll = random(); return roll > 0.2 ? "COMPLETED" : roll > 0.1 ? "NO_SHOW" : "CANCELLED"; };
for (let offset = -30; offset <= 10; offset += 1) {
  const weekday = new Date(`${addDays(day, offset)}T00:00:00Z`).getUTCDay();
  for (const [doctorIndex, doctor] of doctors.entries()) {
    if (!doctor.weekdays.includes(weekday)) continue;
    // Every third slot is filled, which leaves room for new bookings.
    for (let slot = doctorIndex % 2; slot < doctor.slots; slot += offset > 0 ? 5 : 3) {
      const startsAt = at(offset, doctor.from + slot * 30);
      const patient = patients[Math.abs((offset + 30) * 11 + doctorIndex * 12 + slot) % patients.length] as (typeof patients)[number];
      const isPast = startsAt < new Date();
      const status = isPast ? pastStatus() : "SCHEDULED";
      const complaint = pick(COMPLAINTS[doctor.record.specialty]);
      const type = pick(["CONSULTATION", "FOLLOW_UP", "CHECKUP"] as const);
      const appointment = await prisma.appointment.create({
        data: {
          organizationId, locationId: doctor.locationId, patientId: patient.id, doctorId: doctor.record.id, type, visitTypeId: VISIT_TYPES[type], status, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60_000),
          reason: complaint, createdById: receptionist.id, checkedInAt: status === "COMPLETED" ? startsAt : null, completedAt: status === "COMPLETED" ? startsAt : null, cancelReason: status === "CANCELLED" ? "Patient asked to cancel" : null,
        },
      });
      if (status !== "COMPLETED") continue;
      const visitId = await createVisit(appointment, doctor, complaint);
      if (offset >= -7) recentVisits.push(visitId);
    }
  }
}
await prisma.numberSequence.create({ data: { organizationId, key: "patient", value: patients.length } });

// ---------- Settings, rooms, insurance and billing checks ----------
await prisma.organization.update({ where: { id: organizationId }, data: { onlineBookingOn: true, phone: "+1 555 010 0000", email: "hello@demo.test", address: "12 Example Road, Springfield", about: "A demo clinic group for family medicine, teeth, skin and physiotherapy.", bookingNotice: "Please come 10 minutes early." } });
await prisma.user.update({ where: { id: admin.id }, data: { isPlatformAdmin: true } });
await prisma.room.createMany({ data: [central, north, garden].flatMap(({ id: locationId }) => ["Room 1", "Room 2"].map((name) => ({ organizationId, locationId, name }))) });
const insurer = await prisma.insurer.create({ data: { organizationId, name: "Demo Health Plan", phone: "+1 555 010 0002" } });
// Every fourth patient has no insurance, so the billing check has something to show.
await prisma.insurancePolicy.createMany({ data: patients.filter((_, index) => index % 4 !== 3).map((patient, index) => ({ patientId: patient.id, insurerId: insurer.id, policyNumber: `DEMO-${100_000 + index}`, coveragePercent: 80, expiresOn: dateOnly(addDays(day, 200)) })) });
await prisma.waitlistEntry.create({ data: { organizationId, locationId: central.id, patientId: patients[1]?.id as string, doctorId: doctors[0]?.record.id, fromDate: dateOnly(addDays(day, 40)) as Date, toDate: dateOnly(addDays(day, 50)) as Date, note: "Prefers mornings" } });
const system = systemAuth(organizationId, TIMEZONE);
for (const visitId of recentVisits) await inTransaction((tx) => checkVisit(tx, system, visitId));

// ---------- Tasks ----------
const taskRows = [["Call patient about test results", "HIGH", 0], ["Call the lab about a late result", "NORMAL", 2], ["Confirm tomorrow's bookings", "URGENT", 0], ["Update insurance details", "LOW", 5]] as const;
for (const [title, priority, dueIn] of taskRows) {
  await prisma.task.create({ data: { organizationId, locationId: central.id, title, priority, dueAt: at(dueIn, 1020), assignedToId: pick([receptionist.id, nurse.id]), createdById: receptionist.id, patientId: title.includes("patient") ? patients[0]?.id : null } });
}
await addWorkflows(organizationId, TIMEZONE);
console.log(`Demo data created: ${patients.length} patients. Sign in as admin@demo.test with SEED_PASSWORD from backend/.env`);
await prisma.$disconnect();
