import type { AuthContext } from "../../common/auth-context.js";
import { readModulesOff } from "../../common/modules.js";
import type { PermissionKey } from "../../common/permissions.js";
import { dateOnly, toLocal } from "../../common/time.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { BillingStatus } from "../../generated/prisma/enums.js";
import { findUsable } from "../authorizations/usage.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";

type Tx = Prisma.TransactionClient;
export type Issue = { key: "insurance" | "insuranceExpired" | "provider" | "diagnosis" | "diagnosisCode" | "procedure" | "note" | "authorization"; text: string };

// Who fixes each problem: the doctor of the visit, or the people with this permission.
const FIXED_BY: Record<Issue["key"], "doctor" | PermissionKey> = {
  insurance: "authorizations.manage", insuranceExpired: "authorizations.manage", authorization: "authorizations.manage", provider: "doctors.manage",
  diagnosis: "doctor", diagnosisCode: "doctor", procedure: "doctor", note: "doctor",
};
const DIAGNOSIS_CODE = /^[A-Z]\d[0-9A-Z](\.?[0-9A-Z]{1,4})?$/;

const loadVisit = (tx: Tx, id: string) =>
  tx.encounter.findUniqueOrThrow({
    where: { id },
    select: {
      id: true, organizationId: true, locationId: true, patientId: true, status: true, startedAt: true, location: { select: { timezone: true } }, organization: { select: { modulesOff: true } },
      doctor: { select: { userId: true, licenseNumber: true } }, diagnoses: { select: { code: true } }, procedures: { select: { id: true } }, billingReview: true,
      patient: { select: { insurancePolicies: { select: { insurerId: true, policyNumber: true, expiresOn: true, insurer: { select: { needsAuthorization: true } } } } } },
      appointment: { select: { startsAt: true, endsAt: true, visitType: { select: { needsAuthorization: true } } } },
    },
  });
type Visit = Awaited<ReturnType<typeof loadVisit>>;

// Lists every reason why this visit cannot be billed yet.
const findIssues = async (tx: Tx, visit: Visit): Promise<{ issues: Issue[]; authorizationId: string | null }> => {
  const issues: Issue[] = [];
  const add = (key: Issue["key"], text: string): void => { issues.push({ key, text }); };
  const day = dateOnly(toLocal(visit.startedAt, visit.location.timezone).date) as Date;
  let authorizationId: string | null = null;
  if ((visit.billingReview?.payer ?? "INSURANCE") === "INSURANCE") {
    const policies = visit.patient.insurancePolicies;
    const valid = policies.filter((policy) => !policy.expiresOn || policy.expiresOn >= day);
    if (!policies.length) add("insurance", "The patient has no insurance on file. Add it, or mark the visit as self-pay.");
    else if (!valid.length) add("insuranceExpired", "The insurance had expired on the day of the visit.");
    const usable = await findUsable(tx, { patientId: visit.patientId, day, insurerIds: valid.map((policy) => policy.insurerId), encounterId: visit.id, preferredId: visit.billingReview?.authorizationId });
    authorizationId = usable?.id ?? null;
    const isNeeded = visit.appointment?.visitType?.needsAuthorization || valid.some((policy) => policy.insurer.needsAuthorization);
    if (isNeeded && !authorizationId) add("authorization", "This visit needs an approved authorization with a number, valid dates and visits left.");
  }
  if (!visit.doctor.licenseNumber) add("provider", "The doctor's license number is missing.");
  if (!visit.diagnoses.length) add("diagnosis", "No diagnosis is recorded.");
  else if (visit.diagnoses.some((item) => !item.code || !DIAGNOSIS_CODE.test(item.code.toUpperCase()))) add("diagnosisCode", "A diagnosis has no valid code.");
  if (!visit.procedures.length) add("procedure", "No procedure code is recorded.");
  if (visit.status !== "SIGNED") add("note", "The visit note is not signed.");
  return { issues, authorizationId };
};

// Finds the role that holds a permission, so the task waits in the queue of that role.
const findQueue = async (tx: Tx, organizationId: string, permission: PermissionKey): Promise<string | undefined> => {
  const roles = await tx.role.findMany({ where: { organizationId, permissions: { some: { permissionKey: permission } }, users: { some: {} } }, select: { id: true, _count: { select: { permissions: true } } } });
  // The role with the fewest rights is the one that does the daily work.
  return roles.sort((a, b) => a._count.permissions - b._count.permissions)[0]?.id;
};

