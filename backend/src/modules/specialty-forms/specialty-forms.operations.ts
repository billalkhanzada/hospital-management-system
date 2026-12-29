import type { Prisma } from "../../generated/prisma/client.js";
import { randomUUID } from "node:crypto";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { SpecialtyFormInput } from "./specialty-forms.schemas.js";

const select = { id: true, key: true, version: true, name: true, specialty: true, fields: true, isActive: true, createdAt: true } as const satisfies Prisma.SpecialtyFormSelect;

// Lists the latest version of every form.
export const listForms = async (auth: AuthContext) => {
  const forms = await prisma.specialtyForm.findMany({ where: { organizationId: auth.organizationId }, select, orderBy: [{ specialty: "asc" }, { name: "asc" }, { version: "desc" }] });
  const latest = new Map<string, (typeof forms)[number]>();
  for (const form of forms) if ((latest.get(form.key)?.version ?? 0) < form.version) latest.set(form.key, form);
  return [...latest.values()];
};

export const createForm = async (auth: AuthContext, input: SpecialtyFormInput) => {
  const form = await prisma.specialtyForm.create({ data: { ...input, key: randomUUID(), organizationId: auth.organizationId }, select });
  await writeAudit(prisma, auth, "form.created", "SpecialtyForm", form.id);
  return form;
};

// Saves a change as a new version so earlier answers keep their questions.
export const reviseForm = async (auth: AuthContext, id: string, input: SpecialtyFormInput) => {
  const current = await prisma.specialtyForm.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!current) throw notFound("Form");
  if (current.specialty !== input.specialty) throw conflict("A form keeps its specialty. Create a new form instead.");
  return inTransaction(async (tx) => {
    const newer = await tx.specialtyForm.count({ where: { organizationId: auth.organizationId, key: current.key, version: { gt: current.version } } });
    if (newer) throw conflict("Someone else changed this form. Please refresh.");
    await tx.specialtyForm.update({ where: { id }, data: { isActive: false } });
    const form = await tx.specialtyForm.create({ data: { ...input, key: current.key, version: current.version + 1, organizationId: auth.organizationId }, select });
    await writeAudit(tx, auth, "form.revised", "SpecialtyForm", form.id, { version: form.version });
    return form;
  });
};
