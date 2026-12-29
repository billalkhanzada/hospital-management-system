import * as Yup from "yup";
import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { invalid, notFound } from "../../common/errors.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { DAY, dateOnly } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuthorizationStatus } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalId, optionalNumber, optionalText, requiredId, requiredText } from "../../validators/fields.js";
import { patientChanged } from "../billing-checks/check-visit.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { getActivePatient } from "../patients/patients.operations.js";
import { openRecords } from "../patients/patients.repository.js";
import { toUsage, toWarning, usageInclude } from "./usage.js";

export const authorizationQuerySchema = Yup.object({ ...pageFields, patientId: optionalId("Patient"), locationId: optionalId("Location"), status: choice(AuthorizationStatus, "Status") });
export const authorizationSchema = Yup.object({
  patientId: requiredId("Patient"), locationId: requiredId("Location"), insurerId: optionalId("Insurer"), service: requiredText("Service", 255), status: choice(AuthorizationStatus, "Status").default("DRAFT"),
  number: optionalText("Authorization number", 60).when("status", { is: "APPROVED", then: (schema) => schema.required("Enter the number from the insurer") }),
  visitsApproved: optionalNumber("Approved visits", 1, 999).integer(), hoursApproved: optionalNumber("Approved hours", 0.25, 9999), startsOn: optionalDate("First day"),
  endsOn: optionalDate("Last day").test("order", "Last day must not be before the first day", (value, context) => !value || !context.parent.startsOn || value >= context.parent.startsOn),
  letter: optionalText("Request letter", 20_000),
});
export type AuthorizationInput = Yup.InferType<typeof authorizationSchema>;

const include = { ...usageInclude, patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } }, insurer: { select: { id: true, name: true } }, location: { select: { id: true, name: true } } } satisfies Prisma.AuthorizationInclude;
const scope = (auth: AuthContext, locationId?: string | null): Prisma.AuthorizationWhereInput => ({ organizationId: auth.organizationId, locationId: locationScope(auth, locationId), patient: openRecords(auth) });

export const listAuthorizations = async (auth: AuthContext, query: Yup.InferType<typeof authorizationQuerySchema>) => {
  const where = { ...scope(auth, query.locationId), patientId: query.patientId ?? undefined, status: query.status };
  const [rows, total] = await Promise.all([
    prisma.authorization.findMany({ where, omit: { organizationId: true, createdById: true }, include, orderBy: [{ endsOn: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], ...toSkipTake(query) }), prisma.authorization.count({ where }),
  ]);
  return toPage(rows.map(({ billingReviews, ...row }) => { const full = { ...row, billingReviews } as (typeof rows)[number] & { organizationId: string; createdById: string }; return { ...row, ...toUsage(full), warning: toWarning(full, auth.timezone) }; }), total, query);
};

export const getAuthorization = async (auth: AuthContext, id: string) => {
  const row = await prisma.authorization.findFirst({ where: { id, ...scope(auth) } });
  if (!row) throw notFound("Authorization");
  return row;
};

// Creates or changes an authorization. Staff approve every request before it goes to the insurer.
export const saveAuthorization = async (auth: AuthContext, id: string | null, input: AuthorizationInput): Promise<{ id: string }> => {
  if (id) await getAuthorization(auth, id);
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, input.patientId);
  if (input.insurerId && !(await prisma.insurer.count({ where: { id: input.insurerId, organizationId: auth.organizationId } }))) throw invalid("Choose a listed insurer.", { insurerId: "Choose a listed insurer" });
  const data = { ...input, startsOn: dateOnly(input.startsOn), endsOn: dateOnly(input.endsOn), warnedAt: null };
  return inTransaction(async (tx) => {
    const saved = id
      ? await tx.authorization.update({ where: { id }, data, select: { id: true } })
      : await tx.authorization.create({ data: { ...data, organizationId: auth.organizationId, createdById: auth.userId }, select: { id: true } });
    await writeAudit(tx, auth, id ? "authorization.updated" : "authorization.created", "Authorization", saved.id, { status: input.status });
    await patientChanged(tx, auth, input.patientId);
    return saved;
  });
};

// Lists what an insurer usually asks for and this record does not have yet.
export const findGaps = async (auth: AuthContext, id: string): Promise<string[]> => {
  const row = await getAuthorization(auth, id);
  const [policies, visit, orders] = await Promise.all([
    prisma.insurancePolicy.findMany({ where: { patientId: row.patientId, insurerId: row.insurerId ?? undefined }, select: { expiresOn: true } }),
    prisma.encounter.findFirst({ where: { patientId: row.patientId, status: "SIGNED" }, orderBy: { startedAt: "desc" }, select: { diagnoses: { select: { code: true } }, doctor: { select: { licenseNumber: true } }, treatmentPlans: { select: { id: true } } } }),
    prisma.careOrder.count({ where: { patientId: row.patientId, status: { in: ["ORDERED", "SENT", "RESULT_RECEIVED"] } } }),
  ]);
  const checks: [boolean, string][] = [
    [!policies.length, "No insurance policy is on file."], [policies.length > 0 && policies.every((policy) => policy.expiresOn && policy.expiresOn < new Date()), "The insurance policy has expired."],
    [!visit, "There is no signed visit note."], [Boolean(visit && !visit.diagnoses.some((item) => item.code)), "The last signed visit has no diagnosis code."], [Boolean(visit && !visit.treatmentPlans.length), "The last signed visit has no treatment plan."],
    [Boolean(visit && !visit.doctor.licenseNumber), "The doctor's license number is missing."], [orders > 0, `${orders} order(s) or referral(s) still wait for a reviewed result.`], [!row.startsOn || !row.endsOn, "The requested dates are missing."], [!row.visitsApproved && !row.hoursApproved, "The requested number of visits or hours is missing."],
  ];
  return checks.filter(([isMissing]) => isMissing).map(([, text]) => text);
};

// Warns staff once when approved visits, hours or dates run out soon.
export const warnAboutAuthorizations = async (clinic: { id: string; timezone: string }): Promise<void> => {
  const rows = await prisma.authorization.findMany({ where: { organizationId: clinic.id, status: "APPROVED", warnedAt: null, OR: [{ endsOn: null }, { endsOn: { gte: new Date(Date.now() - 30 * DAY) } }] }, include: usageInclude, take: 500 });
  for (const row of rows) {
    if (!toWarning(row, clinic.timezone)) continue;
    const claimed = await prisma.authorization.updateMany({ where: { id: row.id, warnedAt: null }, data: { warnedAt: new Date() } });
    if (!claimed.count) continue;
    for (const userId of await findRecipients(prisma, clinic.id, row.locationId, "authorizations.manage", "")) await createNotification(prisma, userId, "SYSTEM", "Approval runs out soon", "Approved visits, hours or dates are about to run out. Ask the insurer in time.", "/billing/authorizations");
  }
};
