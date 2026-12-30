// Creates the product owner, who opens accounts for new clinics on the owner website.
// npm run owner:create -- --email you@company.com --first Sara --last Khan
// Add --remove to take the right away from an account.
import { parseArgs } from "node:util";
import * as Yup from "yup";
import { prisma } from "../src/database/prisma.js";
import { sendInvitation } from "../src/modules/auth/auth.operations.js";
import { findOwnerOrganization } from "../src/modules/platform/owner-organization.js";
import { requiredEmail, requiredText } from "../src/validators/fields.js";

const option = { type: "string" } as const;
const { values } = parseArgs({ options: { email: option, first: option, last: option, remove: { type: "boolean", default: false } } });
const email = await requiredEmail.validate(values.email);

if (values.remove) {
  const changed = await prisma.user.updateMany({ where: { email }, data: { isPlatformAdmin: false } });
  console.log(changed.count ? "The right was removed." : "No account uses this email.");
} else {
  const { first, last } = await Yup.object({ first: requiredText("--first", 80), last: requiredText("--last", 80) }).validate(values);
  if (await prisma.user.count({ where: { email } })) throw new Error("This email already has an account. Use another address for the owner.");
  const organization = await findOwnerOrganization();
  const user = await prisma.user.create({ data: { organizationId: organization.id, email, firstName: first, lastName: last, isPlatformAdmin: true } });
  await sendInvitation(user, { name: "Caremint", brandColor: organization.brandColor }, "owner");
  console.log(`Created the owner account. A link to choose a password was sent to ${email}.`);
}
// Gives an in-process email time to finish before exit.
setTimeout(() => process.exit(0), 3000);
