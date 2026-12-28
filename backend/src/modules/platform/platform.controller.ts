import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, PlatformAdmin, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { requiredText } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./platform.operations.js";
import * as subscription from "./subscription.operations.js";

const choosePlanSchema = Yup.object({ planKey: requiredText("Plan", 40) });

@ApiTags("Platform administration")
@PlatformAdmin()
@Controller("platform")
export class PlatformController {
  @Get("clinics")
  clinics(@Query(yupPipe(operations.clinicQuerySchema)) query: Yup.InferType<typeof operations.clinicQuerySchema>) {
    return operations.listClinics(query);
  }

  @Patch("clinics/:id") @HttpCode(204) @YupBody(operations.clinicSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.clinicSchema)) body: Yup.InferType<typeof operations.clinicSchema>) {
    return operations.updateClinic(auth, id, body);
  }

  @Get("plans")
  plans() {
    return operations.listAllPlans();
  }

  @Put("plans") @HttpCode(204) @YupBody(operations.planSchema)
  savePlan(@Auth() auth: AuthContext, @Body(yupPipe(operations.planSchema)) body: Yup.InferType<typeof operations.planSchema>) {
    return operations.savePlan(auth, body);
  }
}

@ApiTags("Subscription")
@RequirePermission("settings.manage")
@Controller("subscription")
export class SubscriptionController {
  @Get()
  get(@Auth() auth: AuthContext) {
    return subscription.getSubscription(auth);
  }

  @Post("checkout") @HttpCode(200) @YupBody(choosePlanSchema)
  checkout(@Auth() auth: AuthContext, @Body(yupPipe(choosePlanSchema)) body: { planKey: string }) {
    return subscription.startSubscription(auth, body.planKey);
  }

  @Post("billing-page") @HttpCode(200)
  billing(@Auth() auth: AuthContext) {
    return subscription.openBillingPage(auth);
  }
}
