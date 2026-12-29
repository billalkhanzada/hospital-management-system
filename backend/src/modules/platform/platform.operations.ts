import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { ADMIN_ROLE } from "../../common/permissions.js";
import { isTimezone } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import { OrganizationStatus } from "../../generated/prisma/enums.js";
import { choice, optionalText, requiredEmail, requiredText } from "../../validators/fields.js";
import { sendInvitation } from "../auth/auth.operations.js";
import { createOrganization } from "./create-organization.js";

export const newClinicSchema = Yup.object({
  clinicName: requiredText("Clinic group name", 120), firstName: requiredText("First name", 80), lastName: requiredText("Last name", 80), email: requiredEmail,
  timezone: Yup.string().required("Timezone is required").test("timezone", "Choose a valid timezone", (value) => isTimezone(value ?? "")),
});
export const clinicQuerySchema = Yup.object({ ...pageFields, search: optionalText("Search", 80), status: choice(OrganizationStatus, "Status") });
export const clinicSchema = Yup.object({ status: choice(OrganizationStatus, "Status").required("Status is required") });
type NewClinic = Yup.InferType<typeof newClinicSchema>;

const toSlug = (name: string): string => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "clinic"}-${Date.now().toString(36)}`;

// Opens a clinic group with its roles and starter forms, and invites its first admin by email.
export const openClinic = async (input: NewClinic): Promise<{ id: string; name: string }> => {
  if (await prisma.user.count({ where: { email: input.email } })) throw invalid("Please check the highlighted fields.", { email: "This email already has an account" });
  const { organization, roles } = await createOrganization({ name: input.clinicName, slug: toSlug(input.clinicName), timezone: input.timezone });
  const user = await prisma.user.create({ data: { organizationId: organization.id, email: input.email, firstName: input.firstName, lastName: input.lastName, roles: { create: { roleId: roles[ADMIN_ROLE] as string } } } });
  await sendInvitation(user, organization.name);
  return { id: organization.id, name: organization.name };
};

export const addClinic = async (auth: AuthContext, input: NewClinic): Promise<void> => {
  const { id } = await openClinic(input);
  await writeAudit(prisma, auth, "platform.clinic_created", "Organization", id);
};

// Lists clinic groups with counts only. Platform staff never see patient records here.
export const listClinics = async (query: Yup.InferType<typeof clinicQuerySchema>) => {
  const where = { status: query.status, name: query.search ? { contains: query.search } : undefined };
  const [items, total] = await Promise.all([
    prisma.organization.findMany({ where, select: { id: true, name: true, slug: true, status: true, createdAt: true, _count: { select: { users: true, locations: true, patients: true } } }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    prisma.organization.count({ where }),
  ]);
  return toPage(items, total, query);
};

// Pauses or reopens a clinic group. A paused group can be read but not changed.
export const updateClinic = async (auth: AuthContext, id: string, input: Yup.InferType<typeof clinicSchema>): Promise<void> => {
  if (id === auth.organizationId && input.status === "SUSPENDED") throw conflict("You cannot pause your own clinic group.");
  const changed = await prisma.organization.updateMany({ where: { id }, data: { status: input.status } });
  if (!changed.count) throw notFound("Clinic group");
  await writeAudit(prisma, auth, "platform.clinic_updated", "Organization", id, { status: input.status });
};
