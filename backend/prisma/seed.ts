// DEMO DATA ONLY. Every person here is invented. Refuses to run in production.
import { hashPassword, sha256 } from "../src/common/crypto.js";
import { Decimal } from "../src/common/money.js";
import { addDays, toUtc, today } from "../src/common/time.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/database/prisma.js";
import type { AppointmentStatus, PaymentMethod, Specialty } from "../src/generated/prisma/enums.js";
import { calculateTotals, settle, toLine } from "../src/modules/billing/invoice-math.js";
import { createOrganization } from "../src/modules/platform/create-organization.js";
import { addFeatures } from "./seed-features.js";
import { addOwner } from "./seed-owner.js";
import { addWorkflows } from "./seed-workflows.js";

const SLUG = "demo-harbor-clinics";
const TIMEZONE = "Asia/Karachi";
const TAX_RATE = "5.00";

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

const { organization, roles } = await createOrganization({ name: "Harbor Clinics (Demo)", slug: SLUG, phone: "+92 21 0000 0000", whatsapp: "+92 300 0000000", email: "hello@demo.test", address: "Office 4, 12 Example Road", city: "Karachi", licenseNumber: "DEMO-LIC-001", taxNumber: "DEMO-NTN-001", timezone: TIMEZONE, currency: "PKR", taxRate: TAX_RATE, staffNeedTwoStep: false, privateMessages: false });
const organizationId = organization.id;

// ---------- Branches. All are equal, none is a head office ----------
const createLocation = (name: string, code: string, address: string, weekdays: number[], opensAt: number, closesAt: number) =>
  prisma.location.create({
    data: { organizationId, name, code, address, city: "Karachi", phone: "+92 21 0000 0000", whatsapp: "+92 300 0000000", email: `${code.toLowerCase()}@demo.test`, timezone: TIMEZONE, hours: { create: weekdays.map((weekday) => ({ weekday, opensAt, closesAt })) } },
  });
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const weekdaysOnly = [1, 2, 3, 4, 5, 6];
const clifton = await createLocation("Harbor Clifton", "CLIFTON", "12 Example Road", everyDay, 540, 1260);
const north = await createLocation("Harbor North", "NORTH", "48 Sample Avenue", weekdaysOnly, 540, 1080);
const garden = await createLocation("Harbor Garden", "GARDEN", "7 Placeholder Street", weekdaysOnly, 600, 1140);

// ---------- Staff ----------
const passwordHash = await hashPassword(password);
const createUser = (email: string, firstName: string, lastName: string, role: string, jobTitle: string, locationIds: string[]) =>
  prisma.user.create({
    data: {
      organizationId, email: `${email}@demo.test`, passwordHash, firstName, lastName, phone: "+92 300 0000000", roles: { create: { roleId: roles[role] as string } },
      locations: { create: locationIds.map((locationId) => ({ locationId })) }, staffProfile: { create: { jobTitle, joinedOn: new Date("2024-01-15T00:00:00Z") } },
    },
  });
const all = [clifton.id, north.id, garden.id];
await createUser("admin", "Ayesha", "Siddiqui", "Super Admin", "System administrator", all);
await createUser("owner", "Kamran", "Yousuf", "Clinic Owner", "Founder", all);
await createUser("manager", "Nadia", "Rahim", "Clinic Manager", "Branch manager", [clifton.id, north.id]);
const receptionist = await createUser("reception", "Hina", "Aslam", "Receptionist", "Front desk", [clifton.id]);
await createUser("northdesk", "Usman", "Tariq", "Receptionist", "Front desk", [north.id]);
const nurse = await createUser("nurse", "Sana", "Iqbal", "Nurse / Clinical Assistant", "Nurse", [clifton.id]);
const cashier = await createUser("billing", "Farhan", "Malik", "Billing Staff", "Accounts officer", all);

