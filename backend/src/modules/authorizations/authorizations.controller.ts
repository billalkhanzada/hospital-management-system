import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import { authorizationDraftSchema, draftAuthorization } from "../ai/clinical-ai.operations.js";
import * as operations from "./authorizations.operations.js";

@ApiTags("Authorizations")
@Controller("authorizations")
export class AuthorizationsController {
  @RequirePermission("authorizations.manage") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(operations.authorizationQuerySchema)) query: Yup.InferType<typeof operations.authorizationQuerySchema>) {
    return operations.listAuthorizations(auth, query);
  }

  @RequirePermission("authorizations.manage") @Post() @YupBody(operations.authorizationSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(operations.authorizationSchema)) body: operations.AuthorizationInput) {
    return operations.saveAuthorization(auth, null, body);
  }

  @RequirePermission("authorizations.manage") @Put(":id") @YupBody(operations.authorizationSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.authorizationSchema)) body: operations.AuthorizationInput) {
    return operations.saveAuthorization(auth, id, body);
  }

  @RequirePermission("authorizations.manage") @Get(":id/gaps")
  gaps(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.findGaps(auth, id);
  }

  @RequirePermission("authorizations.manage", "ai.use", "encounters.view", "prescriptions.view", "patients.documents") @Post(":id/ai-draft") @HttpCode(200) @YupBody(authorizationDraftSchema)
  draft(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(authorizationDraftSchema)) body: { documentIds: string[] }) {
    return draftAuthorization(auth, id, body.documentIds);
  }
}
