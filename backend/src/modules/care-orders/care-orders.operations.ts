import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { locationScope } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { dateOnly } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { OrderKind, OrderStatus } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalId, optionalText, requiredId, requiredText } from "../../validators/fields.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { createNotification } from "../notifications/notifications.repository.js";
import { saveDocument, type UploadedDocument } from "../patients/documents.operations.js";
import { getActivePatient } from "../patients/patients.operations.js";
import { openRecords } from "../patients/patients.repository.js";

export const orderQuerySchema = Yup.object({ ...pageFields, patientId: optionalId("Patient"), encounterId: optionalId("Visit"), locationId: optionalId("Location"), status: choice(OrderStatus, "Status"), openOnly: Yup.boolean().default(false) });
export const orderSchema = Yup.object({
  patientId: requiredId("Patient"), locationId: requiredId("Location"), encounterId: optionalId("Visit"), kind: choice(OrderKind, "Type").required("Type is required"),
  title: requiredText("What is ordered", 190), sentTo: optionalText("Sent to", 190), note: optionalText("Note", 2000), dueOn: optionalDate("Expected by"),
});
export const orderStatusSchema = Yup.object({ status: choice(["SENT", "REVIEWED", "CANCELLED"] as const, "Status").required("Status is required") });
export const resultSchema = Yup.object({ resultText: optionalText("Result", 5000) });

const FROM: Record<"SENT" | "REVIEWED" | "CANCELLED", OrderStatus[]> = { SENT: ["ORDERED"], REVIEWED: ["RESULT_RECEIVED"], CANCELLED: ["ORDERED", "SENT"] };
const scope = (auth: AuthContext, locationId?: string | null): Prisma.CareOrderWhereInput => ({ organizationId: auth.organizationId, locationId: locationScope(auth, locationId), patient: openRecords(auth) });

export const listOrders = async (auth: AuthContext, query: Yup.InferType<typeof orderQuerySchema>) => {
  const where = { ...scope(auth, query.locationId), patientId: query.patientId ?? undefined, encounterId: query.encounterId ?? undefined, status: query.status ?? (query.openOnly ? { in: ["ORDERED", "SENT", "RESULT_RECEIVED"] as OrderStatus[] } : undefined) };
  const [items, total] = await Promise.all([
    prisma.careOrder.findMany({ where, omit: { organizationId: true }, include: { patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } }, document: { select: { id: true, fileName: true } } }, orderBy: [{ dueOn: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], ...toSkipTake(query) }),
    prisma.careOrder.count({ where }),
  ]);
  return toPage(items, total, query);
};

const getOrder = async (auth: AuthContext, id: string) => {
  const order = await prisma.careOrder.findFirst({ where: { id, ...scope(auth) } });
  if (!order) throw notFound("Order");
  return order;
};

export const createOrder = async (auth: AuthContext, input: Yup.InferType<typeof orderSchema>): Promise<{ id: string }> => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, input.patientId);
  if (input.encounterId && !(await prisma.encounter.count({ where: { id: input.encounterId, patientId: input.patientId } }))) throw notFound("Visit");
  const order = await prisma.careOrder.create({ data: { ...input, dueOn: dateOnly(input.dueOn), organizationId: auth.organizationId, createdById: auth.userId, createdByName: auth.userName }, select: { id: true } });
  await writeAudit(prisma, auth, "order.created", "Patient", input.patientId, { orderId: order.id });
  return order;
};

// Moves an order forward. Only a result that arrived can be reviewed.
export const setOrderStatus = async (auth: AuthContext, id: string, status: "SENT" | "REVIEWED" | "CANCELLED"): Promise<void> => {
  const order = await getOrder(auth, id);
  const review = status === "REVIEWED" ? { reviewedAt: new Date(), reviewedByName: auth.userName } : {};
  const changed = await prisma.careOrder.updateMany({ where: { id, status: { in: FROM[status] } }, data: { status, ...review } });
  if (!changed.count) throw conflict("This order can no longer be changed that way. Please refresh.");
  await writeAudit(prisma, auth, `order.${status.toLowerCase()}`, "Patient", order.patientId, { orderId: id });
};

// Adds the result as a file, as text or both, and tells the person who ordered it.
export const addResult = async (auth: AuthContext, id: string, resultText: string | null | undefined, file: UploadedDocument | undefined): Promise<void> => {
  const order = await getOrder(auth, id);
  if (order.status !== "ORDERED" && order.status !== "SENT") throw conflict("This order already has a result or was cancelled.");
  if (!file && !resultText) throw conflict("Add a file or write the result.");
  const document = file ? await saveDocument(auth, order.patientId, file, { encounterId: order.encounterId, category: "RESULT" }) : null;
  const changed = await prisma.careOrder.updateMany({ where: { id, status: { in: ["ORDERED", "SENT"] } }, data: { status: "RESULT_RECEIVED", resultText, documentId: document?.id } });
  if (!changed.count) throw conflict("This order already has a result.");
  if (order.createdById !== auth.userId) await createNotification(prisma, order.createdById, "SYSTEM", "Result to review", "A result arrived for an order or referral.", `/patients/${order.patientId}?tab=orders`);
  await writeAudit(prisma, auth, "order.result_added", "Patient", order.patientId, { orderId: id });
};
