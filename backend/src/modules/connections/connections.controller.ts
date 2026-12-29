import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import * as operations from "./connections.operations.js";

@ApiTags("Connections")
@Controller("connections")
export class ConnectionsController {
  @RequirePermission("settings.manage") @Get()
  list(@Auth() auth: AuthContext) {
    return operations.listConnections(auth);
  }

  @RequirePermission("settings.manage") @Get("addresses")
  addresses(@Auth() auth: AuthContext) {
    return operations.listAddresses(auth);
  }

  @RequirePermission("settings.manage") @Put(":kind") @HttpCode(204)
  save(@Auth() auth: AuthContext, @Param("kind") kind: string, @Body() body: unknown) {
    return operations.saveConnection(auth, operations.toKind(kind), body);
  }

  @RequirePermission("settings.manage") @Post(":kind/test") @HttpCode(204)
  test(@Auth() auth: AuthContext, @Param("kind") kind: string) {
    return operations.testConnection(auth, operations.toKind(kind));
  }

  @RequirePermission("settings.manage") @Delete(":kind") @HttpCode(204)
  remove(@Auth() auth: AuthContext, @Param("kind") kind: string) {
    return operations.removeConnection(auth, operations.toKind(kind));
  }
}
