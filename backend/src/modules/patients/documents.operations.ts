import { randomUUID } from "node:crypto";
import { createReadStream, type ReadStream } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { invalid, notFound } from "../../common/errors.js";
import { dateOnly } from "../../common/time.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import type { DocumentCategory } from "../../generated/prisma/enums.js";
import { getActivePatient, getPatient } from "./patients.operations.js";

export type DocumentDetails = { encounterId?: string | null; category?: DocumentCategory; bodyArea?: string | null; takenOn?: string | null };
export type UploadedDocument = { originalname: string; buffer: Buffer; size: number };

const uploadDir = resolve(env.UPLOAD_DIR);
const FILE_TYPES = [
  { mimeType: "application/pdf", extension: "pdf", signature: Buffer.from("%PDF-") },
  { mimeType: "image/png", extension: "png", signature: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { mimeType: "image/jpeg", extension: "jpg", signature: Buffer.from([0xff, 0xd8, 0xff]) },
];

// Detects the type from the file content, not from the name the browser sent.
export const detectType = (buffer: Buffer) => FILE_TYPES.find(({ signature }) => buffer.subarray(0, signature.length).equals(signature));

// Removes folders and control characters from a file name.
const cleanName = (name: string): string => {
  const readable = Buffer.from(name, "latin1").toString("utf8");
  return basename(readable.replaceAll("\\", "/")).replace(/[\p{Cc}"]/gu, "").slice(-180) || "document";
};

export const listDocuments = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.patientDocument.findMany({
    where: { patientId, archivedAt: null }, orderBy: { createdAt: "desc" },
    select: { id: true, fileName: true, mimeType: true, size: true, encounterId: true, category: true, bodyArea: true, takenOn: true, createdAt: true },
  });
};

// Checks and stores a file outside the public folder under a random name.
export const saveDocument = async (auth: AuthContext, patientId: string, file: UploadedDocument | undefined, details: DocumentDetails = {}) => {
  const { encounterId, category, bodyArea, takenOn } = details;
  await getActivePatient(auth, patientId);
  if (!file?.size) throw invalid("Choose a file to upload.", { file: "Choose a file to upload" });
  const type = detectType(file.buffer);
  if (!type) throw invalid("Only PDF, PNG and JPG files are allowed.", { file: "Only PDF, PNG and JPG files are allowed" });
  if (category && category !== "DOCUMENT" && type.extension === "pdf") throw invalid("Choose a PNG or JPG picture.", { file: "Choose a PNG or JPG picture" });
  if (encounterId && !(await prisma.encounter.count({ where: { id: encounterId, patientId } }))) throw notFound("Visit");
  const storedName = `${randomUUID()}.${type.extension}`;
  const path = join(uploadDir, storedName);
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path, file.buffer, { flag: "wx", mode: 0o600 });
  try {
    const document = await prisma.patientDocument.create({
      data: { patientId, encounterId, category, bodyArea, takenOn: dateOnly(takenOn), storedName, fileName: cleanName(file.originalname), mimeType: type.mimeType, size: file.size, uploadedById: auth.userId },
      select: { id: true, fileName: true },
    });
    await writeAudit(prisma, auth, "document.uploaded", "Patient", patientId, { documentId: document.id });
    return document;
  } catch (error) {
    await unlink(path).catch(() => undefined);
    throw error;
  }
};

const findDocument = async (auth: AuthContext, patientId: string, id: string) => {
  await getPatient(auth, patientId);
  const document = await prisma.patientDocument.findFirst({ where: { id, patientId, archivedAt: null } });
  if (!document) throw notFound("Document");
  return document;
};

// Opens a file for download and records who read it.
export const openDocument = async (auth: AuthContext, patientId: string, id: string): Promise<{ stream: ReadStream; fileName: string; mimeType: string }> => {
  const document = await findDocument(auth, patientId, id);
  await writeAudit(prisma, auth, "document.downloaded", "Patient", patientId, { documentId: id });
  return { stream: createReadStream(join(uploadDir, document.storedName)), fileName: document.fileName, mimeType: document.mimeType };
};

// Hides a document. The file stays on disk to preserve the record.
export const archiveDocument = async (auth: AuthContext, patientId: string, id: string): Promise<void> => {
  await findDocument(auth, patientId, id);
  await prisma.patientDocument.update({ where: { id }, data: { archivedAt: new Date() } });
  await writeAudit(prisma, auth, "document.archived", "Patient", patientId, { documentId: id });
};
