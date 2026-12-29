import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { invalid } from "../../common/errors.js";
import { dateOnly } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { optionalDate, requiredId, requiredNumber, requiredText } from "../../validators/fields.js";
import { patientChanged } from "../billing-checks/check-visit.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";

export const policySchema = Yup.object({ insurerId: requiredId("Insurer"), policyNumber: requiredText("Policy number", 60), coveragePercent: requiredNumber("Coverage", 1, 100), expiresOn: optionalDate("Expiry date") });

export const listPolicies = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.insurancePolicy.findMany({ where: { patientId }, include: { insurer: { select: { id: true, name: true } } } });
};

// Saves the policy a patient has with one insurer.
export const savePolicy = async (auth: AuthContext, patientId: string, input: Yup.InferType<typeof policySchema>): Promise<void> => {
  await getActivePatient(auth, patientId);
  if (!(await prisma.insurer.count({ where: { id: input.insurerId, organizationId: auth.organizationId, isActive: true } }))) throw invalid("Choose a listed insurer.", { insurerId: "Choose a listed insurer" });
  const data = { ...input, expiresOn: dateOnly(input.expiresOn) };
  await prisma.insurancePolicy.upsert({ where: { patientId_insurerId: { patientId, insurerId: input.insurerId } }, create: { ...data, patientId }, update: data });
  await writeAudit(prisma, auth, "insurance.policy_saved", "Patient", patientId);
  await inTransaction((tx) => patientChanged(tx, auth, patientId));
};

