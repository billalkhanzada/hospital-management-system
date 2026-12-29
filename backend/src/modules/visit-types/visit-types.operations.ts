import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { inTransaction, prisma, type Db } from "../../database/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import type { RoomInput, VisitTypeInput } from "./visit-types.schemas.js";

const include = {
  doctors: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
  forms: { select: { id: true, name: true } },
  steps: { orderBy: { position: "asc" }, omit: { visitTypeId: true }, include: { role: { select: { id: true, name: true } } } },
} satisfies Prisma.VisitTypeInclude;

const explainDuplicate = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict("This name is already used.", { name: "This name is already used" });
  throw error;
};

export const listVisitTypes = async (auth: AuthContext) => {
  const rows = await prisma.visitType.findMany({ where: { organizationId: auth.organizationId }, omit: { organizationId: true }, include, orderBy: { name: "asc" } });
  return rows.map(({ doctors, ...row }) => ({ ...row, doctors: doctors.map(({ id, user }) => ({ id, ...user })) }));
};

// Loads a visit type that can be booked with this doctor.
export const getBookableVisitType = async (db: Db, organizationId: string, id: string, doctorId?: string) => {
  const type = await db.visitType.findFirst({ where: { id, organizationId, isActive: true }, include: { doctors: { select: { id: true } } } });
  if (!type) throw invalid("Choose a listed visit type.", { visitTypeId: "Choose a listed visit type" });
  if (doctorId && type.doctors.length && !type.doctors.some((doctor) => doctor.id === doctorId)) throw invalid("This doctor does not offer this visit type.", { doctorId: "This doctor does not offer this visit type" });
  return type;
};

// Checks that every linked doctor, form and role belongs to the clinic.
const assertLinks = async (db: Db, organizationId: string, { doctorIds, formIds, steps }: VisitTypeInput): Promise<void> => {
  const roleIds = [...new Set(steps.map((step) => step.roleId))];
  const [doctors, forms, roles] = await Promise.all([
    db.doctor.count({ where: { organizationId, id: { in: doctorIds } } }), db.formTemplate.count({ where: { organizationId, id: { in: formIds } } }), db.role.count({ where: { organizationId, id: { in: roleIds } } }),
  ]);
  if (doctors !== new Set(doctorIds).size || forms !== new Set(formIds).size || roles !== roleIds.length) throw invalid("Choose only listed doctors, forms and roles.");
};

// Creates or changes a visit type. Visits already under way keep their own copy of the steps.
export const saveVisitType = (auth: AuthContext, id: string | null, input: VisitTypeInput): Promise<{ id: string }> =>
  inTransaction(async (tx) => {
    await assertLinks(tx, auth.organizationId, input);
    if (id && !(await tx.visitType.count({ where: { id, organizationId: auth.organizationId } }))) throw notFound("Visit type");
    const { doctorIds, formIds, steps, ...details } = input;
    const doctors = doctorIds.map((doctorId) => ({ id: doctorId }));
    const forms = formIds.map((formId) => ({ id: formId }));
    const rows = steps.map((step, position) => ({ ...step, position }));
    const saved = id
      ? await tx.visitType.update({ where: { id }, data: { ...details, doctors: { set: doctors }, forms: { set: forms }, steps: { deleteMany: {}, create: rows } }, select: { id: true } })
      : await tx.visitType.create({ data: { ...details, organizationId: auth.organizationId, doctors: { connect: doctors }, forms: { connect: forms }, steps: { create: rows } }, select: { id: true } });
    await writeAudit(tx, auth, id ? "visit_type.updated" : "visit_type.created", "VisitType", saved.id);
    return saved;
  }).catch(explainDuplicate);

export const listRooms = (auth: AuthContext) =>
  prisma.room.findMany({ where: { organizationId: auth.organizationId, locationId: locationScope(auth) }, omit: { organizationId: true }, include: { location: { select: { id: true, name: true } } }, orderBy: [{ location: { name: "asc" } }, { name: "asc" }] });

export const createRoom = async (auth: AuthContext, input: RoomInput): Promise<{ id: string }> => {
  await getActiveLocation(auth, input.locationId);
  const room = await prisma.room.create({ data: { ...input, organizationId: auth.organizationId }, select: { id: true } }).catch(explainDuplicate);
  await writeAudit(prisma, auth, "room.created", "Room", room.id);
  return room;
};

// Renames a room or switches it off. A room stays at its location because bookings point to it.
export const updateRoom = async (auth: AuthContext, id: string, { name, isActive }: RoomInput): Promise<void> => {
  const changed = await prisma.room.updateMany({ where: { id, organizationId: auth.organizationId, locationId: locationScope(auth) }, data: { name, isActive } }).catch(explainDuplicate);
  if (!changed.count) throw notFound("Room");
  await writeAudit(prisma, auth, "room.updated", "Room", id);
};
