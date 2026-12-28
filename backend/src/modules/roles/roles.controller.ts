import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./roles.operations.js";
import { roleSchema, type RoleInput } from "./roles.schemas.js";

@ApiTags("Roles and permissions")
@Controller("roles")
export class RolesController {
  @RequirePermission("users.view") @Get()
  list(@Auth() auth: AuthContext) {
    return operations.listRoles(auth);
  }

  @RequirePermission("roles.manage") @Get("permissions")
  permissions() {
    return operations.listPermissions();
  }

  @RequirePermission("roles.manage") @Post() @YupBody(roleSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(roleSchema)) body: RoleInput) {
    return operations.createRole(auth, body);
  }

  @RequirePermission("roles.manage") @Put(":id") @HttpCode(204) @YupBody(roleSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(roleSchema)) body: RoleInput) {
    return operations.updateRole(auth, id, body);
  }

  @RequirePermission("roles.manage") @Delete(":id") @HttpCode(204)
  remove(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.deleteRole(auth, id);
  }
}
