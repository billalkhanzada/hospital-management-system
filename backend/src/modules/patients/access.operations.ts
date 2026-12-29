import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { getPatient } from "./patients.operations.js";

const ACCESS_MINUTES = 60;

export const setRestricted = async (auth: AuthContext, id: string, isRestricted: boolean): Promise<void> => {
  await getPatient(auth, id);
  await prisma.patient.update({ where: { id }, data: { isRestricted } });
  await writeAudit(prisma, auth, isRestricted ? "patient.restricted" : "patient.unrestricted", "Patient", id);
};

// Opens a restricted record for one hour and alerts the people in charge.
export const openInEmergency = async (auth: AuthContext, id: string, reason: string): Promise<{ expiresAt: Date }> => {
  const { location } = await getPatient(auth, id, prisma, true);
  const expiresAt = new Date(Date.now() + ACCESS_MINUTES * 60_000);
  await inTransaction(async (tx) => {
    const access = await tx.emergencyAccess.create({ data: { organizationId: auth.organizationId, patientId: id, userId: auth.userId, userName: auth.userName, reason, expiresAt }, select: { id: true } });
    for (const userId of await findRecipients(tx, auth.organizationId, location.id, "records.restricted", auth.userId)) {
      await createNotification(tx, userId, "SYSTEM", "Emergency access used", `${auth.userName} opened a restricted record. Read the reason and check it.`, "/settings/audit?tab=emergency");
    }
    await writeAudit(tx, auth, "patient.emergency_access", "Patient", id, { accessId: access.id });
  });
  return { expiresAt };
};

export const listEmergencyAccess = (auth: AuthContext) =>
  prisma.emergencyAccess.findMany({
    where: { organizationId: auth.organizationId }, omit: { organizationId: true }, orderBy: { createdAt: "desc" }, take: 200,
    include: { patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } } },
  });
