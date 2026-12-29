import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import type { TaskStatus } from "../../generated/prisma/enums.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./tasks.operations.js";
import * as schemas from "./tasks.schemas.js";

@ApiTags("Tasks")
@Controller("tasks")
export class TasksController {
  @RequirePermission("tasks.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.taskQuerySchema)) query: schemas.TaskQuery) {
    return operations.listTasks(auth, query);
  }

  @RequirePermission("tasks.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getTask(auth, id);
  }

  @RequirePermission("tasks.manage") @Post() @YupBody(schemas.taskSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.taskSchema)) body: schemas.TaskInput) {
    return operations.createTask(auth, body);
  }

  @RequirePermission("tasks.manage") @Put(":id") @HttpCode(204) @YupBody(schemas.taskSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.taskSchema)) body: schemas.TaskInput) {
    return operations.updateTask(auth, id, body);
  }

  @RequirePermission("tasks.manage") @Post(":id/status") @HttpCode(204) @YupBody(schemas.taskStatusSchema)
  setStatus(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.taskStatusSchema)) body: { status: TaskStatus }) {
    return operations.setTaskStatus(auth, id, body.status);
  }

  @RequirePermission("tasks.manage") @Post(":id/claim") @HttpCode(204)
  claim(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.claimTask(auth, id);
  }

  @RequirePermission("tasks.manage") @Post(":id/comments") @YupBody(schemas.commentSchema)
  comment(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.commentSchema)) body: { text: string }) {
    return operations.addComment(auth, id, body.text);
  }
}
