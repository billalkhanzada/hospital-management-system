// DEMO DATA ONLY. Adds one example of every step between booking and billing. Safe to run again.
import type { AuthContext } from "../src/common/auth-context.js";
import { systemAuth } from "../src/common/auth-context.js";
import { sha256 } from "../src/common/crypto.js";
import { nextNumber } from "../src/common/sequence.js";
import { addDays, dateOnly, today } from "../src/common/time.js";
import { inTransaction, prisma } from "../src/database/prisma.js";
import type { Specialty } from "../src/generated/prisma/enums.js";
import { checkVisit } from "../src/modules/billing-checks/check-visit.js";

type Person = { id: string; firstName: string; lastName: string };
type Context = { auth: AuthContext; organizationId: string; locationId: string; on: (offset: number) => Date; person: (email: string) => Person; patient: (number: number) => Person };

const nameOf = ({ firstName, lastName }: Person): string => `${firstName} ${lastName}`;
const hoursAgo = (hours: number): Date => new Date(Date.now() - hours * 3_600_000);
const CODES: Record<Specialty, readonly [string, string]> = { GENERAL: ["DEMO1", "Office visit (demo code)"], DENTAL: ["DEMO2", "Dental procedure (demo code)"], DERMATOLOGY: ["DEMO3", "Skin procedure (demo code)"], PHYSIOTHERAPY: ["DEMO4", "Therapy session (demo code)"] };

// Finds the demo people that the other examples belong to.
const loadContext = async (organizationId: string, timezone: string): Promise<Context> => {
  const select = { id: true, firstName: true, lastName: true, email: true } as const;
  const [users, patients, location] = await Promise.all([
    prisma.user.findMany({ where: { organizationId, email: { endsWith: "@demo.test" } }, select }), prisma.patient.findMany({ where: { organizationId, email: { startsWith: "patient", endsWith: "@demo.test" } }, select }),
    prisma.location.findFirstOrThrow({ where: { organizationId, code: "CENTRAL" }, select: { id: true } }),
  ]);
  const find = (list: (Person & { email: string | null })[], email: string): Person => {
    const found = list.find((item) => item.email === `${email}@demo.test`);
    if (!found) throw new Error(`The demo person ${email} is missing.`);
    return found;
  };
  const day = today(timezone);
  return { auth: systemAuth(organizationId, timezone), organizationId, locationId: location.id, on: (offset) => dateOnly(addDays(day, offset)) as Date, person: (email) => find(users, email), patient: (number) => find(patients, `patient${number}`) };
};

// Adds rooms, codes and insurance when an older demo database has none.
const addBasics = async ({ organizationId, on, patient }: Context): Promise<string> => {
  if (!(await prisma.room.count({ where: { organizationId } }))) {
    const locations = await prisma.location.findMany({ where: { organizationId }, select: { id: true } });
    await prisma.room.createMany({ data: locations.flatMap(({ id: locationId }) => ["Room 1", "Room 2"].map((name) => ({ organizationId, locationId, name }))) });
  }
  await prisma.clinicalCode.createMany({ skipDuplicates: true, data: Object.values(CODES).map(([code, name]) => ({ organizationId, kind: "PROCEDURE" as const, code, name })) });
  const insurer = (await prisma.insurer.findFirst({ where: { organizationId, name: { startsWith: "Demo Health" } } })) ?? (await prisma.insurer.create({ data: { organizationId, name: "Demo Health Plan" } }));
  // Every fourth patient stays without insurance, so the billing check has something to show.
  for (let number = 1; number <= 48; number += 1) {
    const patientId = patient(number).id;
    if (number % 4 === 0 || (await prisma.insurancePolicy.count({ where: { patientId } }))) continue;
    await prisma.insurancePolicy.create({ data: { patientId, insurerId: insurer.id, policyNumber: `DEMO-${200_000 + number}`, coveragePercent: 80, expiresOn: on(200) } });
  }
  return insurer.id;
};

