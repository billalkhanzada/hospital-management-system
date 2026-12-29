import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import type { ModuleKey } from "../../common/modules.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./settings.operations.js";
import * as schemas from "./settings.schemas.js";
import * as sync from "./sync.operations.js";
import type * as Yup from "yup";

@ApiTags("Settings")
@Controller()
export class SettingsController {
  @RequirePermission("settings.manage") @Get("settings")
  get(@Auth() auth: AuthContext) {
    return operations.getSettings(auth);
  }

  @RequirePermission("settings.manage") @Put("settings") @HttpCode(204) @YupBody(schemas.settingsSchema)
  update(@Auth() auth: AuthContext, @Body(yupPipe(schemas.settingsSchema)) body: schemas.SettingsInput) {
    return operations.updateSettings(auth, body);
  }

  @RequirePermission("settings.manage") @Put("settings/modules") @HttpCode(204) @YupBody(schemas.modulesSchema)
  modules(@Auth() auth: AuthContext, @Body(yupPipe(schemas.modulesSchema)) body: { modulesOff: ModuleKey[] }) {
    return operations.updateModules(auth, body.modulesOff);
  }

  @RequirePermission("settings.manage") @Put("settings/logo") @HttpCode(204) @ApiConsumes("multipart/form-data")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 1024 * 1024, files: 1 } }))
  logo(@Auth() auth: AuthContext, @UploadedFile() file?: { buffer: Buffer }) {
    return operations.saveLogo(auth, file);
  }

  @RequirePermission("settings.manage") @Get("integrations")
  integrations(@Auth() auth: AuthContext) {
    return operations.listIntegrations(auth);
  }

  @RequirePermission("settings.manage") @Put("integrations") @YupBody(schemas.integrationSchema)
  saveIntegration(@Auth() auth: AuthContext, @Body(yupPipe(schemas.integrationSchema)) body: schemas.IntegrationInput) {
    return operations.saveIntegration(auth, body);
  }

  @RequirePermission("settings.manage") @Delete("integrations/:id") @HttpCode(204)
  removeIntegration(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.deleteIntegration(auth, id);
  }

  @RequirePermission("settings.manage") @Get("sync-items")
  syncItems(@Auth() auth: AuthContext, @Query(yupPipe(sync.syncQuerySchema)) query: Yup.InferType<typeof sync.syncQuerySchema>) {
    return sync.listSyncItems(auth, query);
  }

  @RequirePermission("settings.manage") @Post("integrations/:id/run") @HttpCode(204)
  runIntegration(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return sync.syncNow(auth, id);
  }

  @RequirePermission("settings.manage") @Post("integrations/:id/retry") @HttpCode(204)
  retryIntegration(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return sync.retryFailed(auth, id);
  }

  @RequirePermission("audit.view") @Get("audit-logs")
  auditLogs(@Auth() auth: AuthContext, @Query(yupPipe(schemas.auditQuerySchema)) query: schemas.AuditQuery) {
    return operations.listAuditLogs(auth, query);
  }
}
