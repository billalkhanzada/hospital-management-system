import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, PlatformAdmin, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { checkEmail } from "../../common/email-check.js";
import { invalid } from "../../common/errors.js";
import { idPipe, validateInput, yupPipe } from "../../validators/yup.pipe.js";
import * as accounts from "./clinics.operations.js";
import * as schemas from "./clinics.schemas.js";
import * as operations from "./platform.operations.js";
import * as subscription from "./subscription.operations.js";

type Upload = { buffer: Buffer } | undefined;
const withLogo = () => UseInterceptors(FileInterceptor("logo", { limits: { fileSize: 1024 * 1024, files: 1 } }));

// A form with a logo sends its other fields as one JSON text named "details".
const readDetails = <T>(schema: Yup.Schema<T>, body: { details?: unknown }): Promise<T> => {
  try {
    return validateInput(schema, JSON.parse(String(body.details)));
  } catch {
    throw invalid("The form could not be read. Please try again.");
  }
};

@ApiTags("Platform administration")
@PlatformAdmin()
@Controller("platform")
export class PlatformController {
  @Get("clinics")
  clinics(@Query(yupPipe(operations.clinicQuerySchema)) query: Yup.InferType<typeof operations.clinicQuerySchema>) {
    return operations.listClinics(query);
  }

  @Post("clinics") @ApiConsumes("multipart/form-data") @withLogo()
  async create(@Auth() auth: AuthContext, @Body() body: { details?: unknown }, @UploadedFile() logo?: Upload) {
    return accounts.createClinic(auth, await readDetails(schemas.newClinicSchema, body), logo);
  }

  @Get("clinics/:id")
  clinic(@Param("id", idPipe) id: string) {
    return accounts.getClinic(id);
  }

  @Put("clinics/:id") @HttpCode(204) @ApiConsumes("multipart/form-data") @withLogo()
  async updateDetails(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body() body: { details?: unknown }, @UploadedFile() logo?: Upload) {
    return accounts.updateDetails(auth, id, await readDetails(schemas.clinicDetailsSchema, body), logo);
  }

  @Post("clinics/:id/welcome") @HttpCode(200) @YupBody(schemas.emailSchema)
  resendWelcome(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.emailSchema)) body: { email: string }) {
    return accounts.resendWelcome(auth, id, body.email);
  }

  @Post("email-check") @HttpCode(200) @YupBody(schemas.emailSchema)
  checkEmail(@Body(yupPipe(schemas.emailSchema)) body: { email: string }) {
    return checkEmail(body.email);
  }

  @Get("mail")
  mail() {
    return accounts.getMailState();
  }

  @Post("mail/test") @HttpCode(204)
  testMail(@Auth() auth: AuthContext) {
    return accounts.sendTestMail(auth);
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
}
