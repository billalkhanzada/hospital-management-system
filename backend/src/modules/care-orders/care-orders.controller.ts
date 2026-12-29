import { Body, Controller, Get, HttpCode, Param, Post, Query, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { assertCan, Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import { UPLOAD_LIMITS, type UploadedDocument } from "../patients/documents.operations.js";
import * as operations from "./care-orders.operations.js";

@ApiTags("Orders and referrals")
@Controller("care-orders")
export class CareOrdersController {
  @RequirePermission("encounters.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(operations.orderQuerySchema)) query: Yup.InferType<typeof operations.orderQuerySchema>) {
    return operations.listOrders(auth, query);
  }

  @RequirePermission("encounters.update") @Post() @YupBody(operations.orderSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(operations.orderSchema)) body: Yup.InferType<typeof operations.orderSchema>) {
    return operations.createOrder(auth, body);
  }

  @RequirePermission("encounters.update") @Post(":id/status") @HttpCode(204) @YupBody(operations.orderStatusSchema)
  setStatus(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.orderStatusSchema)) body: Yup.InferType<typeof operations.orderStatusSchema>) {
    if (body.status === "REVIEWED") assertCan(auth, "encounters.sign");
    return operations.setOrderStatus(auth, id, body.status);
  }

  @RequirePermission("encounters.update", "patients.documents") @Post(":id/result") @HttpCode(204) @ApiConsumes("multipart/form-data") @UseInterceptors(FileInterceptor("file", UPLOAD_LIMITS))
  result(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @UploadedFile() file: UploadedDocument | undefined, @Body(yupPipe(operations.resultSchema)) body: { resultText?: string | null }) {
    return operations.addResult(auth, id, body.resultText, file);
  }
}
