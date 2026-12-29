import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { sha256 } from "../../common/crypto.js";
import { invalid } from "../../common/errors.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { DocumentCategory } from "../../generated/prisma/enums.js";
import { choice, optionalDate, requiredText } from "../../validators/fields.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { detectType, storeDocument, type UploadedDocument } from "../patients/documents.operations.js";
import { patientScope } from "../patients/patients.repository.js";
import { explain, readTable, type RowProblem } from "./imports.operations.js";

const COLUMNS = ["patient", "fileName", "category", "date"] as const;
export const DOCUMENT_BATCH = 20;
export const DOCUMENT_LIMITS = { limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024, files: DOCUMENT_BATCH + 1, fields: 5 } };
const rowSchema = Yup.object({ patient: requiredText("Patient", 60), fileName: requiredText("File name", 190), category: choice(DocumentCategory, "Category").default("DOCUMENT"), date: optionalDate("Date") });
export type DocumentFiles = { file?: UploadedDocument[]; documents?: UploadedDocument[] };

// Accepts the words people see on screen, such as "Insurance card" or "X-ray".
const toCategory = (text: string): string | undefined => {
  const plain = text.toUpperCase().replace(/[^A-Z]/g, "");
  return plain ? (Object.values(DocumentCategory).find((value) => value.replace("_", "") === plain) ?? text) : undefined;
};

const nameOf = (file: UploadedDocument): string => Buffer.from(file.originalname, "latin1").toString("utf8").toLowerCase();

// Adds files from another system to their patients. The list says which file belongs to whom. A file is never added twice.
export const importDocuments = async (auth: AuthContext, files: DocumentFiles | undefined, input: { checkOnly: boolean }) => {
  const rows = readTable(files?.file?.[0], COLUMNS, COLUMNS.slice(0, 2), "documents");
  const uploads = new Map((files?.documents ?? []).map((file) => [nameOf(file), file]));
  const problems: RowProblem[] = [];
  let ready = 0;
  let known = 0;
  for (const [index, { category, ...row }] of rows.entries()) {
    try {
      const entry = await validateInput(rowSchema, { ...row, category: toCategory(category) });
      const patient = await prisma.patient.findFirst({ where: { ...patientScope(auth), AND: [{ OR: [{ externalId: entry.patient }, { patientNumber: entry.patient }] }] }, select: { id: true } });
      if (!patient) throw invalid("No patient has this number. Import patients first.");
      const file = uploads.get(entry.fileName.toLowerCase());
      if (!file) throw invalid(`"${entry.fileName}" was not chosen. Choose up to ${DOCUMENT_BATCH} files at a time.`);
      if (!detectType(file.buffer)) throw invalid("Only PDF, PNG and JPG files are allowed.");
      const importKey = sha256(`${patient.id}|${sha256(file.buffer.toString("base64"))}`);
      if (await prisma.patientDocument.count({ where: { importKey } })) { known += 1; continue; }
      ready += 1;
      if (!input.checkOnly) await storeDocument(auth, patient.id, file, { category: entry.category, takenOn: entry.date, importKey });
    } catch (error) {
      problems.push({ row: index + 2, message: explain(error) });
    }
  }
  if (!input.checkOnly) await writeAudit(prisma, auth, "documents.imported", "PatientDocument", null, { saved: ready, skipped: problems.length, known });
  return { rows: rows.length, ready, known, problems: problems.slice(0, 200), problemCount: problems.length };
};
