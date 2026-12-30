import { prisma } from "../../database/prisma.js";

// The company behind the product. It holds the owner accounts and has no patients, staff roles or branches.
export const findOwnerOrganization = () =>
  prisma.organization.upsert({ where: { slug: "caremint-owner" }, update: {}, create: { name: "Caremint", slug: "caremint-owner", isPlatform: true, timezone: "Asia/Karachi", currency: "PKR", specialties: [] } });
