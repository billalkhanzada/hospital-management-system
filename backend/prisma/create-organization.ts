// Creates a real clinic and emails its first administrator a link to set a password.
// npm run org:create -- --name "My Clinic" --email owner@clinic.com --first Sara --last Khan --timezone Asia/Karachi --currency PKR
import { parseArgs } from "node:util";
import * as Yup from "yup";
import { isTimezone } from "../src/common/time.js";
import { prisma } from "../src/database/prisma.js";
import { sendInvitation } from "../src/modules/auth/auth.operations.js";
import { requiredEmail, requiredText } from "../src/validators/fields.js";
import { createOrganization } from "../src/modules/platform/create-organization.js";

const schema = Yup.object({
  name: requiredText("--name", 150), email: requiredEmail, first: requiredText("--first", 80), last: requiredText("--last", 80),
  timezone: Yup.string().required("--timezone is required").test("tz", "--timezone is not valid", (value) => isTimezone(value ?? "")),
  currency: Yup.string().uppercase().length(3, "--currency needs 3 letters").required("--currency is required"),
});
const option = { type: "string" } as const;
const { values } = parseArgs({ options: { name: option, email: option, first: option, last: option, timezone: option, currency: option } });
const input = await schema.validate(values, { abortEarly: false });

const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60)}-${Date.now().toString(36)}`;
const { organization, roles } = await createOrganization({ name: input.name, slug, timezone: input.timezone, currency: input.currency });
const user = await prisma.user.create({
  data: { organizationId: organization.id, email: input.email, firstName: input.first, lastName: input.last, roles: { create: { roleId: roles["Super Admin"] as string } } },
});
await sendInvitation(user, organization.name);
console.log(`Created ${organization.name}. An invitation was queued for ${input.email}.`);
// Gives an in-process email time to finish before exit.
setTimeout(() => process.exit(0), 3000);