const addForms = async ({ organizationId, person, patient }: Context): Promise<void> => {
  const template = await prisma.formTemplate.findFirst({ where: { organizationId, kind: "INTAKE", isActive: true }, orderBy: { createdAt: "asc" } });
  if (!template) return;
  const base = { organizationId, templateId: template.id, templateVersion: template.version, kind: template.kind, name: template.name, fields: template.fields ?? [], sentById: person("reception").id };
  const answers = { mainConcern: "Check-up and blood pressure", allergies: "None", hasInsurance: "No" };
  await prisma.patientForm.create({ data: { ...base, patientId: patient(2).id, createdAt: hoursAgo(20) } });
  await prisma.patientForm.create({ data: { ...base, patientId: patient(3).id, answers: { mainConcern: "Tooth pain on the left side" }, savedAt: hoursAgo(3), createdAt: hoursAgo(26) } });
  await prisma.patientForm.create({ data: { ...base, patientId: patient(5).id, answers, status: "COMPLETED", completedAt: hoursAgo(5), createdAt: hoursAgo(30) } });
  await prisma.patientForm.create({ data: { ...base, patientId: patient(6).id, answers, status: "NEEDS_CORRECTION", correctionNote: "Please add your current medicines.", createdAt: hoursAgo(48) } });
};

const addOrders = async ({ organizationId, locationId, on, person, patient }: Context): Promise<void> => {
  const doctor = person("doctor");
  const base = { organizationId, locationId, createdById: doctor.id, createdByName: nameOf(doctor) };
  await prisma.careOrder.createMany({
    data: [
      { ...base, patientId: patient(1).id, kind: "REFERRAL", title: "Heart specialist (demo)", sentTo: "Demo Heart Center", note: "Chest tightness on stairs.", status: "SENT", dueOn: on(7) },
      { ...base, patientId: patient(2).id, kind: "IMAGING", title: "Chest X-ray (demo)", sentTo: "Demo Imaging", status: "ORDERED", dueOn: on(-2) },
      { ...base, patientId: patient(5).id, kind: "LAB", title: "Fasting glucose (demo)", sentTo: "Demo Laboratory", status: "RESULT_RECEIVED", resultText: "Glucose: 118 mg/dL (70-99), high", dueOn: on(-1) },
      { ...base, patientId: patient(6).id, kind: "LAB", title: "Blood count (demo)", sentTo: "Demo Laboratory", status: "REVIEWED", resultText: "All values in range.", reviewedAt: hoursAgo(24), reviewedByName: nameOf(doctor) },
    ],
  });
};

const addAuthorizations = async ({ organizationId, locationId, on, person, patient }: Context, insurerId: string): Promise<void> => {
  const base = { organizationId, locationId, insurerId, createdById: person("billing").id };
  await prisma.authorization.createMany({
    data: [
      { ...base, patientId: patient(1).id, service: "Physiotherapy sessions", status: "APPROVED", number: "AUTH-DEMO-1", visitsApproved: 12, startsOn: on(-30), endsOn: on(10) },
      { ...base, patientId: patient(2).id, service: "MRI of the lower back", status: "SUBMITTED", startsOn: on(0), endsOn: on(60) },
      { ...base, patientId: patient(3).id, service: "Dental crown", status: "DRAFT", gaps: "The requested dates are missing." },
      { ...base, patientId: patient(5).id, service: "Skin laser treatment", status: "DENIED" },
    ],
  });
};

