import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { choice } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./labs.operations.js";

const statusSchema = Yup.object({ status: choice(["COLLECTED", "CANCELLED"] as const, "Status").required("Status is required") });

@ApiTags("Lab orders")
@Controller("lab-orders")
export class LabsController {
  @RequirePermission("labs.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(operations.labQuerySchema)) query: Yup.InferType<typeof operations.labQuerySchema>) {
    return operations.listLabOrders(auth, query);
  }

  @RequirePermission("labs.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getLabOrder(auth, id);
  }

  @RequirePermission("labs.manage") @Post() @YupBody(operations.labOrderSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(operations.labOrderSchema)) body: Yup.InferType<typeof operations.labOrderSchema>) {
    return operations.createLabOrder(auth, body);
  }

  @RequirePermission("labs.manage") @Put(":id/results") @HttpCode(204) @YupBody(operations.labResultsSchema)
  results(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.labResultsSchema)) body: Yup.InferType<typeof operations.labResultsSchema>) {
    return operations.saveResults(auth, id, body);
  }

  @RequirePermission("labs.manage") @Post(":id/review") @HttpCode(204)
  review(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.reviewLabOrder(auth, id);
  }

  @RequirePermission("labs.manage") @Patch(":id/status") @HttpCode(204) @YupBody(statusSchema)
  status(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(statusSchema)) body: { status: "COLLECTED" | "CANCELLED" }) {
    return operations.setLabStatus(auth, id, body.status);
  }
}
