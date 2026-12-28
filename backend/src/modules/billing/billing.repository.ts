import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { toSkipTake } from "../../common/pagination.js";
import type { Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { InvoiceQuery } from "./billing.schemas.js";

const parties = {
  patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true, phone: true } },
  location: { select: { id: true, name: true, address: true, phone: true } },
} as const;

export const invoiceScope = (auth: AuthContext, locationId?: string | null): Prisma.InvoiceWhereInput => ({
  organizationId: auth.organizationId, locationId: locationScope(auth, locationId),
});

// Finds one page of invoices and the total count.
export const findInvoices = async (db: Db, auth: AuthContext, query: InvoiceQuery) => {
  const where: Prisma.InvoiceWhereInput = {
    ...invoiceScope(auth, query.locationId), patientId: query.patientId ?? undefined,
    status: query.status ?? (query.outstanding ? { in: ["ISSUED", "PARTIALLY_PAID"] } : undefined),
    AND: query.search?.split(/\s+/).map((word) => ({
      OR: [{ invoiceNumber: { contains: word } }, { patient: { firstName: { contains: word } } }, { patient: { lastName: { contains: word } } }, { patient: { patientNumber: { contains: word } } }],
    })),
  };
  const [items, total] = await Promise.all([
    db.invoice.findMany({
      where, orderBy: { createdAt: "desc" }, ...toSkipTake(query),
      select: { id: true, invoiceNumber: true, status: true, total: true, paid: true, balance: true, dueOn: true, createdAt: true, ...parties },
    }),
    db.invoice.count({ where }),
  ]);
  return { items, total };
};

export const findInvoice = (db: Db, auth: AuthContext, id: string) =>
  db.invoice.findFirst({
    where: { id, ...invoiceScope(auth) }, omit: { organizationId: true },
    include: { ...parties, items: { omit: { invoiceId: true } }, payments: { orderBy: { createdAt: "asc" }, omit: { organizationId: true, requestKey: true } } },
  });