const addMessages = async ({ organizationId, locationId, on, person, patient }: Context): Promise<void> => {
  const desk = person("reception");
  const [first, second] = [patient(1), patient(5)];
  await prisma.secureMessage.create({ data: { organizationId, patientId: first.id, fromPatient: true, authorName: nameOf(first), text: "Can I bring my old test results to the visit?", readAt: hoursAgo(5), createdAt: hoursAgo(6) } });
  await prisma.secureMessage.create({ data: { organizationId, patientId: first.id, fromPatient: false, authorId: desk.id, authorName: nameOf(desk), text: "Yes, please bring them or upload them in the portal.", createdAt: hoursAgo(5) } });
  await prisma.secureMessage.create({ data: { organizationId, patientId: second.id, fromPatient: true, authorName: nameOf(second), text: "Is there an earlier time this week?", createdAt: hoursAgo(1) } });
  await prisma.waitlistEntry.create({ data: { organizationId, locationId, patientId: second.id, fromDate: on(1), toDate: on(14), note: "Any provider, afternoons" } });
  await prisma.task.create({ data: { organizationId, locationId, title: "Ask for the missing referral letter", priority: "HIGH", dueAt: hoursAgo(24), assignedToId: desk.id, createdById: person("manager").id, patientId: patient(2).id } });
};

// Adds a restricted record with one emergency access and a possible duplicate.
const addRecordCases = async ({ organizationId, person, patient }: Context): Promise<void> => {
  const [desk, restricted] = [person("reception"), patient(40)];
  await prisma.patient.update({ where: { id: restricted.id }, data: { isRestricted: true } });
  await prisma.emergencyAccess.create({ data: { organizationId, patientId: restricted.id, userId: desk.id, userName: nameOf(desk), reason: "Demo: the hospital called about an urgent allergy question", expiresAt: hoursAgo(47), createdAt: hoursAgo(48) } });
  const { firstName, lastName, dateOfBirth, gender, locationId } = await prisma.patient.findUniqueOrThrow({ where: { id: patient(10).id } });
  const phone = "+1 555 010 2010";
  const identityKey = sha256([firstName, lastName, dateOfBirth.toISOString().slice(0, 10), phone.replace(/\D/g, "")].join("|").toLowerCase());
  await inTransaction(async (tx) => tx.patient.create({ data: { organizationId, locationId, firstName, lastName, dateOfBirth, gender, phone, identityKey, patientNumber: await nextNumber(tx, organizationId, "patient") } }));
};

// Completes the codes of last week's demo visits and runs the billing check on them.
const addBilling = async ({ auth, organizationId, on, person }: Context): Promise<void> => {
  const visits = await prisma.encounter.findMany({ where: { organizationId, status: "SIGNED", startedAt: { gte: on(-7) }, patient: { email: { startsWith: "patient", endsWith: "@demo.test" } } }, select: { id: true, specialty: true, _count: { select: { procedures: true } } }, orderBy: { startedAt: "desc" }, take: 60 });
  for (const [index, visit] of visits.entries()) {
    const [code, name] = CODES[visit.specialty];
    // Every sixth visit keeps its missing code as an example of a problem.
    if (!visit._count.procedures && index % 6) await prisma.encounterProcedure.create({ data: { encounterId: visit.id, code, name, createdById: person("doctor").id } });
    await inTransaction((tx) => checkVisit(tx, auth, visit.id));
  }
  const [held] = await prisma.billingReview.findMany({ where: { organizationId, status: "READY" }, take: 1, select: { id: true } });
  if (held) await prisma.billingReview.update({ where: { id: held.id }, data: { status: "ON_HOLD", holdReason: "Waiting for the insurer to confirm the policy (demo)" } });
  const doctor = person("doctor");
  if (visits[0]) await prisma.encounterAddendum.create({ data: { encounterId: visits[0].id, text: "The patient called: the symptoms are better. (demo)", authorId: doctor.id, authorName: nameOf(doctor) } });
};

// Adds the examples once. Existing records are not removed.
export const addWorkflows = async (organizationId: string, timezone: string): Promise<boolean> => {
  if (await prisma.careOrder.findFirst({ where: { organizationId, title: "Heart specialist (demo)" } })) return false;
  const context = await loadContext(organizationId, timezone);
  const insurerId = await addBasics(context);
  await addForms(context);
  await addAuthorizations(context, insurerId);
  await addMessages(context);
  await addRecordCases(context);
  await addBilling(context);
  // Written last, because this record marks the examples as complete.
  await addOrders(context);
  return true;
};
