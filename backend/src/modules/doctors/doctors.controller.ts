import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import { getAvailability } from "../appointments/availability.operations.js";
import { doctorDetailsSchema, type DoctorDetailsInput } from "../users/users.schemas.js";
import * as operations from "./doctors.operations.js";
import * as schemas from "./doctors.schemas.js";

@ApiTags("Doctors")
@Controller("doctors")
export class DoctorsController {
  @RequirePermission("doctors.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.doctorQuerySchema)) query: schemas.DoctorQuery) {
    return operations.listDoctors(auth, query);
  }

  @RequirePermission("doctors.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getDoctor(auth, id);
  }

  @RequirePermission("doctors.view") @Get(":id/availability")
  availability(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Query(yupPipe(schemas.availabilitySchema)) query: schemas.AvailabilityQuery) {
    return getAvailability(auth, id, query);
  }

  @RequirePermission("doctors.manage") @Put(":id") @HttpCode(204) @YupBody(doctorDetailsSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(doctorDetailsSchema)) body: DoctorDetailsInput) {
    return operations.updateDoctor(auth, id, body);
  }

  @RequirePermission("schedules.manage") @Put(":id/schedule") @HttpCode(204) @YupBody(schemas.scheduleSchema)
  schedule(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.scheduleSchema)) body: schemas.ScheduleInput) {
    return operations.replaceSchedule(auth, id, body);
  }

  @RequirePermission("schedules.manage") @Post(":id/time-off") @YupBody(schemas.timeOffSchema)
  addTimeOff(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.timeOffSchema)) body: schemas.TimeOffInput) {
    return operations.addTimeOff(auth, id, body);
  }

  @RequirePermission("schedules.manage") @Delete(":id/time-off/:timeOffId") @HttpCode(204)
  removeTimeOff(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("timeOffId", idPipe) timeOffId: string) {
    return operations.removeTimeOff(auth, id, timeOffId);
  }
}
