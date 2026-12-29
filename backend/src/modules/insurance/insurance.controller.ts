import { Body, Controller, Get, HttpCode, Param, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./insurance.operations.js";

@ApiTags("Insurance")
@Controller()
export class InsuranceController {
  @RequirePermission("insurance.view") @Get("patients/:id/policies")
  policies(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listPolicies(auth, id);
  }

  @RequirePermission("insurance.update") @Put("patients/:id/policies") @HttpCode(204) @YupBody(operations.policySchema)
  savePolicy(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.policySchema)) body: Yup.InferType<typeof operations.policySchema>) {
    return operations.savePolicy(auth, id, body);
  }
}
