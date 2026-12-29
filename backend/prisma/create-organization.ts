// Creates a real clinic group and emails its first administrator a link to set a password.
// npm run org:create -- --name "My Clinic" --email owner@clinic.com --first Sara --last Khan --timezone America/New_York
import { parseArgs } from "node:util";
import { newClinicSchema, openClinic } from "../src/modules/platform/platform.operations.js";

const option = { type: "string" } as const;
const { values } = parseArgs({ options: { name: option, email: option, first: option, last: option, timezone: option } });
const input = await newClinicSchema.validate({ clinicName: values.name, email: values.email, firstName: values.first, lastName: values.last, timezone: values.timezone }, { abortEarly: false });
const { name } = await openClinic(input);
console.log(`Created ${name}. An invitation was queued for ${input.email}.`);
// Gives an in-process email time to finish before exit.
setTimeout(() => process.exit(0), 3000);
