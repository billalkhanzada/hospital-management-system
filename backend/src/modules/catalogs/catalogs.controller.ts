import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, SignedIn, type AuthContext } from "../../common/auth-context.js";
import { idPipe } from "../../validators/yup.pipe.js";
import * as operations from "./catalogs.operations.js";

// Permissions depend on the list, so the operations check them.
@ApiTags("Clinic lists")
@SignedIn()
@Controller("catalogs/:kind")
export class CatalogsController {
  @Get()
  list(@Auth() auth: AuthContext, @Param("kind") kind: string) {
    return operations.listEntries(auth, kind);
  }

  @Post()
  create(@Auth() auth: AuthContext, @Param("kind") kind: string, @Body() body: unknown) {
    return operations.createEntry(auth, kind, body);
  }

  @Put(":id") @HttpCode(204)
  update(@Auth() auth: AuthContext, @Param("kind") kind: string, @Param("id", idPipe) id: string, @Body() body: unknown) {
    return operations.updateEntry(auth, kind, id, body);
  }

  @Delete(":id") @HttpCode(204)
  remove(@Auth() auth: AuthContext, @Param("kind") kind: string, @Param("id", idPipe) id: string) {
    return operations.removeEntry(auth, kind, id);
  }
}
