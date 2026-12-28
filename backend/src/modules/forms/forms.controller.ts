import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./forms.operations.js";

@ApiTags("Patient forms")
@Controller()
export class FormsController {
  @RequirePermission("patients.view") @Get("patients/:id/forms")
  list(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listForms(auth, id);
  }

  @RequirePermission("patients.update") @Post("patients/:id/forms") @YupBody(operations.sendFormSchema)
  send(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.sendFormSchema)) body: Yup.InferType<typeof operations.sendFormSchema>) {
    return operations.sendForm(auth, id, body);
  }

  @RequirePermission("patients.documents") @Get("patient-forms/:id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getForm(auth, id);
  }

  @RequirePermission("patients.documents") @Post("patient-forms/:id/cancel") @HttpCode(204)
  cancel(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.cancelForm(auth, id);
  }
}