// Closes tasks for solved problems and creates one task for each open problem.
const syncTasks = async (tx: Tx, auth: AuthContext, visit: Visit, issues: Issue[], isSending: boolean): Promise<number> => {
  const open = await tx.task.findMany({ where: { encounterId: visit.id, issueKey: { not: null }, status: { in: ["OPEN", "IN_PROGRESS"] } }, select: { id: true, issueKey: true } });
  const solved = open.filter((task) => !issues.some((issue) => issue.key === task.issueKey)).map((task) => task.id);
  if (solved.length) await tx.task.updateMany({ where: { id: { in: solved } }, data: { status: "DONE", completedAt: new Date() } });
  if (!isSending) return 0;
  const missing = issues.filter((issue) => !open.some((task) => task.issueKey === issue.key));
  for (const { key, text } of missing) {
    const owner = FIXED_BY[key];
    const assignedToId = owner === "doctor" ? visit.doctor.userId : null;
    await tx.task.create({
      data: {
        organizationId: visit.organizationId, locationId: visit.locationId, patientId: visit.patientId, encounterId: visit.id, issueKey: key, title: "Fix a visit for billing", description: text, priority: "HIGH",
        assignedToId, roleId: owner === "doctor" ? null : await findQueue(tx, visit.organizationId, owner), dueAt: new Date(Date.now() + 24 * 3_600_000), createdById: auth.userId,
      },
    });
    if (assignedToId && assignedToId !== auth.userId) await createNotification(tx, assignedToId, "TASK", "Assigned to you", "Fix a visit for billing", "/tasks");
  }
  return missing.length;
};

const toStatus = (review: Visit["billingReview"], issues: Issue[]): BillingStatus => {
  if (review?.holdReason) return "ON_HOLD";
  if (review?.exportedAt && !review.changedAfterExport) return "EXPORTED";
  return issues.length ? "NEEDS_FIX" : "READY";
};

// Runs the billing check of one visit and stores the result.
export const checkVisit = async (tx: Tx, auth: AuthContext, encounterId: string, isSending = false): Promise<{ status: BillingStatus; issues: Issue[]; sent: number }> => {
  await tx.$queryRaw`SELECT id FROM encounters WHERE id = ${encounterId} FOR UPDATE`;
  const visit = await loadVisit(tx, encounterId);
  const { issues, authorizationId } = await findIssues(tx, visit);
  const status = toStatus(visit.billingReview, issues);
  const data = { status, issues, authorizationId, checkedAt: new Date() };
  await tx.billingReview.upsert({ where: { encounterId }, create: { ...data, encounterId, organizationId: visit.organizationId, locationId: visit.locationId }, update: status === "EXPORTED" ? { checkedAt: data.checkedAt } : data });
  const isOn = !readModulesOff(visit.organization.modulesOff).includes("tasks");
  return { status, issues, sent: await syncTasks(tx, auth, visit, issues, isSending && isOn && Boolean(auth.userId)) };
};

// Checks a visit again after an edit. An edit after the export is flagged for billing.
export const visitChanged = async (tx: Tx, auth: AuthContext, encounterId: string): Promise<void> => {
  const review = await tx.billingReview.findUnique({ where: { encounterId }, select: { exportedAt: true, changedAfterExport: true, locationId: true } });
  if (review?.exportedAt && !review.changedAfterExport) {
    await tx.billingReview.update({ where: { encounterId }, data: { changedAfterExport: true } });
    for (const userId of await findRecipients(tx, auth.organizationId, review.locationId, "coding.manage", auth.userId)) {
      await createNotification(tx, userId, "BILLING", "Exported visit was changed", "A visit changed after it was exported for billing. Please check it again.", `/billing/checks?open=${encounterId}`);
    }
  }
  if (review) await checkVisit(tx, auth, encounterId);
};

// Checks the open visits of a patient again, for example after new insurance details.
export const patientChanged = async (tx: Tx, auth: AuthContext, patientId: string): Promise<void> => {
  const reviews = await tx.billingReview.findMany({ where: { encounter: { patientId }, status: { in: ["NEEDS_FIX", "READY"] } }, select: { encounterId: true }, orderBy: { encounterId: "asc" }, take: 100 });
  for (const { encounterId } of reviews) await checkVisit(tx, auth, encounterId);
};
