import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { notFound } from "../../common/errors.js";
import { prisma } from "../../database/prisma.js";
import type { ToothStatus } from "../../generated/prisma/enums.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";
import { CHARTS, closedCase, LAB_CASE_FROM, type ChartKind } from "./charts.registry.js";

const assertKind = (kind: string): ChartKind => {
  if (!Object.hasOwn(CHARTS, kind)) throw notFound("Record type");
  return kind as ChartKind;
};

export const listRecords = async (auth: AuthContext, patientId: string, kind: string): Promise<object[]> => {
  await getPatient(auth, patientId);
  return CHARTS[assertKind(kind)].list({ auth, patientId });
};

// Adds one record. Entries are kept as history and are not edited.
export const addRecord = async (auth: AuthContext, patientId: string, kind: string, body: unknown): Promise<{ id: string }> => {
  const { schema, create } = CHARTS[assertKind(kind)];
  await getActivePatient(auth, patientId);
  const input = await validateInput(schema as never, body);
  const { id } = await create({ auth, patientId }, input as never);
  await writeAudit(prisma, auth, "chart.added", "Patient", patientId, { kind, recordId: id });
  return { id };
};

export const setToothStatus = async (auth: AuthContext, patientId: string, id: string, status: ToothStatus): Promise<void> => {
  await getActivePatient(auth, patientId);
  const changed = await prisma.toothRecord.updateMany({ where: { id, patientId }, data: { status } });
  if (!changed.count) throw notFound("Tooth record");
  await writeAudit(prisma, auth, "chart.tooth_status", "Patient", patientId, { recordId: id, status });
};

export const endExercisePlan = async (auth: AuthContext, patientId: string, id: string): Promise<void> => {
  await getActivePatient(auth, patientId);
  const changed = await prisma.exercisePlan.updateMany({ where: { id, patientId, endedAt: null }, data: { endedAt: new Date() } });
  if (!changed.count) throw notFound("Active exercise plan");
  await writeAudit(prisma, auth, "chart.exercise_plan_ended", "Patient", patientId, { recordId: id });
};

// Lists dental lab work that is still open, most urgent first.
export const listOpenLabCases = (auth: AuthContext, locationId?: string | null) =>
  prisma.labCase.findMany({
    where: { organizationId: auth.organizationId, locationId: locationScope(auth, locationId), status: { in: ["SENT", "RECEIVED"] } },
    include: { patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } }, location: { select: { id: true, name: true } } }, orderBy: [{ dueOn: "asc" }, { createdAt: "asc" }], take: 200,
  });

export const setLabCaseStatus = async (auth: AuthContext, id: string, status: keyof typeof LAB_CASE_FROM): Promise<void> => {
  const changed = await prisma.labCase.updateMany({ where: { id, organizationId: auth.organizationId, locationId: locationScope(auth), status: { in: [...LAB_CASE_FROM[status]] } }, data: { status } });
  if (!changed.count) throw closedCase();
  await writeAudit(prisma, auth, "lab_case.updated", "LabCase", id, { status });
};

// Loads measurements over time for the charts, oldest first.
export const listVitals = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  const rows = await prisma.vital.findMany({ where: { encounter: { patientId } }, omit: { encounterId: true, recordedById: true }, orderBy: { recordedAt: "desc" }, take: 100 });
  return rows.reverse();
};
