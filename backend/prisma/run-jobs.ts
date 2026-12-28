// Runs reminders and cleanup once. Useful for testing without waiting for the timer.
import { prisma } from "../src/database/prisma.js";
import { runMaintenance } from "../src/queues/reminders.js";

await runMaintenance();
console.log("Reminders and cleanup finished.");
await prisma.$disconnect();
