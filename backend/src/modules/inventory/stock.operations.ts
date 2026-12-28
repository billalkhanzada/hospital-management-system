import * as Yup from "yup";
import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { addDays, dateOnly, today } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { money, optionalDate, optionalText, requiredId, requiredNumber, requiredText } from "../../validators/fields.js";
import { lockOpenEncounter } from "../encounters/encounters.operations.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { getPatient } from "../patients/patients.operations.js";

const quantity = requiredNumber("Quantity", 1, 100_000).integer("Enter a whole number");
export const receiveSchema = Yup.object({ itemId: requiredId("Item"), locationId: requiredId("Location"), lotNumber: requiredText("Lot number", 60), expiresOn: optionalDate("Expiry date"), quantity, unitCost: money("Cost per unit") });
export const adjustSchema = Yup.object({ quantity: requiredNumber("Counted quantity", 0, 100_000).integer("Enter a whole number"), note: requiredText("Reason", 255) });
export const useStockSchema = Yup.object({ batchId: requiredId("Stock lot"), quantity, note: optionalText("Note", 255) });

// Lists items with their lots at the chosen locations and marks what needs attention.
export const listStock = async (auth: AuthContext, locationId?: string | null) => {
  const day = today(auth.timezone);
  const soon = dateOnly(addDays(day, 60)) as Date;
  const items = await prisma.inventoryItem.findMany({
    where: { organizationId: auth.organizationId }, omit: { organizationId: true }, orderBy: { name: "asc" },
    include: { batches: { where: { locationId: locationScope(auth, locationId), quantity: { gt: 0 } }, omit: { itemId: true }, include: { location: { select: { id: true, name: true } } }, orderBy: [{ expiresOn: { sort: "asc", nulls: "last" } }] } },
  });
  return items.map((item) => {
    const usable = item.batches.filter((batch) => !batch.expiresOn || batch.expiresOn >= (dateOnly(day) as Date));
    const inStock = usable.reduce((sum, batch) => sum + batch.quantity, 0);
    return { ...item, inStock, isLow: item.isActive && inStock <= item.reorderLevel, hasExpired: usable.length < item.batches.length, expiresSoon: usable.some((batch) => batch.expiresOn && batch.expiresOn <= soon) };
  });
};

export const receiveStock = async (auth: AuthContext, input: Yup.InferType<typeof receiveSchema>) => {
  await getActiveLocation(auth, input.locationId);
  if (!(await prisma.inventoryItem.count({ where: { id: input.itemId, organizationId: auth.organizationId } }))) throw notFound("Stock item");
  const { itemId, locationId, lotNumber, quantity: received, unitCost } = input;
  const expiresOn = dateOnly(input.expiresOn) ?? null;
  return inTransaction(async (tx) => {
    const key = { itemId_locationId_lotNumber: { itemId, locationId, lotNumber } };
    const known = await tx.stockBatch.findUnique({ where: key });
    if (known && known.expiresOn?.getTime() !== expiresOn?.getTime()) throw conflict("This lot was received before with another expiry date.", { expiresOn: "Does not match the earlier delivery of this lot" });
    const batch = await tx.stockBatch.upsert({ where: key, create: { itemId, locationId, lotNumber, expiresOn, quantity: received, unitCost }, update: { quantity: { increment: received }, unitCost } });
    await tx.stockMovement.create({ data: { batchId: batch.id, type: "PURCHASE", quantity: received, recordedById: auth.userId } });
    await writeAudit(tx, auth, "stock.received", "InventoryItem", itemId, { batchId: batch.id, quantity: received });
    return { id: batch.id };
  });
};

// Locks a lot so two people cannot use the same units.
const lockBatch = async (tx: Prisma.TransactionClient, auth: AuthContext, id: string) => {
  await tx.$queryRaw`SELECT id FROM stock_batches WHERE id = ${id} FOR UPDATE`;
  const batch = await tx.stockBatch.findFirst({ where: { id, locationId: locationScope(auth), item: { organizationId: auth.organizationId } }, include: { item: { select: { name: true } } } });
  if (!batch) throw notFound("Stock lot");
  return batch;
};

// Sets a lot to the quantity that was counted on the shelf.
export const adjustStock = (auth: AuthContext, id: string, { quantity: counted, note }: Yup.InferType<typeof adjustSchema>): Promise<void> =>
  inTransaction(async (tx) => {
    const batch = await lockBatch(tx, auth, id);
    await tx.stockBatch.update({ where: { id }, data: { quantity: counted } });
    await tx.stockMovement.create({ data: { batchId: id, type: "ADJUST", quantity: counted - batch.quantity, note, recordedById: auth.userId } });
    await writeAudit(tx, auth, "stock.adjusted", "InventoryItem", batch.itemId, { batchId: id, from: batch.quantity, to: counted });
  });

export const listBatchMovements = async (auth: AuthContext, id: string) => {
  const rows = await prisma.stockMovement.findMany({ where: { batchId: id, batch: { locationId: locationScope(auth), item: { organizationId: auth.organizationId } } }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, type: true, quantity: true, note: true, createdAt: true } });
  return rows;
};

// Records an injectable or supply used on a patient, with its lot number.
export const useInVisit = (auth: AuthContext, encounterId: string, input: Yup.InferType<typeof useStockSchema>): Promise<{ id: string }> =>
  inTransaction(async (tx) => {
    const encounter = await lockOpenEncounter(tx, auth, encounterId);
    const batch = await lockBatch(tx, auth, input.batchId);
    if (batch.locationId !== encounter.locationId) throw conflict("This lot is at another location.");
    if (batch.expiresOn && batch.expiresOn < (dateOnly(today(auth.timezone)) as Date)) throw conflict("This lot has expired and cannot be used.", { batchId: "This lot has expired" });
    if (batch.quantity < input.quantity) throw conflict(`Only ${batch.quantity} left in this lot.`, { quantity: `Only ${batch.quantity} left` });
    await tx.stockBatch.update({ where: { id: batch.id }, data: { quantity: { decrement: input.quantity } } });
    const movement = await tx.stockMovement.create({ data: { batchId: batch.id, type: "USE", quantity: -input.quantity, note: input.note, patientId: encounter.patientId, encounterId, recordedById: auth.userId } });
    await writeAudit(tx, auth, "stock.used", "Encounter", encounterId, { movementId: movement.id });
    return { id: movement.id };
  });

export const listPatientUse = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.stockMovement.findMany({
    where: { patientId, type: "USE" }, orderBy: { createdAt: "desc" }, take: 200,
    select: { id: true, quantity: true, note: true, createdAt: true, encounterId: true, batch: { select: { lotNumber: true, expiresOn: true, item: { select: { name: true, unit: true } } } } },
  });
};
