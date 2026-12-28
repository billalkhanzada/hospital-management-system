import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Query, Req } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import type * as Yup from "yup";
import { Auth, Public, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./interop.operations.js";

@ApiTags("API keys")
@RequirePermission("settings.manage")
@Controller("api-keys")
export class ApiKeysController {
  @Get()
  list(@Auth() auth: AuthContext) {
    return operations.listApiKeys(auth);
  }

  @RequirePermission("settings.manage", "locations.all", "patients.view", "encounters.view", "labs.view", "prescriptions.view") @Post() @YupBody(operations.apiKeySchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(operations.apiKeySchema)) body: { name: string }) {
    return operations.createApiKey(auth, body.name);
  }

  @Delete(":id") @HttpCode(204)
  revoke(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.revokeApiKey(auth, id);
  }
}

// Other systems sign in with an API key instead of a staff session.
@ApiTags("FHIR and HL7")
@Public()
@Controller("interop")
export class InteropController {
  @Get("fhir/metadata") @Header("Content-Type", "application/fhir+json")
  metadata() {
    return operations.describeServer();
  }

  @Get("fhir/:type") @Header("Content-Type", "application/fhir+json")
  async search(@Req() request: Request, @Param("type") type: string, @Query(yupPipe(operations.fhirQuerySchema)) query: Yup.InferType<typeof operations.fhirQuerySchema>) {
    return operations.searchFhir(await operations.identifyCaller(request), type, query);
  }

  @Post("hl7") @HttpCode(200) @Header("Content-Type", "application/hl7-v2")
  async hl7(@Req() request: Request, @Body() body: unknown) {
    return operations.receiveHl7(await operations.identifyCaller(request), body);
  }
}
