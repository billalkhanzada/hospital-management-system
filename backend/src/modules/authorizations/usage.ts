import { Decimal } from "../../common/money.js";
import { addDays, dateOnly, today } from "../../common/time.js";
import type { Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

export const usageInclude = { billingReviews: { select: { encounterId: true, encounter: { select: { appointment: { select: { startsAt: true, endsAt: true } } } } } } } satisfies Prisma.AuthorizationInclude;
type Used = Prisma.AuthorizationGetPayload<{ include: typeof usageInclude }>;

const WARN_DAYS = 14;
const WARN_VISITS = 2;

// Counts visits and hours that already use an authorization.
export const toUsage = (row: Used, exceptEncounterId?: string) => {
  const reviews = row.billingReviews.filter((review) => review.encounterId !== exceptEncounterId);
  const minutes = reviews.reduce((sum, { encounter: { appointment } }) => sum + (appointment ? (appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60_000 : 0), 0);
  const hoursUsed = new Decimal(minutes).div(60).toDecimalPlaces(2);
  return {
    visitsUsed: reviews.length, visitsLeft: row.visitsApproved === null ? null : row.visitsApproved - reviews.length,
    hoursUsed: hoursUsed.toFixed(2), hoursLeft: row.hoursApproved === null ? null : row.hoursApproved.minus(hoursUsed).toFixed(2),
  };
};

// Explains why an approval needs attention soon.
export const toWarning = (row: Used, timezone: string): string | null => {
  if (row.status !== "APPROVED") return null;
  const { visitsLeft, hoursLeft } = toUsage(row);
  const day = today(timezone);
  if (row.endsOn && row.endsOn < (dateOnly(day) as Date)) return "The approved dates have ended.";
  if ((visitsLeft !== null && visitsLeft <= 0) || (hoursLeft !== null && Number(hoursLeft) <= 0)) return "Everything approved is used up.";
  if (row.endsOn && row.endsOn <= (dateOnly(addDays(day, WARN_DAYS)) as Date)) return `The approved dates end on ${row.endsOn.toISOString().slice(0, 10)}.`;
  if (visitsLeft !== null && visitsLeft <= WARN_VISITS) return `Approved visits left: ${visitsLeft}.`;
  return hoursLeft !== null && Number(hoursLeft) <= WARN_VISITS ? `Approved hours left: ${hoursLeft}.` : null;
};

type Need = { patientId: string; day: Date; insurerIds: string[]; encounterId: string; preferredId?: string | null };

// Finds an approval that covers this visit and still has room for it.
export const findUsable = async (db: Db, { patientId, day, insurerIds, encounterId, preferredId }: Need): Promise<{ id: string } | null> => {
  const rows = await db.authorization.findMany({
    where: {
      patientId, status: "APPROVED", number: { not: null },
      AND: [{ OR: [{ insurerId: null }, { insurerId: { in: insurerIds } }] }, { OR: [{ startsOn: null }, { startsOn: { lte: day } }] }, { OR: [{ endsOn: null }, { endsOn: { gte: day } }] }],
    },
    include: usageInclude, orderBy: [{ endsOn: "asc" }, { id: "asc" }],
  });
  const usable = rows.filter((row) => { const { visitsLeft, hoursLeft } = toUsage(row, encounterId); return (visitsLeft === null || visitsLeft > 0) && (hoursLeft === null || Number(hoursLeft) > 0); });
  return usable.find((row) => row.id === preferredId) ?? usable[0] ?? null;
};
