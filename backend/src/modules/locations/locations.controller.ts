import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./locations.operations.js";
import { locationSchema, locationStatusSchema, type LocationInput } from "./locations.schemas.js";

@ApiTags("Locations")
@Controller("locations")
export class LocationsController {
  @RequirePermission("locations.view") @Get()
  list(@Auth() auth: AuthContext) {
    return operations.listLocations(auth);
  }

  @RequirePermission("locations.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getLocation(auth, id);
  }

  @RequirePermission("locations.manage") @Post() @YupBody(locationSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(locationSchema)) body: LocationInput) {
    return operations.createLocation(auth, body);
  }

  @RequirePermission("locations.manage") @Put(":id") @YupBody(locationSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(locationSchema)) body: LocationInput) {
    return operations.updateLocation(auth, id, body);
  }

  @RequirePermission("locations.manage") @Post(":id/screen")
  screen(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.renewDisplayKey(auth, id);
  }

  @RequirePermission("locations.manage") @Patch(":id/status") @HttpCode(204) @YupBody(locationStatusSchema)
  setStatus(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(locationStatusSchema)) body: { isActive: boolean }) {
    return operations.setLocationStatus(auth, id, body.isActive);
  }
}