type Shift = { locationId: string; weekdays: number[]; startsAt: number; endsAt: number };
const createDoctor = async (email: string, firstName: string, lastName: string, specialty: Specialty, qualifications: string, fee: string, shifts: Shift[]) => {
  const user = await createUser(email, firstName, lastName, "Doctor", "Consultant", [...new Set(shifts.map((shift) => shift.locationId))]);
  return prisma.doctor.create({
    data: {
      organizationId, userId: user.id, specialty, qualifications, licenseNumber: `DEMO-${1000 + email.length}`, consultationFee: fee,
      schedules: { create: shifts.flatMap(({ weekdays, ...shift }) => weekdays.map((weekday) => ({ ...shift, weekday }))) },
    },
  });
};
const doctors = [
  { record: await createDoctor("doctor", "Bilal", "Ahmed", "GENERAL", "MBBS, FCPS", "2500.00", [{ locationId: clifton.id, weekdays: everyDay, startsAt: 540, endsAt: 1020 }]), locationId: clifton.id, weekdays: everyDay, from: 540, slots: 16 },
  { record: await createDoctor("dentist", "Mehreen", "Shah", "DENTAL", "BDS, FCPS", "3000.00", [{ locationId: clifton.id, weekdays: everyDay, startsAt: 600, endsAt: 1140 }]), locationId: clifton.id, weekdays: everyDay, from: 600, slots: 18 },
  { record: await createDoctor("skin", "Omar", "Farooq", "DERMATOLOGY", "MBBS, Diploma in Dermatology", "3500.00", [{ locationId: north.id, weekdays: weekdaysOnly, startsAt: 540, endsAt: 1020 }]), locationId: north.id, weekdays: weekdaysOnly, from: 540, slots: 16 },
  { record: await createDoctor("physio", "Zara", "Hussain", "PHYSIOTHERAPY", "DPT", "2000.00", [{ locationId: garden.id, weekdays: weekdaysOnly, startsAt: 600, endsAt: 1080 }]), locationId: garden.id, weekdays: weekdaysOnly, from: 600, slots: 16 },
];

// ---------- Services ----------
const serviceRows = [["CLEAN", "Dental cleaning", "4500.00"], ["FILL", "Tooth filling", "6000.00"], ["XRAY", "X-ray", "1800.00"], ["PEEL", "Chemical peel", "8500.00"], ["PHYS", "Physiotherapy session", "2800.00"], ["ECG", "ECG", "1500.00"], ["CBC", "Complete blood count", "950.00"], ["DRESS", "Wound dressing", "700.00"]] as const;
const services: Awaited<ReturnType<typeof prisma.serviceItem.create>>[] = [];
for (const [code, name, price] of serviceRows) services.push(await prisma.serviceItem.create({ data: { organizationId, code, name, price } }));

// ---------- Patients ----------
const women = ["Amna", "Fatima", "Zainab", "Maryam", "Rabia", "Saima", "Noor", "Iqra", "Hafsa", "Mahnoor"];
const men = ["Ali", "Hamza", "Ahsan", "Danish", "Faisal", "Imran", "Junaid", "Kashif", "Saad", "Waleed"];
const surnames = ["Khan", "Qureshi", "Baig", "Butt", "Chaudhry", "Mirza", "Sheikh", "Javed", "Abbasi", "Raza", "Nawaz"];
const patients = [];
for (let index = 0; index < 48; index += 1) {
  const isWoman = index % 2 === 0;
  const firstName = (isWoman ? women : men)[Math.floor(index / 2) % 10] as string;
  const lastName = surnames[(index * 3) % surnames.length] as string;
  const phone = `+92 300 000${String(1000 + index)}`;
  const born = `${1950 + Math.floor(random() * 65)}-${String(1 + Math.floor(random() * 12)).padStart(2, "0")}-${String(1 + Math.floor(random() * 28)).padStart(2, "0")}`;
  patients.push(await prisma.patient.create({
    data: {
      organizationId, locationId: ([clifton, clifton, north, garden][index % 4] as typeof clifton).id, patientNumber: `P-${String(index + 1).padStart(6, "0")}`,
      identityKey: sha256([firstName, lastName, born, phone.replace(/\D/g, "")].join("|").toLowerCase()), firstName, lastName, phone, dateOfBirth: new Date(`${born}T00:00:00Z`),
      gender: isWoman ? "FEMALE" : "MALE", email: `patient${index + 1}@demo.test`, city: "Karachi", bloodGroup: pick(["A+", "B+", "O+", "AB+", "O-"]),
      emergencyName: `${pick(men)} ${lastName}`, emergencyPhone: "+92 300 0000000", emergencyRelation: "Family", createdAt: at(-Math.floor(random() * 60), 600 + index),
    },
  }));
}
for (const patient of patients.filter((_, index) => index % 5 === 0)) {
  await prisma.patientMedicalHistory.createMany({
    data: [{ patientId: patient.id, type: "ALLERGY", title: pick(["Penicillin", "Latex", "Ibuprofen"]), recordedById: nurse.id }, { patientId: patient.id, type: "CONDITION", title: pick(["Hypertension", "Type 2 diabetes", "Asthma"]), recordedById: nurse.id }],
  });
}

