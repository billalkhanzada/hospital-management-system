// DEMO DATA ONLY. Adds examples for stock, labs, packages, charts and online booking.
import { addDays, dateOnly, today } from "../src/common/time.js";
import { prisma } from "../src/database/prisma.js";

type Row = { id: string };
type Context = { organizationId: string; locations: { central: Row; north: Row; garden: Row }; patients: Row[]; doctors: Row[]; userId: string; adminId: string };

const day = today("Asia/Karachi");
const on = (offset: number): Date => dateOnly(addDays(day, offset)) as Date;

// Switches on online services and adds the platform plans.
const addClinicOptions = async ({ organizationId, locations, adminId }: Context): Promise<void> => {
  await prisma.organization.update({
    where: { id: organizationId },
    data: {
      planKey: "standard", onlineBookingOn: true, feedbackOn: true, phone: "+92 21 0000 0000", email: "hello@demo.test", address: "12 Example Road, Karachi", videoBaseUrl: "https://video.example.com", taxNumber: "DEMO-NTN", about: "A demo clinic for family medicine, teeth, skin and physiotherapy.",
      bookingNotice: "Please come 10 minutes early.", transferDetails: "JazzCash or Easypaisa: 0300 0000000 (demo, do not send money)",
    },
  });
  await prisma.location.update({ where: { id: locations.central.id }, data: { displayKey: "demo-waiting-room-screen" } });
  await prisma.user.update({ where: { id: adminId }, data: { isPlatformAdmin: true } });
  await prisma.plan.createMany({ skipDuplicates: true, data: [{ key: "starter", name: "Starter", monthlyPrice: "29.00", currency: "USD", maxStaff: 5, maxLocations: 1 }, { key: "standard", name: "Standard", monthlyPrice: "79.00", currency: "USD", maxStaff: 40, maxLocations: 10 }] });
};

const addStock = async ({ organizationId, locations, userId }: Context): Promise<void> => {
  const rows = [["GLOVE-M", "Gloves, medium", "box", 10, 40, 300], ["BOTOX-100", "Botulinum toxin 100 units", "vial", 3, 6, 45], ["LIDO-2", "Lidocaine 2%", "vial", 15, 8, 200], ["GAUZE", "Sterile gauze", "pack", 20, 60, null]] as const;
  for (const [sku, name, unit, reorderLevel, quantity, expires] of rows) {
    const item = await prisma.inventoryItem.create({ data: { organizationId, sku, name, unit, reorderLevel } });
    for (const location of [locations.central, locations.north]) {
      await prisma.stockBatch.create({ data: { itemId: item.id, locationId: location.id, lotNumber: `${sku}-L1`, expiresOn: expires === null ? null : on(expires), quantity, unitCost: "450.00", movements: { create: { type: "PURCHASE", quantity, recordedById: userId } } } });
    }
  }
};

const addLabs = async ({ organizationId, locations, patients, userId }: Context): Promise<void> => {
  const rows = [["HB", "Haemoglobin", "g/dL", 12, 16], ["WBC", "White blood cells", "10^9/L", 4, 11], ["GLUC", "Fasting glucose", "mg/dL", 70, 99], ["TSH", "TSH", "mIU/L", 0.4, 4]] as const;
  const tests: Awaited<ReturnType<typeof prisma.labTest.create>>[] = [];
  for (const [code, name, unit, low, high] of rows) tests.push(await prisma.labTest.create({ data: { organizationId, code, name, unit, low, high } }));
  const items = (values: (string | null)[]) => ({ create: tests.map((test, index) => ({ testId: test.id, name: test.name, unit: test.unit, low: test.low, high: test.high, value: values[index], flag: values[index] ? (index === 2 ? ("HIGH" as const) : ("NORMAL" as const)) : null, resultedAt: values[index] ? new Date() : null })) });
  const base = { organizationId, locationId: locations.central.id, patientId: patients[0]?.id as string, orderedById: userId };
  await prisma.labOrder.create({ data: { ...base, orderNumber: "LAB-000001", status: "COMPLETED", reviewedAt: new Date(), reviewedById: userId, items: items(["13.5", "7.2", "118", "2.1"]) } });
  await prisma.labOrder.create({ data: { ...base, orderNumber: "LAB-000002", items: items([null, null, null, null]) } });
};

const addClinicalExamples = async ({ organizationId, locations, patients, doctors, userId }: Context): Promise<void> => {
  const patientId = patients[0]?.id as string;
  const recordedById = userId;
  await prisma.vaccination.create({ data: { patientId, vaccine: "Influenza", dose: "Yearly", givenOn: on(-200), nextDueOn: on(165), recordedById } });
  await prisma.toothRecord.createMany({ data: [{ patientId, tooth: "16", surface: "O", finding: "Filling", status: "EXISTING", recordedById }, { patientId, tooth: "36", finding: "Crown", status: "PLANNED", recordedById }] });
  await prisma.outcomeScore.createMany({ data: [[-60, 48], [-30, 34], [-5, 22]].map(([offset, score]) => ({ patientId, tool: "ODI", score: score as number, measuredOn: on(offset as number), recordedById })) });
  await prisma.exercise.createMany({ data: [{ organizationId, name: "Bridge", instructions: "Lie on your back, bend your knees and lift your hips. Hold for 5 seconds." }, { organizationId, name: "Wall slide", instructions: "Stand with your back on a wall and slide your arms up slowly." }] });
  await prisma.carePlan.createMany({ data: [{ organizationId, kind: "PACKAGE", name: "10 physiotherapy sessions", price: "24000.00", sessions: 10, validDays: 180 }, { organizationId, kind: "MEMBERSHIP", name: "Family membership", price: "12000.00", discountPercent: 10, validDays: 365 }] });
  await prisma.insurer.create({ data: { organizationId, name: "Demo Health Panel", phone: "+92 21 0000 0001" } });
  await prisma.labCase.create({ data: { organizationId, locationId: locations.central.id, patientId, labName: "Demo Dental Lab", item: "Porcelain crown", teeth: "36", shade: "A2", sentOn: on(-3), dueOn: on(4) } });
  await prisma.recall.create({ data: { organizationId, locationId: locations.central.id, patientId, reason: "Dental check-up", dueOn: on(30), createdById: userId } });
  await prisma.waitlistEntry.create({ data: { organizationId, locationId: locations.central.id, patientId: patients[1]?.id as string, doctorId: doctors[0]?.id, fromDate: on(40), toDate: on(50), note: "Prefers mornings" } });
  await prisma.expense.createMany({ data: [["RENT", "Clinic rent", "150000.00", -10], ["UTILITIES", "Electricity", "38000.00", -6], ["SUPPLIES", "Dressings", "12500.00", -2]].map(([category, description, amount, offset]) => ({ organizationId, locationId: locations.central.id, category: category as string, description: description as string, amount: amount as string, spentOn: on(offset as number), recordedById })) });
};

export const addFeatures = async (context: Context): Promise<void> => {
  await addClinicOptions(context);
  await addStock(context);
  await addLabs(context);
  await addClinicalExamples(context);
};
