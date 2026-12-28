import { Body, Controller, Get, Header, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { requiredId } from "../../validators/fields.js";
import { yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./imports.operations.js";

const importSchema = Yup.object({ locationId: requiredId("Location"), checkOnly: Yup.boolean().default(true) });

@ApiTags("Patients")
@Controller("patient-files")
export class ImportsController {
  @RequirePermission("patients.create", "patients.view") @Post("import") @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 5 } }))
  import(@Auth() auth: AuthContext, @UploadedFile() file: { buffer: Buffer } | undefined, @Body(yupPipe(importSchema)) body: Yup.InferType<typeof importSchema>) {
    return operations.importPatients(auth, file, body);
  }

  @RequirePermission("patients.view", "audit.view") @Get("export") @Header("Content-Type", "text/csv; charset=utf-8") @Header("Content-Disposition", 'attachment; filename="patients.csv"')
  export(@Auth() auth: AuthContext) {
    return operations.exportPatients(auth);
  }
}
