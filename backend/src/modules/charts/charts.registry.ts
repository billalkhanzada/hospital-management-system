import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { conflict, forbidden, invalid, notFound } from "../../common/errors.js";
import { dateOnly } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import { LetterType, ToothStatus } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalText, requiredDate, requiredId, requiredNumber, requiredText } from "../../validators/fields.js";
import { lockOpenEncounter } from "../encounters/encounters.operations.js";
import { encounterScope } from "../encounters/encounters.repository.js";
import { getActiveLocation } from "../locations/locations.operations.js";

const TEETH = [1, 2, 3, 4].flatMap((quadrant) => Array.from({ length: 8 }, (_, index) => `${quadrant}${index + 1}`));
export const SCORE_LIMITS: Record<string, number> = { ODI: 100, DASH: 100, NPRS: 10 };

const pastDate = (label: string) => requiredDate(label).test("past", `${label} cannot be in the future`, (value) => !value || value <= new Date(Date.now() + 14 * 3_600_000).toISOString().slice(0, 10));

// Six pocket depths in millimetres for each measured tooth.
const readings = Yup.mixed<Record<string, number[]>>((value): value is Record<string, number[]> => typeof value === "object" && value !== null && !Array.isArray(value)).required("Enter at least one tooth")
  .test("teeth", "Enter 6 depths from 0 to 15 mm for each tooth", (value) => {
    const rows = Object.entries(value ?? {});
    return rows.length > 0 && rows.every(([tooth, depths]) => TEETH.includes(tooth) && Array.isArray(depths) && depths.length === 6 && depths.every((depth) => Number.isInteger(depth) && depth >= 0 && depth <= 15));
  });

const schemas = {
  vaccinations: Yup.object({ vaccine: requiredText("Vaccine", 120), dose: optionalText("Dose", 40), givenOn: pastDate("Date given"), lotNumber: optionalText("Lot number", 60), nextDueOn: optionalDate("Next due date") }),
  teeth: Yup.object({ tooth: choice(TEETH, "Tooth").required("Tooth is required"), surface: optionalText("Surface", 20), finding: requiredText("Finding", 120), status: choice(ToothStatus, "Status").required("Status is required"), note: optionalText("Note", 255) }),
  perio: Yup.object({ readings, note: optionalText("Note", 500) }),
  scores: Yup.object({
    tool: choice(Object.keys(SCORE_LIMITS), "Score").required("Score is required"), measuredOn: pastDate("Date"),
    score: requiredNumber("Result", 0, 100).test("limit", "This is above the highest possible result", (value, context) => value <= (SCORE_LIMITS[String(context.parent.tool)] ?? 100)),
  }),
  "exercise-plans": Yup.object({
    title: requiredText("Title", 120),
    items: Yup.array().of(Yup.object({ exerciseId: requiredId("Exercise"), sets: requiredNumber("Sets", 1, 50).integer(), repetitions: requiredNumber("Repetitions", 1, 500).integer(), frequency: requiredText("How often", 80) })).min(1, "Add at least one exercise").max(30).required(),
  }),
  "lab-cases": Yup.object({ locationId: requiredId("Location"), labName: requiredText("Laboratory", 120), item: requiredText("Item", 150), teeth: optionalText("Teeth", 80), shade: optionalText("Shade", 30), sentOn: requiredDate("Sent date"), dueOn: optionalDate("Due date"), notes: optionalText("Notes", 500) }),
  letters: Yup.object({
    encounterId: requiredId("Visit"), type: choice(LetterType, "Type").required("Type is required"), recipient: optionalText("Addressed to", 190), body: requiredText("Text", 10_000), restFrom: optionalDate("Rest from"),
    restTo: optionalDate("Rest until").test("order", "Must not be before the first day", (value, context) => !value || !context.parent.restFrom || value >= context.parent.restFrom),
  }),
  "body-charts": Yup.object({
    encounterId: requiredId("Visit"),
    marks: Yup.array().of(Yup.object({ view: choice(["front", "back"], "View").required(), x: requiredNumber("Position", 0, 100), y: requiredNumber("Position", 0, 100), label: requiredText("Note", 120) })).min(1, "Mark at least one place").max(40).required(),
  }),
};

type Inputs = { [K in keyof typeof schemas]: Yup.InferType<(typeof schemas)[K]> };
type Context = { auth: AuthContext; patientId: string };
type Definition<K extends keyof Inputs> = { schema: (typeof schemas)[K]; list: (context: Context) => Promise<object[]>; create: (context: Context, input: Inputs[K]) => Promise<{ id: string }> };

const newest = { orderBy: { createdAt: "desc" as const }, take: 200 };
const doctorName = { select: { id: true, qualifications: true, licenseNumber: true, user: { select: { firstName: true, lastName: true } } } } as const;

