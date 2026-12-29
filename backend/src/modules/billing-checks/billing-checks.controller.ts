import { Body, Controller, Get, Header, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import type { Payer } from "../../generated/prisma/enums.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./billing-checks.operations.js";

@ApiTags("Billing preparation")
@Controller("billing-checks")
export class BillingChecksController {
  @RequirePermission("coding.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(operations.checkQuerySchema)) query: Yup.InferType<typeof operations.checkQuerySchema>) {
    return operations.listChecks(auth, query);
  }

  @RequirePermission("coding.view") @Get("exports")
  exports(@Auth() auth: AuthContext) {
    return operations.listExports(auth);
  }

  @RequirePermission("coding.manage") @Post("export") @HttpCode(200) @Header("Content-Type", "text/csv; charset=utf-8") @Header("Content-Disposition", 'attachment; filename="visits-for-billing.csv"') @YupBody(operations.exportSchema)
  export(@Auth() auth: AuthContext, @Body(yupPipe(operations.exportSchema)) body: Yup.InferType<typeof operations.exportSchema>) {
    return operations.exportVisits(auth, body);
  }

  @RequirePermission("coding.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getCheck(auth, id);
  }

  @RequirePermission("coding.manage") @Put(":id/codes") @HttpCode(204) @YupBody(operations.codesSchema)
  codes(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.codesSchema)) body: Yup.InferType<typeof operations.codesSchema>) {
    return operations.saveCodes(auth, id, body);
  }

  @RequirePermission("coding.manage") @Put(":id/payer") @HttpCode(204) @YupBody(operations.payerSchema)
  payer(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.payerSchema)) body: { payer: Payer }) {
    return operations.setPayer(auth, id, body.payer);
  }

  @RequirePermission("coding.manage") @Post(":id/hold") @HttpCode(204) @YupBody(operations.holdSchema)
  hold(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.holdSchema)) body: { reason: string }) {
    return operations.holdVisit(auth, id, body.reason);
  }

  @RequirePermission("coding.manage") @Post(":id/release") @HttpCode(204)
  release(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.releaseVisit(auth, id);
  }

  @RequirePermission("coding.manage") @Post(":id/send-fixes") @HttpCode(200)
  sendFixes(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.sendFixes(auth, id);
  }
}
