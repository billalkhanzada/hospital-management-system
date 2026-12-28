import { Body, Controller, Get, HttpCode, Param, Patch, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { choice } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./plans.operations.js";

const statusSchema = Yup.object({ status: choice(["ACCEPTED", "DECLINED"] as const, "Status").required("Status is required") });

@ApiTags("Packages and estimates")
@Controller()
export class PlansController {
  @RequirePermission("billing.view") @Get("patients/:id/plans")
  plans(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listPatientPlans(auth, id);
  }

  @RequirePermission("billing.create") @Post("patients/:id/plans") @YupBody(operations.sellPlanSchema)
  sell(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.sellPlanSchema)) body: Yup.InferType<typeof operations.sellPlanSchema>) {
    return operations.sellPlan(auth, id, body);
  }

  @RequirePermission("billing.update") @Post("patient-plans/:id/use") @YupBody(operations.usePlanSchema)
  use(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.usePlanSchema)) body: { note?: string | null }) {
    return operations.usePlan(auth, id, body.note);
  }

  @RequirePermission("billing.view") @Get("patients/:id/estimates")
  estimates(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listEstimates(auth, id);
  }

  @RequirePermission("billing.create") @Post("patients/:id/estimates") @YupBody(operations.estimateSchema)
  createEstimate(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.estimateSchema)) body: Yup.InferType<typeof operations.estimateSchema>) {
    return operations.createEstimate(auth, id, body);
  }

  @RequirePermission("billing.create") @Patch("estimates/:id") @HttpCode(204) @YupBody(statusSchema)
  estimateStatus(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(statusSchema)) body: { status: "ACCEPTED" | "DECLINED" }) {
    return operations.setEstimateStatus(auth, id, body.status);
  }

  @RequirePermission("billing.create") @Post("estimates/:id/invoice")
  invoice(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.invoiceEstimate(auth, id);
  }
}
