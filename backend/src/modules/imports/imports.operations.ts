import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { invalid } from "../../common/errors.js";
import { toCsv } from "../../common/csv.js";
import { prisma } from "../../database/prisma.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { createPatient } from "../patients/patients.operations.js";
import { patientScope } from "../patients/patients.repository.js";
import { patientSchema } from "../patients/patients.schemas.js";

const COLUMNS = ["firstName", "lastName", "dateOfBirth", "gender", "phone", "email", "address", "city", "bloodGroup", "emergencyName", "emergencyPhone", "emergencyRelation", "guardianName", "guardianPhone", "guardianRelation", "externalId", "notes"] as const;
const MAX_ROWS = 2000;

// Reads CSV text, including quoted cells with commas and line breaks.
export const parseCsv = (text: string): string[][] => {
  const separator = (text.split(/\r?\n/, 1)[0] ?? "").includes(";") ? ";" : ",";
  const rows: string[][] = [[""]];
  let isQuoted = false;
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index] as string;
    const row = rows[rows.length - 1] as string[];
    const last = row.length - 1;
    if (character === '"') {
      if (isQuoted && source[index + 1] === '"') { row[last] += '"'; index += 1; } else isQuoted = !isQuoted;
    } else if (character === separator && !isQuoted) row.push("");
    else if (character === "\n" && !isQuoted) rows.push([""]);
    else row[last] += character;
  }
  return rows.filter((row) => row.some((cell) => cell.trim()));
};

const toKey = (heading: string): string => heading.toLowerCase().replace(/[^a-z]/g, "");
export type RowProblem = { row: number; message: string };

// Dates may be 1990-05-31 or 31/05/1990.
const toDate = (value = ""): string => {
  const local = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return local ? `${local[3]}-${local[2]?.padStart(2, "0")}-${local[1]?.padStart(2, "0")}` : value;
};

// Reads an uploaded CSV file into rows with known column names.
export const readTable = <Column extends string>(file: { buffer: Buffer } | undefined, columns: readonly Column[], needed: readonly Column[], what: string): Record<Column, string>[] => {
  if (!file?.buffer.length) throw invalid("Choose a CSV file.", { file: "Choose a CSV file" });
  if (file.buffer.includes(0)) throw invalid("This is not a CSV file. In Excel choose Save as, then CSV UTF-8.", { file: "Save the file as CSV UTF-8 first" });
  const [headings = [], ...rows] = parseCsv(file.buffer.toString("utf8"));
  const positions = columns.map((column) => headings.findIndex((heading) => toKey(heading) === column.toLowerCase()));
  const missing = needed.filter((column) => positions[columns.indexOf(column)] === -1);
  if (missing.length) throw invalid(`The file needs these columns: ${missing.join(", ")}.`);
  if (!rows.length || rows.length > MAX_ROWS) throw invalid(`The file needs 1 to ${MAX_ROWS} ${what}.`);
  return rows.map((row) => Object.fromEntries(columns.map((column, index) => {
    const value = positions[index] === -1 ? "" : (row[positions[index] as number] ?? "").trim().replace(/^'(?=[=+\-@])/, "");
    return [column, /^date/i.test(column) ? toDate(value) : value];
  })) as Record<Column, string>);
};

const readRows = (file: { buffer: Buffer } | undefined) =>
  readTable(file, COLUMNS, COLUMNS.slice(0, 5), "patients").map((values) => {
    const gender = values.gender.toUpperCase();
    return { ...values, gender: ({ M: "MALE", F: "FEMALE" } as Record<string, string>)[gender] ?? gender };
  });

export const explain = (error: unknown): string => {
  const response = (error as { getResponse?: () => { message?: string; fields?: Record<string, string> } }).getResponse?.();
  if (!response) throw error;
  return Object.values(response.fields ?? {}).join(". ") || response.message || "Could not be saved";
};

// Checks or saves a patient list. Good rows are saved even when others have problems.
export const importPatients = async (auth: AuthContext, file: { buffer: Buffer } | undefined, input: { locationId: string; checkOnly: boolean }): Promise<{ rows: number; ready: number; problems: RowProblem[]; problemCount: number }> => {
  await getActiveLocation(auth, input.locationId);
  const problems: RowProblem[] = [];
  let ready = 0;
  const rows = readRows(file);
  for (const [index, row] of rows.entries()) {
    try {
      const patient = await validateInput(patientSchema, { ...row, locationId: input.locationId });
      if (!input.checkOnly) await createPatient(auth, patient);
      ready += 1;
    } catch (error) {
      problems.push({ row: index + 2, message: explain(error) });
    }
  }
  if (!input.checkOnly) await writeAudit(prisma, auth, "patients.imported", "Patient", null, { saved: ready, skipped: problems.length });
  return { rows: rows.length, ready, problems: problems.slice(0, 200), problemCount: problems.length };
};

export const exportPatients = async (auth: AuthContext): Promise<string> => {
  const patients = await prisma.patient.findMany({ where: { ...patientScope(auth), archivedAt: null }, orderBy: { patientNumber: "asc" }, take: 50_000 });
  await writeAudit(prisma, auth, "patients.exported", "Patient", null, { count: patients.length });
  return toCsv([["patientNumber", ...COLUMNS], ...patients.map((patient) => [patient.patientNumber, ...COLUMNS.map((column) => (column === "dateOfBirth" ? patient.dateOfBirth.toISOString().slice(0, 10) : patient[column]))])]);
};
