import type { Prisma } from "../generated/prisma/client.js";

// Reserves the next number for a clinic. The row lock prevents duplicates.
export const nextNumber = async (tx: Prisma.TransactionClient, organizationId: string, key: "patient" | "invoice"): Promise<string> => {
  const row = await tx.numberSequence.upsert({
    where: { organizationId_key: { organizationId, key } },
    create: { organizationId, key, value: 1 }, update: { value: { increment: 1 } },
  });
  return `${key === "patient" ? "P" : "INV"}-${String(row.value).padStart(6, "0")}`;
};
