import * as Yup from "yup";
import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { Decimal } from "../../common/money.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { nextNumber } from "../../common/sequence.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { LabStatus, type LabFlag } from "../../generated/prisma/enums.js";
import { choice, idList, optionalId, optionalText, requiredId, requiredText } from "../../validators/fields.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { createNotification } from "../notifications/notifications.repository.js";
import { getActivePatient } from "../patients/patients.operations.js";
import { openRecords } from "../patients/patients.repository.js";

export const labQuerySchema = Yup.object({ ...pageFields, status: choice(LabStatus, "Status"), patientId: optionalId("Patient"), encounterId: optionalId("Visit"), locationId: optionalId("Location"), search: optionalText("Search", 80) });
export const labOrderSchema = Yup.object({ patientId: requiredId("Patient"), locationId: requiredId("Location"), encounterId: optionalId("Visit"), testIds: idList("Tests").min(1, "Choose at least one test"), notes: optionalText("Notes", 500) });
export const labResultsSchema = Yup.object({ results: Yup.array().of(Yup.object({ itemId: requiredId("Test"), value: requiredText("Result", 120) })).min(1, "Enter at least one result").max(100).required() });
type LabQuery = Yup.InferType<typeof labQuerySchema>;

const include = {
  patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true, dateOfBirth: true, gender: true } }, location: { select: { id: true, name: true, address: true, phone: true, timezone: true } },
  items: { omit: { orderId: true }, orderBy: { id: "asc" as const } },
} satisfies Prisma.LabOrderInclude;
const scope = (auth: AuthContext, locationId?: string | null): Prisma.LabOrderWhereInput => ({ organizationId: auth.organizationId, locationId: locationScope(auth, locationId), patient: openRecords(auth) });

export const listLabOrders = async (auth: AuthContext, query: LabQuery) => {
  const where: Prisma.LabOrderWhereInput = {
    ...scope(auth, query.locationId), status: query.status, patientId: query.patientId ?? undefined, encounterId: query.encounterId ?? undefined,
    AND: query.search?.split(/\s+/).map((word) => ({ OR: [{ orderNumber: { contains: word } }, { patient: { firstName: { contains: word } } }, { patient: { lastName: { contains: word } } }, { patient: { patientNumber: { contains: word } } }] })),
  };
  const [items, total] = await Promise.all([prisma.labOrder.findMany({ where, include, omit: { organizationId: true }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }), prisma.labOrder.count({ where })]);
  return toPage(items, total, query);
};

export const getLabOrder = async (auth: AuthContext, id: string) => {
  const order = await prisma.labOrder.findFirst({ where: { id, ...scope(auth) }, include, omit: { organizationId: true } });
  if (!order) throw notFound("Lab order");
  return order;
};

// Creates an order and copies the normal ranges that apply today.
export const createLabOrder = async (auth: AuthContext, input: Yup.InferType<typeof labOrderSchema>) => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, input.patientId);
  if (input.encounterId && !(await prisma.encounter.count({ where: { id: input.encounterId, patientId: input.patientId } }))) throw notFound("Visit");
  const tests = await prisma.labTest.findMany({ where: { id: { in: input.testIds }, organizationId: auth.organizationId, isActive: true } });
  if (tests.length !== new Set(input.testIds).size) throw invalid("Choose tests from the list.", { testIds: "Choose tests from the list" });
  return inTransaction(async (tx) => {
    const orderNumber = await nextNumber(tx, auth.organizationId, "lab");
    const order = await tx.labOrder.create({
      data: {
        organizationId: auth.organizationId, locationId: input.locationId, patientId: input.patientId, encounterId: input.encounterId, orderNumber, notes: input.notes, orderedById: auth.userId,
        items: { create: tests.map(({ id, name, unit, low, high }) => ({ testId: id, name, unit, low, high })) },
      },
      select: { id: true, orderNumber: true },
    });
    await writeAudit(tx, auth, "lab.ordered", "LabOrder", order.id);
    return order;
  });
};

// Compares a numeric result with the normal range.
export const flagResult = (value: string, low: Decimal | null, high: Decimal | null): LabFlag | null => {
  if (!/^-?\d+(\.\d+)?$/.test(value) || (!low && !high)) return null;
  const number = new Decimal(value);
  return low && number.lessThan(low) ? "LOW" : high && number.greaterThan(high) ? "HIGH" : "NORMAL";
};

// Saves results. A change after review needs a new review.
export const saveResults = (auth: AuthContext, id: string, { results }: Yup.InferType<typeof labResultsSchema>): Promise<void> =>
  inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM lab_orders WHERE id = ${id} FOR UPDATE`;
    const order = await tx.labOrder.findFirst({ where: { id, ...scope(auth) }, include: { items: true } });
    if (!order) throw notFound("Lab order");
    if (order.status === "CANCELLED") throw conflict("This order is cancelled.");
    for (const { itemId, value } of results) {
      const item = order.items.find((row) => row.id === itemId);
      if (!item) throw notFound("Test");
      await tx.labOrderItem.update({ where: { id: itemId }, data: { value, flag: flagResult(value, item.low, item.high), resultedAt: new Date() } });
    }
    const missing = await tx.labOrderItem.count({ where: { orderId: id, value: null } });
    await tx.labOrder.update({ where: { id }, data: { status: missing ? "COLLECTED" : "COMPLETED", reviewedAt: null, reviewedById: null } });
    if (!missing && order.orderedById !== auth.userId) await createNotification(tx, order.orderedById, "SYSTEM", "Lab results ready", `Order ${order.orderNumber} is ready for review.`, `/labs/${id}`);
    await writeAudit(tx, auth, "lab.results_saved", "LabOrder", id);
  });

// A doctor confirms the results. Only then can the patient see them.
export const reviewLabOrder = async (auth: AuthContext, id: string): Promise<void> => {
  if (!auth.doctorId) throw conflict("Only a doctor can review results.");
  const changed = await prisma.labOrder.updateMany({ where: { id, ...scope(auth), status: "COMPLETED", reviewedAt: null }, data: { reviewedAt: new Date(), reviewedById: auth.userId } });
  if (!changed.count) throw conflict("Enter all results first, or refresh if they were already reviewed.");
  await writeAudit(prisma, auth, "lab.reviewed", "LabOrder", id);
};

const FROM = { COLLECTED: ["ORDERED"], CANCELLED: ["ORDERED", "COLLECTED"] } as const;
export const setLabStatus = async (auth: AuthContext, id: string, status: keyof typeof FROM): Promise<void> => {
  const changed = await prisma.labOrder.updateMany({ where: { id, ...scope(auth), status: { in: [...FROM[status]] } }, data: { status } });
  if (!changed.count) throw conflict("This order can no longer be changed that way. Please refresh.");
  await writeAudit(prisma, auth, `lab.${status.toLowerCase()}`, "LabOrder", id);
};
