import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, PlatformAdmin, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./platform.operations.js";

@ApiTags("Clinic groups")
@PlatformAdmin()
@Controller("platform")
export class PlatformController {
  @Get("clinics")
  clinics(@Query(yupPipe(operations.clinicQuerySchema)) query: Yup.InferType<typeof operations.clinicQuerySchema>) {
    return operations.listClinics(query);
  }

  @Post("clinics") @HttpCode(204) @YupBody(operations.newClinicSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(operations.newClinicSchema)) body: Yup.InferType<typeof operations.newClinicSchema>) {
    return operations.addClinic(auth, body);
  }

  @Patch("clinics/:id") @HttpCode(204) @YupBody(operations.clinicSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.clinicSchema)) body: Yup.InferType<typeof operations.clinicSchema>) {
    return operations.updateClinic(auth, id, body);
  }
}
