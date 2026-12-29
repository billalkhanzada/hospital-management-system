import { Body, Controller, Get, Header, Post, UploadedFile, UploadedFiles, UseInterceptors } from "@nestjs/common";
import { FileFieldsInterceptor, FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { requiredId } from "../../validators/fields.js";
import { yupPipe } from "../../validators/yup.pipe.js";
import { DOCUMENT_BATCH, DOCUMENT_LIMITS, importDocuments, type DocumentFiles } from "./documents-import.operations.js";
import { importVisits } from "./visits-import.operations.js";
import * as operations from "./imports.operations.js";

const checkSchema = Yup.object({ checkOnly: Yup.boolean().default(true) });
const importSchema = checkSchema.shape({ locationId: requiredId("Location") });

@ApiTags("Patients")
@Controller("patient-files")
export class ImportsController {
  @RequirePermission("patients.create", "patients.view") @Post("import") @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 5 } }))
  import(@Auth() auth: AuthContext, @UploadedFile() file: { buffer: Buffer } | undefined, @Body(yupPipe(importSchema)) body: Yup.InferType<typeof importSchema>) {
    return operations.importPatients(auth, file, body);
  }

  @RequirePermission("settings.manage", "audit.view") @Post("import-visits") @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 5 } }))
  importVisits(@Auth() auth: AuthContext, @UploadedFile() file: { buffer: Buffer } | undefined, @Body(yupPipe(importSchema)) body: Yup.InferType<typeof importSchema>) {
    return importVisits(auth, file, body);
  }

  @RequirePermission("settings.manage", "patients.documents") @Post("import-documents") @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileFieldsInterceptor([{ name: "file", maxCount: 1 }, { name: "documents", maxCount: DOCUMENT_BATCH }], DOCUMENT_LIMITS))
  importDocuments(@Auth() auth: AuthContext, @UploadedFiles() files: DocumentFiles | undefined, @Body(yupPipe(checkSchema)) body: Yup.InferType<typeof checkSchema>) {
    return importDocuments(auth, files, body);
  }

  @RequirePermission("patients.view", "audit.view") @Get("export") @Header("Content-Type", "text/csv; charset=utf-8") @Header("Content-Disposition", 'attachment; filename="patients.csv"')
  export(@Auth() auth: AuthContext) {
    return operations.exportPatients(auth);
  }
}
