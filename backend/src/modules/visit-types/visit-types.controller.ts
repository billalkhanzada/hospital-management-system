import { Body, Controller, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./visit-types.operations.js";
import * as schemas from "./visit-types.schemas.js";

@ApiTags("Visit types and rooms")
@Controller()
export class VisitTypesController {
  @RequirePermission("appointments.view") @Get("visit-types")
  list(@Auth() auth: AuthContext) {
    return operations.listVisitTypes(auth);
  }

  @RequirePermission("schedules.manage") @Post("visit-types") @YupBody(schemas.visitTypeSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.visitTypeSchema)) body: schemas.VisitTypeInput) {
    return operations.saveVisitType(auth, null, body);
  }

  @RequirePermission("schedules.manage") @Put("visit-types/:id") @YupBody(schemas.visitTypeSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.visitTypeSchema)) body: schemas.VisitTypeInput) {
    return operations.saveVisitType(auth, id, body);
  }

  @RequirePermission("appointments.view") @Get("rooms")
  rooms(@Auth() auth: AuthContext) {
    return operations.listRooms(auth);
  }

  @RequirePermission("schedules.manage") @Post("rooms") @YupBody(schemas.roomSchema)
  createRoom(@Auth() auth: AuthContext, @Body(yupPipe(schemas.roomSchema)) body: schemas.RoomInput) {
    return operations.createRoom(auth, body);
  }

  @RequirePermission("schedules.manage") @Put("rooms/:id") @HttpCode(204) @YupBody(schemas.roomSchema)
  updateRoom(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.roomSchema)) body: schemas.RoomInput) {
    return operations.updateRoom(auth, id, body);
  }
}
