import type { AuthContext } from "../../common/auth-context.js";
import { conflict } from "../../common/errors.js";
import { prisma } from "../../database/prisma.js";
import { isClosed } from "../auth/session.operations.js";

export const listPlans = () => prisma.plan.findMany({ where: { isActive: true }, orderBy: { monthlyPrice: "asc" } });

export const getSubscription = async (auth: AuthContext) => {
  const [organization, plans, staff, locations] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { status: true, planKey: true, trialEndsAt: true } }), listPlans(),
    prisma.user.count({ where: { organizationId: auth.organizationId, status: "ACTIVE" } }), prisma.location.count({ where: { organizationId: auth.organizationId, isActive: true } }),
  ]);
  return { ...organization, isReadOnly: isClosed(organization), plans, usage: { staff, locations } };
};

// Stops a clinic from adding more than its plan includes.
export const assertPlanAllows = async (organizationId: string, what: "staff" | "locations"): Promise<void> => {
  const { planKey } = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { planKey: true } });
  const plan = planKey ? await prisma.plan.findUnique({ where: { key: planKey } }) : null;
  if (!plan) return;
  const used = what === "staff" ? await prisma.user.count({ where: { organizationId, status: "ACTIVE" } }) : await prisma.location.count({ where: { organizationId, isActive: true } });
  const limit = what === "staff" ? plan.maxStaff : plan.maxLocations;
  if (used >= limit) throw conflict(`Your ${plan.name} plan includes ${limit} ${what === "staff" ? "active staff accounts" : "active locations"}. Choose a larger plan to add more.`);
};
