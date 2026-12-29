import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { invalid } from "../../common/errors.js";
import { sha256 } from "../../common/crypto.js";
import { toUtc } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { optionalText, requiredDate, requiredText } from "../../validators/fields.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { patientScope } from "../patients/patients.repository.js";
import { explain, readTable, type RowProblem } from "./imports.operations.js";

const COLUMNS = ["patient", "date", "doctorEmail", "reason", "notes", "diagnosisCode", "diagnosis", "visitId"] as const;
const NOON = 12 * 60;
const visitSchema = Yup.object({
  patient: requiredText("Patient", 60), date: requiredDate("Date").test("past", "The visit date must be in the past", (value) => !value || value <= new Date().toISOString().slice(0, 10)), doctorEmail: requiredText("Doctor email", 190), reason: requiredText("Reason", 255), notes: requiredText("Notes", 20_000),
  diagnosisCode: optionalText("Diagnosis code", 20), diagnosis: optionalText("Diagnosis", 255), visitId: optionalText("Visit ID", 60),
});

// Copies old visits from another system as signed records. Importing a file twice adds nothing twice.
export const importVisits = async (auth: AuthContext, file: { buffer: Buffer } | undefined, input: { locationId: string; checkOnly: boolean }) => {
  const location = await getActiveLocation(auth, input.locationId);
  const problems: RowProblem[] = [];
  let ready = 0;
  let known = 0;
  const rows = readTable(file, COLUMNS, COLUMNS.slice(0, 5), "visits");
  const doctors = await prisma.doctor.findMany({ where: { organizationId: auth.organizationId }, select: { id: true, specialty: true, userId: true, user: { select: { email: true } } } });
  for (const [index, row] of rows.entries()) {
    try {
      const visit = await validateInput(visitSchema, row);
      // Old systems keep their own patient number, so both numbers are accepted.
      const patient = await prisma.patient.findFirst({ where: { ...patientScope(auth), AND: [{ OR: [{ externalId: visit.patient }, { patientNumber: visit.patient }] }] }, select: { id: true } });
      if (!patient) throw invalid("No patient has this number. Import patients first.");
      const doctor = doctors.find((item) => item.user.email === visit.doctorEmail.toLowerCase());
      if (!doctor) throw invalid("No doctor has this email.");
      const importKey = sha256([patient.id, visit.visitId ?? `${visit.date}|${doctor.id}|${visit.reason}`].join("|"));
      if (await prisma.encounter.count({ where: { organizationId: auth.organizationId, importKey } })) { known += 1; continue; }
      ready += 1;
      if (input.checkOnly) continue;
      const startedAt = toUtc(visit.date, NOON, location.timezone);
      await prisma.encounter.create({
        data: {
          organizationId: auth.organizationId, locationId: location.id, patientId: patient.id, doctorId: doctor.id, specialty: doctor.specialty, status: "SIGNED", chiefComplaint: visit.reason, notes: visit.notes, startedAt, signedAt: startedAt, importKey,
          diagnoses: visit.diagnosis || visit.diagnosisCode ? { create: { code: visit.diagnosisCode, description: visit.diagnosis ?? visit.diagnosisCode ?? "", recordedById: auth.userId } } : undefined,
        },
      });
    } catch (error) {
      problems.push({ row: index + 2, message: explain(error) });
    }
  }
  if (!input.checkOnly) await writeAudit(prisma, auth, "visits.imported", "Encounter", null, { saved: ready, skipped: problems.length, known });
  // Every row of the file is counted once, so the numbers can be compared with the old system.
  return { rows: rows.length, ready, known, problems: problems.slice(0, 200), problemCount: problems.length };
};
