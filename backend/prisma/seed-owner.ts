import { DAY } from "../src/common/time.js";
import { prisma } from "../src/database/prisma.js";
import { createOrganization } from "../src/modules/platform/create-organization.js";
import { findOwnerOrganization } from "../src/modules/platform/owner-organization.js";

const CLINICS = [
  { name: "Green Valley Care (Demo)", slug: "demo-green-valley", city: "Lahore", brandColor: "#2f6b3c", status: "TRIAL" as const, planKey: null, admin: ["Rida", "Hashmi", "greenvalley"], branches: [["Gulberg", "GULBERG"], ["Johar Town", "JOHAR"]] },
  { name: "Noor Dental (Demo)", slug: "demo-noor-dental", city: "Islamabad", brandColor: "#7a2f5b", status: "ACTIVE" as const, planKey: null, admin: ["Asad", "Mehmood", "noordental"], branches: [["Blue Area", "BLUE"]] },
] as const;

// Adds the product owner and two small clinics, so the owner's list is not empty.
export const addOwner = async (passwordHash: string, timezone: string): Promise<void> => {
  const owner = await findOwnerOrganization();
  await prisma.user.create({ data: { organizationId: owner.id, email: "caremint@demo.test", passwordHash, firstName: "Caremint", lastName: "Owner", isPlatformAdmin: true } });
  for (const { admin: [firstName, lastName, email], branches, ...details } of CLINICS) {
    const { organization } = await createOrganization(
      { ...details, timezone, currency: "PKR", phone: "+92 42 0000 0000", whatsapp: "+92 300 0000000", email: `${email}.office@demo.test`, address: "1 Example Street", trialEndsAt: details.status === "TRIAL" ? new Date(Date.now() + 14 * DAY) : null, staffNeedTwoStep: false },
      { email: `${email}@demo.test`, passwordHash, firstName, lastName },
    );
    for (const [name, code] of branches) {
      await prisma.location.create({ data: { organizationId: organization.id, name, code, city: details.city, address: "1 Example Street", phone: "+92 42 0000 0000", timezone, hours: { create: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: 540, closesAt: 1080 })) } } });
    }
  }
};
