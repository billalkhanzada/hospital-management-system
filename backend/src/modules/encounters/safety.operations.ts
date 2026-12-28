import { DAY } from "../../common/time.js";
import type { Db } from "../../database/prisma.js";

export type SafetyWarning = { kind: "ALLERGY" | "INTERACTION" | "DUPLICATE"; severity: "MODERATE" | "SEVERE"; text: string };
type Item = { medicine: string; medicineId?: string | null };
type Known = { name: string; ingredients: string[]; allergyGroup: string | null };

const words = (text: string): string[] => text.toLowerCase().split(",").map((part) => part.trim()).filter(Boolean);
const mentions = (a: string, b: string): boolean => a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a));

// Matches prescribed names with the clinic's medicine list.
const describe = async (db: Db, organizationId: string, items: Item[]): Promise<Known[]> => {
  const listed = await db.medicine.findMany({ where: { organizationId, OR: [{ id: { in: items.flatMap((item) => item.medicineId ?? []) } }, { name: { in: items.map((item) => item.medicine) } }] } });
  return items.map((item) => {
    const match = listed.find((row) => row.id === item.medicineId) ?? listed.find((row) => row.name.toLowerCase() === item.medicine.toLowerCase());
    return { name: item.medicine, ingredients: match ? words(match.ingredients) : words(item.medicine), allergyGroup: match?.allergyGroup ?? null };
  });
};

// Lists medicines the patient is still taking.
const findCurrentItems = async (db: Db, patientId: string): Promise<Item[]> => {
  const [prescriptions, history] = await Promise.all([
    db.prescription.findMany({ where: { patientId, status: "ACTIVE", createdAt: { gt: new Date(Date.now() - 365 * DAY) } }, select: { createdAt: true, items: { select: { medicine: true, medicineId: true, durationDays: true } } } }),
    db.patientMedicalHistory.findMany({ where: { patientId, type: "MEDICATION", status: "ACTIVE" }, select: { title: true } }),
  ]);
  const running = prescriptions.flatMap(({ createdAt, items }) => items.filter((item) => createdAt.getTime() + item.durationDays * DAY > Date.now()));
  return [...running, ...history.map((entry) => ({ medicine: entry.title }))];
};

// Compares new medicines with allergies, each other and current medicines.
// It knows only what the clinic listed, so it supports the doctor and never replaces a check.
export const checkSafety = async (db: Db, organizationId: string, patientId: string, items: Item[]): Promise<SafetyWarning[]> => {
  const [added, current, allergies, interactions] = await Promise.all([
    describe(db, organizationId, items), findCurrentItems(db, patientId).then((rows) => describe(db, organizationId, rows)),
    db.patientMedicalHistory.findMany({ where: { patientId, type: "ALLERGY", status: "ACTIVE" }, select: { title: true } }), db.drugInteraction.findMany({ where: { organizationId } }),
  ]);
  const allergyWarnings = added.flatMap((medicine) => allergies
    .filter(({ title }) => [medicine.name, ...medicine.ingredients, medicine.allergyGroup ?? ""].some((name) => mentions(name.toLowerCase(), title.toLowerCase())))
    .map(({ title }): SafetyWarning => ({ kind: "ALLERGY", severity: "SEVERE", text: `Allergy to ${title} is on record. ${medicine.name} may cause a reaction.` })));
  const pairs = added.flatMap((medicine, index) => [...added.slice(index + 1), ...current].map((other) => [medicine, other] as const));
  const pairWarnings = pairs.flatMap(([a, b]): SafetyWarning[] => {
    const shared = a.ingredients.find((name) => b.ingredients.includes(name));
    const found = interactions.filter(({ first, second }) => (a.ingredients.includes(first) && b.ingredients.includes(second)) || (a.ingredients.includes(second) && b.ingredients.includes(first)));
    return [
      ...(shared ? [{ kind: "DUPLICATE" as const, severity: "MODERATE" as const, text: `${a.name} and ${b.name} both contain ${shared}.` }] : []),
      ...found.map((row) => ({ kind: "INTERACTION" as const, severity: row.severity, text: `${a.name} with ${b.name}: ${row.advice}` })),
    ];
  });
  return [...new Map([...allergyWarnings, ...pairWarnings].map((warning) => [warning.text, warning])).values()];
};
