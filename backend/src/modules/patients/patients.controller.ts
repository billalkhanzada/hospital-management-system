import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query, StreamableFile, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { DocumentCategory, type HistoryStatus } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalId, optionalText } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as access from "./access.operations.js";
import * as duplicates from "./duplicates.operations.js";
import { exportRecord } from "./record-export.operations.js";
import * as documents from "./documents.operations.js";
import * as operations from "./patients.operations.js";
import * as schemas from "./patients.schemas.js";

const uploadBodySchema = Yup.object({ encounterId: optionalId("Visit"), category: choice(DocumentCategory, "Category").default("DOCUMENT"), bodyArea: optionalText("Body area", 80), takenOn: optionalDate("Date taken") });

@ApiTags("Patients")
@Controller("patients")
export class PatientsController {
  @RequirePermission("patients.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.patientQuerySchema)) query: schemas.PatientQuery) {
    return operations.listPatients(auth, query);
  }

  @RequirePermission("audit.view", "records.restricted") @Get("emergency-access")
  emergencyList(@Auth() auth: AuthContext) {
    return access.listEmergencyAccess(auth);
  }

  @RequirePermission("patients.view") @Post(":id/emergency-access") @HttpCode(200) @YupBody(schemas.emergencySchema)
  emergency(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.emergencySchema)) body: { reason: string }) {
    return access.openInEmergency(auth, id, body.reason);
  }

  @RequirePermission("records.restricted") @Put(":id/restricted") @HttpCode(204) @YupBody(schemas.restrictSchema)
  restrict(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.restrictSchema)) body: { isRestricted: boolean }) {
    return access.setRestricted(auth, id, body.isRestricted);
  }

  @RequirePermission("patients.view") @Get(":id/duplicates")
  duplicates(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return duplicates.listDuplicates(auth, id);
  }

  @RequirePermission("patients.update") @Post(":id/duplicates/:otherId/separate") @HttpCode(204)
  separate(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("otherId", idPipe) otherId: string) {
    return duplicates.keepSeparate(auth, id, otherId);
  }

  @RequirePermission("patients.view", "encounters.view", "patients.documents") @Get(":id/export")
  async export(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Query("format") format?: string) {
    const { body, type, fileName } = await exportRecord(auth, id, format === "json" ? "json" : "html");
    return new StreamableFile(Buffer.from(body), { type, disposition: `attachment; filename="${fileName}"` });
  }

  @RequirePermission("patients.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getPatient(auth, id);
  }

  @RequirePermission("patients.create") @Post() @YupBody(schemas.patientSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.patientSchema)) body: schemas.PatientInput) {
    return operations.createPatient(auth, body);
  }

  @RequirePermission("patients.update") @Put(":id") @HttpCode(204) @YupBody(schemas.patientSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.patientSchema)) body: schemas.PatientInput) {
    return operations.updatePatient(auth, id, body);
  }

  @RequirePermission("patients.archive") @Patch(":id/archive") @HttpCode(204) @YupBody(schemas.archiveSchema)
  archive(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.archiveSchema)) body: { archived: boolean }) {
    return operations.setPatientArchived(auth, id, body.archived);
  }

  @RequirePermission("patients.view", "encounters.view") @Get(":id/history")
  history(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listHistory(auth, id);
  }

  @RequirePermission("encounters.update") @Post(":id/history") @YupBody(schemas.historySchema)
  addHistory(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.historySchema)) body: schemas.HistoryInput) {
    return operations.addHistory(auth, id, body);
  }

  @RequirePermission("encounters.update") @Patch(":id/history/:entryId") @HttpCode(204) @YupBody(schemas.historyStatusSchema)
  setHistoryStatus(
    @Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("entryId", idPipe) entryId: string,
    @Body(yupPipe(schemas.historyStatusSchema)) body: { status: HistoryStatus },
  ) {
    return operations.setHistoryStatus(auth, id, entryId, body.status);
  }

  @RequirePermission("patients.documents") @Get(":id/documents")
  listDocuments(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return documents.listDocuments(auth, id);
  }

  @RequirePermission("patients.documents") @Post(":id/documents") @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("file", documents.UPLOAD_LIMITS))
  upload(
    @Auth() auth: AuthContext, @Param("id", idPipe) id: string,
    @UploadedFile() file: documents.UploadedDocument | undefined, @Body(yupPipe(uploadBodySchema)) body: Yup.InferType<typeof uploadBodySchema>,
  ) {
    return documents.saveDocument(auth, id, file, body);
  }

  @RequirePermission("patients.documents") @Get(":id/documents/:documentId")
  async download(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("documentId", idPipe) documentId: string) {
    const { content, fileName, mimeType } = await documents.openDocument(auth, id, documentId);
    return new StreamableFile(content, { type: mimeType, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}` });
  }

  @RequirePermission("patients.documents") @Patch(":id/documents/:documentId/archive") @HttpCode(204)
  archiveDocument(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("documentId", idPipe) documentId: string) {
    return documents.archiveDocument(auth, id, documentId);
  }
}
