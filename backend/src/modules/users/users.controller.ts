import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import type { AccountStatus } from "../../generated/prisma/enums.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./users.operations.js";
import * as schemas from "./users.schemas.js";

@ApiTags("Staff")
@Controller("users")
export class UsersController {
  @RequirePermission("users.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.userQuerySchema)) query: schemas.UserQuery) {
    return operations.listUsers(auth, query);
  }

  @RequirePermission("tasks.manage") @Get("assignees")
  assignees(@Auth() auth: AuthContext) {
    return operations.listAssignees(auth);
  }

  @RequirePermission("users.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getUser(auth, id);
  }

  @RequirePermission("users.manage") @Post() @YupBody(schemas.createUserSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.createUserSchema)) body: schemas.CreateUserInput) {
    return operations.createUser(auth, body);
  }

  @RequirePermission("users.manage") @Put(":id") @HttpCode(204) @YupBody(schemas.updateUserSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.updateUserSchema)) body: schemas.UpdateUserInput) {
    return operations.updateUser(auth, id, body);
  }

  @RequirePermission("users.manage") @Patch(":id/status") @HttpCode(204) @YupBody(schemas.userStatusSchema)
  setStatus(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.userStatusSchema)) body: { status: AccountStatus }) {
    return operations.setUserStatus(auth, id, body.status);
  }
}
