import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import { nextOpeningsSchema, type NextOpeningsQuery } from "../visit-types/visit-types.schemas.js";
import { findNextOpenings } from "./availability.operations.js";
import * as operations from "./appointments.operations.js";
import * as schemas from "./appointments.schemas.js";

@ApiTags("Appointments")
@Controller("appointments")
export class AppointmentsController {
  @RequirePermission("appointments.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.appointmentQuerySchema)) query: schemas.AppointmentQuery) {
    return operations.listAppointments(auth, query);
  }

  @RequirePermission("appointments.view") @Get("next-openings")
  nextOpenings(@Auth() auth: AuthContext, @Query(yupPipe(nextOpeningsSchema)) query: NextOpeningsQuery) {
    return findNextOpenings(auth, query);
  }

  @RequirePermission("appointments.view") @Get(":id/history")
  history(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listAppointmentHistory(auth, id);
  }

  @RequirePermission("appointments.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getAppointment(auth, id);
  }

  @RequirePermission("appointments.create") @Post() @YupBody(schemas.createAppointmentSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.createAppointmentSchema)) body: schemas.CreateAppointmentInput) {
    return operations.createAppointment(auth, body);
  }

  @RequirePermission("appointments.update") @Put(":id") @HttpCode(204) @YupBody(schemas.updateAppointmentSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.updateAppointmentSchema)) body: schemas.UpdateAppointmentInput) {
    return operations.updateAppointment(auth, id, body);
  }

  @RequirePermission("appointments.update") @Post(":id/reschedule") @HttpCode(204) @YupBody(schemas.rescheduleSchema)
  reschedule(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.rescheduleSchema)) body: schemas.RescheduleInput) {
    return operations.rescheduleAppointment(auth, id, body);
  }

  @RequirePermission("appointments.update") @Post(":id/status") @HttpCode(204) @YupBody(schemas.appointmentStatusSchema)
  setStatus(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.appointmentStatusSchema)) body: { status: schemas.NextStatus }) {
    return operations.setAppointmentStatus(auth, id, body.status);
  }

  @RequirePermission("appointments.update") @Post(":id/call") @HttpCode(204)
  call(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.callPatient(auth, id);
  }

  @RequirePermission("appointments.cancel") @Post(":id/cancel") @HttpCode(204) @YupBody(schemas.cancelSchema)
  cancel(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.cancelSchema)) body: { reason: string; wholeSeries: boolean }) {
    return operations.cancelAppointment(auth, id, body.reason, body.wholeSeries);
  }
}