// Copies names, instructions and videos so later edits do not change what a patient was given.
const expandExercises = async (auth: AuthContext, items: Inputs["exercise-plans"]["items"]) => {
  const exercises = await prisma.exercise.findMany({ where: { organizationId: auth.organizationId, id: { in: items.map((item) => item.exerciseId) } } });
  return items.map((item) => {
    const exercise = exercises.find((row) => row.id === item.exerciseId);
    if (!exercise) throw invalid("Choose an exercise from the list.", { items: "Choose an exercise from the list" });
    return { ...item, name: exercise.name, instructions: exercise.instructions, videoUrl: exercise.videoUrl };
  });
};

const assertVisit = async (auth: AuthContext, patientId: string, id: string): Promise<void> => {
  if (!(await prisma.encounter.count({ where: { id, patientId, ...encounterScope(auth) } }))) throw notFound("Visit");
};

// Records kept for a patient outside the visit notes.
export const CHARTS: { [K in keyof Inputs]: Definition<K> } = {
  vaccinations: {
    schema: schemas.vaccinations, list: ({ patientId }) => prisma.vaccination.findMany({ where: { patientId }, orderBy: { givenOn: "desc" } }),
    create: ({ auth, patientId }, input) => prisma.vaccination.create({ data: { ...input, givenOn: dateOnly(input.givenOn) as Date, nextDueOn: dateOnly(input.nextDueOn), patientId, recordedById: auth.userId } }),
  },
  teeth: {
    schema: schemas.teeth, list: ({ patientId }) => prisma.toothRecord.findMany({ where: { patientId }, orderBy: { createdAt: "desc" }, take: 500 }),
    create: ({ auth, patientId }, input) => prisma.toothRecord.create({ data: { ...input, patientId, recordedById: auth.userId } }),
  },
  perio: {
    schema: schemas.perio, list: ({ patientId }) => prisma.perioExam.findMany({ where: { patientId }, ...newest }),
    create: ({ auth, patientId }, input) => prisma.perioExam.create({ data: { ...input, patientId, recordedById: auth.userId } }),
  },
  scores: {
    schema: schemas.scores, list: ({ patientId }) => prisma.outcomeScore.findMany({ where: { patientId }, orderBy: { measuredOn: "asc" } }),
    create: ({ auth, patientId }, input) => prisma.outcomeScore.create({ data: { ...input, measuredOn: dateOnly(input.measuredOn) as Date, patientId, recordedById: auth.userId } }),
  },
  "exercise-plans": {
    schema: schemas["exercise-plans"], list: ({ patientId }) => prisma.exercisePlan.findMany({ where: { patientId }, ...newest }),
    create: async ({ auth, patientId }, input) => prisma.exercisePlan.create({ data: { title: input.title, items: await expandExercises(auth, input.items), patientId, createdById: auth.userId } }),
  },
  "lab-cases": {
    schema: schemas["lab-cases"], list: ({ patientId }) => prisma.labCase.findMany({ where: { patientId }, ...newest }),
    create: async ({ auth, patientId }, input) => {
      await getActiveLocation(auth, input.locationId);
      return prisma.labCase.create({ data: { ...input, sentOn: dateOnly(input.sentOn) as Date, dueOn: dateOnly(input.dueOn), patientId, organizationId: auth.organizationId } });
    },
  },
  letters: {
    schema: schemas.letters, list: ({ patientId }) => prisma.letter.findMany({ where: { patientId }, include: { doctor: doctorName }, ...newest }),
    create: async ({ auth, patientId }, input) => {
      if (!auth.doctorId) throw forbidden("Only doctors can write letters and certificates.");
      await assertVisit(auth, patientId, input.encounterId);
      if (input.type === "CERTIFICATE" && !(input.restFrom && input.restTo)) throw invalid("Please check the highlighted fields.", { restFrom: "Enter the rest period", restTo: "Enter the rest period" });
      return prisma.letter.create({ data: { ...input, restFrom: dateOnly(input.restFrom), restTo: dateOnly(input.restTo), patientId, organizationId: auth.organizationId, doctorId: auth.doctorId } });
    },
  },
  "body-charts": {
    schema: schemas["body-charts"], list: ({ patientId }) => prisma.bodyChart.findMany({ where: { encounter: { patientId } }, ...newest }),
    create: async ({ auth, patientId }, input) => {
      await assertVisit(auth, patientId, input.encounterId);
      return prisma.$transaction(async (tx) => {
        await lockOpenEncounter(tx, auth, input.encounterId);
        return tx.bodyChart.create({ data: { encounterId: input.encounterId, marks: input.marks, recordedById: auth.userId } });
      });
    },
  },
};
export type ChartKind = keyof typeof CHARTS;

// Moves a dental lab case forward. Finished cases never change.
export const LAB_CASE_FROM = { RECEIVED: ["SENT"], FITTED: ["RECEIVED"], CANCELLED: ["SENT", "RECEIVED"] } as const;
export const closedCase = () => conflict("This lab case can no longer be changed that way. Please refresh.");
