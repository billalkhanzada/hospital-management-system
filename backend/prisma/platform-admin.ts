// Lets an existing account manage all clinics, or removes that right.
// npm run platform:admin -- --email you@company.com [--remove]
import { parseArgs } from "node:util";
import { prisma } from "../src/database/prisma.js";

const { values } = parseArgs({ options: { email: { type: "string" }, remove: { type: "boolean", default: false } } });
if (!values.email) throw new Error("Pass --email with the address of an existing account.");
const changed = await prisma.user.updateMany({ where: { email: values.email.toLowerCase() }, data: { isPlatformAdmin: !values.remove } });
console.log(changed.count ? "Saved. Sign in again to see the change." : "No account uses this email.");
await prisma.$disconnect();