// ---------- Appointments, visits and invoices ----------
let invoiceCount = 0;
const createInvoice = async (appointment: { id: string; locationId: string; patientId: string }, doctor: (typeof doctors)[number], createdAt: Date): Promise<void> => {
  const lines = [toLine(null, "Consultation", 1, doctor.record.consultationFee)];
  if (random() > 0.4) { const service = pick(services); lines.push(toLine(service.id, service.name, 1, service.price)); }
  const totals = calculateTotals(lines, new Decimal(0), new Decimal(TAX_RATE));
  const share = random();
  const paid = share > 0.3 ? totals.total : share > 0.15 ? totals.total.dividedBy(2).toDecimalPlaces(2) : new Decimal(0);
  invoiceCount += 1;
  const invoice = await prisma.invoice.create({
    data: {
      organizationId, locationId: appointment.locationId, patientId: appointment.patientId, appointmentId: appointment.id, invoiceNumber: `INV-${String(invoiceCount).padStart(6, "0")}`,
      ...totals, ...settle(totals.total, paid), createdById: cashier.id, createdAt, items: { create: lines },
    },
  });
  if (paid.isZero()) return;
  await prisma.payment.create({ data: { organizationId, locationId: invoice.locationId, invoiceId: invoice.id, amount: paid, method: pick<PaymentMethod>(["CASH", "CARD", "BANK_TRANSFER"]), requestKey: crypto.randomUUID(), recordedById: cashier.id, createdAt } });
};

const COMPLAINTS: Record<Specialty, string[]> = { GENERAL: ["Fever and sore throat", "Persistent headache", "Blood pressure review"], DENTAL: ["Toothache", "Routine cleaning", "Broken filling"], DERMATOLOGY: ["Itchy rash", "Acne review", "Dry skin"], PHYSIOTHERAPY: ["Lower back pain", "Knee stiffness", "Shoulder pain"] };
const createVisit = async (appointment: { id: string; locationId: string; patientId: string; startsAt: Date }, doctor: (typeof doctors)[number], complaint: string): Promise<void> => {
  const encounter = await prisma.encounter.create({
    data: {
      organizationId, locationId: appointment.locationId, patientId: appointment.patientId, doctorId: doctor.record.id, appointmentId: appointment.id, specialty: doctor.record.specialty, status: "SIGNED",
      chiefComplaint: complaint, symptoms: "Symptoms started a few days ago.", notes: "Examined and advised. Demo record.", startedAt: appointment.startsAt, signedAt: appointment.startsAt, signedById: doctor.record.userId,
      vitals: { create: { systolic: 110 + Math.floor(random() * 30), diastolic: 70 + Math.floor(random() * 15), heartRate: 64 + Math.floor(random() * 25), temperatureC: "36.8", oxygenSaturation: 98, recordedById: nurse.id } },
      diagnoses: { create: { description: complaint, recordedById: doctor.record.userId } },
    },
  });
  if (random() < 0.5) return;
  await prisma.prescription.create({ data: { encounterId: encounter.id, patientId: appointment.patientId, doctorId: doctor.record.id, items: { create: { medicine: "Paracetamol", dosage: "500 mg", frequency: "Three times a day", durationDays: 5, instructions: "After food" } }, createdAt: appointment.startsAt } });
};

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
      const appointment = await prisma.appointment.create({
        data: {
          organizationId, locationId: doctor.locationId, patientId: patient.id, doctorId: doctor.record.id, type: pick(["CONSULTATION", "FOLLOW_UP", "CHECKUP"] as const), status, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60_000),
          reason: complaint, createdById: receptionist.id, checkedInAt: status === "COMPLETED" ? startsAt : null, completedAt: status === "COMPLETED" ? startsAt : null, cancelReason: status === "CANCELLED" ? "Patient asked to cancel" : null,
        },
      });
      if (status !== "COMPLETED") continue;
      await createVisit(appointment, doctor, complaint);
      await createInvoice(appointment, doctor, startsAt);
    }
  }
}
// ---------- Everything beside the visits ----------
await addFeatures({ organizationId, locations: { clifton, north, garden }, patients, doctors: doctors.map((doctor) => doctor.record), userId: nurse.id });
await prisma.numberSequence.createMany({ data: [{ organizationId, key: "lab", value: 2 }, { organizationId, key: "estimate", value: 1 }, { organizationId, key: "patient", value: patients.length }, { organizationId, key: "invoice", value: invoiceCount }] });

// ---------- Tasks ----------
const taskRows = [["Call patient about test results", "HIGH", 0], ["Order dental gloves", "NORMAL", 2], ["Confirm tomorrow's bookings", "URGENT", 0], ["Update insurance details", "LOW", 5]] as const;
for (const [title, priority, dueIn] of taskRows) {
  await prisma.task.create({ data: { organizationId, locationId: clifton.id, title, priority, dueAt: at(dueIn, 1020), assignedToId: pick([receptionist.id, nurse.id]), createdById: receptionist.id, patientId: title.includes("patient") ? patients[0]?.id : null } });
}
await addWorkflows(organizationId, TIMEZONE);
await addOwner(passwordHash, TIMEZONE);
console.log(`Demo data created: ${patients.length} patients, ${invoiceCount} invoices. The password of every account is SEED_PASSWORD in backend/.env.`);
console.log(`Clinic: ${env.WEB_ORIGIN} as admin@demo.test. Product owner: ${env.OWNER_ORIGIN} as caremint@demo.test`);
await prisma.$disconnect();
