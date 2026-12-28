import { Body, Controller, Get, Param, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, SignedIn, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./specialty-forms.operations.js";
import { specialtyFormSchema, type SpecialtyFormInput } from "./specialty-forms.schemas.js";

@ApiTags("Specialty forms")
@Controller("specialty-forms")
export class SpecialtyFormsController {
  // Form questions contain no patient data.
  @SignedIn() @Get()
  list(@Auth() auth: AuthContext) {
    return operations.listForms(auth);
  }

  @RequirePermission("forms.manage") @Post() @YupBody(specialtyFormSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(specialtyFormSchema)) body: SpecialtyFormInput) {
    return operations.createForm(auth, body);
  }

  @RequirePermission("forms.manage") @Put(":id") @YupBody(specialtyFormSchema)
  revise(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(specialtyFormSchema)) body: SpecialtyFormInput) {
    return operations.reviseForm(auth, id, body);
  }
}
