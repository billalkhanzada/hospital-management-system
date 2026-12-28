import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./insurance.operations.js";

@ApiTags("Insurance")
@Controller()
export class InsuranceController {
  @RequirePermission("billing.view") @Get("patients/:id/policies")
  policies(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listPolicies(auth, id);
  }

  @RequirePermission("billing.update") @Put("patients/:id/policies") @HttpCode(204) @YupBody(operations.policySchema)
  savePolicy(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.policySchema)) body: Yup.InferType<typeof operations.policySchema>) {
    return operations.savePolicy(auth, id, body);
  }

  @RequirePermission("billing.view") @Get("claims")
  claims(@Auth() auth: AuthContext, @Query(yupPipe(operations.claimQuerySchema)) query: Yup.InferType<typeof operations.claimQuerySchema>) {
    return operations.listClaims(auth, query);
  }

  @RequirePermission("insurance.manage") @Post("invoices/:id/claims") @YupBody(operations.claimSchema)
  create(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.claimSchema)) body: Yup.InferType<typeof operations.claimSchema>) {
    return operations.createClaim(auth, id, body);
  }

  @RequirePermission("insurance.manage") @Patch("claims/:id") @HttpCode(204) @YupBody(operations.claimStatusSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.claimStatusSchema)) body: Yup.InferType<typeof operations.claimStatusSchema>) {
    return operations.setClaimStatus(auth, id, body);
  }
}
