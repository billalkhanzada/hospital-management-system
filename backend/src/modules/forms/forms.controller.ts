import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./forms.operations.js";
import { saveTranslations, translationsSchema, type FormTranslation } from "./translations.operations.js";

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

  @RequirePermission("patients.view") @Get("patient-forms")
  listAll(@Auth() auth: AuthContext, @Query(yupPipe(operations.intakeQuerySchema)) query: Yup.InferType<typeof operations.intakeQuerySchema>) {
    return operations.listIntake(auth, query);
  }

  @RequirePermission("patients.update") @Post("patient-forms/:id/correction") @HttpCode(200) @YupBody(operations.correctionSchema)
  correction(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.correctionSchema)) body: { note: string }) {
    return operations.requestCorrection(auth, id, body.note);
  }

  @RequirePermission("forms.manage") @Put("form-templates/:id/translations") @HttpCode(204) @YupBody(translationsSchema)
  translate(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(translationsSchema)) body: { translations: FormTranslation[] }) {
    return saveTranslations(auth, id, body.translations);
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
