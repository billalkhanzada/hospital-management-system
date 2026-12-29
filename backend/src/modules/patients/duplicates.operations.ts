import type { Prisma } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { prisma, type Db } from "../../database/prisma.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { getPatient } from "./patients.operations.js";
import { patientScope } from "./patients.repository.js";

const select = { id: true, firstName: true, lastName: true, patientNumber: true, dateOfBirth: true, phone: true, email: true } as const satisfies Prisma.PatientSelect;
const SHOWN = 5;
const lastDigits = (phone: string): string => phone.replace(/\D/g, "").slice(-9);

// Finds other records that may be the same person. Nothing is ever merged automatically.
const findSimilar = async (db: Db, organizationId: string, patientId: string) => {
  const patient = await db.patient.findUniqueOrThrow({ where: { id: patientId }, select: { ...select, separateFrom: true } });
  const { firstName, lastName, dateOfBirth, phone, email } = patient;
  const candidates = await db.patient.findMany({
    where: {
      organizationId, archivedAt: null, id: { notIn: [patientId, ...((patient.separateFrom ?? []) as string[])] },
      OR: [{ dateOfBirth, OR: [{ firstName }, { lastName }] }, { firstName, lastName }, { firstName, phone: { endsWith: lastDigits(phone).slice(-4) } }, ...(email ? [{ firstName, email }] : [])],
    },
    select, take: 50,
  });
  // The same full name alone is common, so it also needs a matching phone, email or birth date. The closest matches come first.
  return candidates
    .map((other) => ({ ...other, contact: Number(lastDigits(other.phone) === lastDigits(phone)) + Number(Boolean(email) && other.email === email), born: Number(other.dateOfBirth.getTime() === dateOfBirth.getTime()), named: Number(other.firstName === firstName) + Number(other.lastName === lastName) }))
    .filter((other) => other.born || other.contact)
    .sort((one, two) => two.contact + two.born + two.named - (one.contact + one.born + one.named))
    .slice(0, SHOWN);
};

export const listDuplicates = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  const similar = await findSimilar(prisma, auth.organizationId, patientId);
  return prisma.patient.findMany({ where: { AND: [patientScope(auth), { id: { in: similar.map((item) => item.id) } }] }, select });
};

// Tells the front desk that a new online record looks like an existing patient.
export const flagDuplicates = async (db: Db, organizationId: string, patientId: string): Promise<void> => {
  if (!(await findSimilar(db, organizationId, patientId)).length) return;
  const { locationId } = await db.patient.findUniqueOrThrow({ where: { id: patientId }, select: { locationId: true } });
  for (const userId of await findRecipients(db, organizationId, locationId, "patients.create", "")) {
    await createNotification(db, userId, "SYSTEM", "Possible duplicate patient", "A new online record looks like an existing patient. Please compare them.", `/patients/${patientId}`);
  }
};

// Remembers that two records are different people.
export const keepSeparate = async (auth: AuthContext, patientId: string, otherId: string): Promise<void> => {
  await Promise.all([getPatient(auth, patientId), getPatient(auth, otherId, prisma, true)]);
  for (const [id, other] of [[patientId, otherId], [otherId, patientId]] as const) {
    const { separateFrom } = await prisma.patient.findUniqueOrThrow({ where: { id }, select: { separateFrom: true } });
    await prisma.patient.update({ where: { id }, data: { separateFrom: [...new Set([...((separateFrom ?? []) as string[]), other])] } });
  }
  await writeAudit(prisma, auth, "patient.kept_separate", "Patient", patientId, { otherId });
};
