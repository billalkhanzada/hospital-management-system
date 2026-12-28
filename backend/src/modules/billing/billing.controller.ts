import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./billing.operations.js";
import * as schemas from "./billing.schemas.js";

@ApiTags("Billing")
@Controller("invoices")
export class InvoicesController {
  @RequirePermission("billing.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.invoiceQuerySchema)) query: schemas.InvoiceQuery) {
    return operations.listInvoices(auth, query);
  }

  @RequirePermission("billing.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getInvoice(auth, id);
  }

  @RequirePermission("billing.create") @Post() @YupBody(schemas.createInvoiceSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.createInvoiceSchema)) body: schemas.CreateInvoiceInput) {
    return operations.createInvoice(auth, body);
  }

  @RequirePermission("billing.update") @Post(":id/payments") @YupBody(schemas.paymentSchema)
  pay(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.paymentSchema)) body: schemas.PaymentInput) {
    return operations.recordPayment(auth, id, body);
  }

  @RequirePermission("billing.refund") @Post(":id/refunds") @YupBody(schemas.refundSchema)
  refund(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.refundSchema)) body: schemas.RefundInput) {
    return operations.recordRefund(auth, id, body);
  }

  @RequirePermission("billing.update") @Post(":id/void") @HttpCode(204) @YupBody(schemas.voidSchema)
  void(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.voidSchema)) body: { reason: string }) {
    return operations.voidInvoice(auth, id, body.reason);
  }
}

@ApiTags("Services")
@Controller("services")
export class ServicesController {
  @RequirePermission("billing.view") @Get()
  list(@Auth() auth: AuthContext) {
    return operations.listServices(auth);
  }

  @RequirePermission("services.manage") @Post() @YupBody(schemas.serviceSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.serviceSchema)) body: schemas.ServiceInput) {
    return operations.createService(auth, body);
  }

  @RequirePermission("services.manage") @Put(":id") @HttpCode(204) @YupBody(schemas.serviceSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.serviceSchema)) body: schemas.ServiceInput) {
    return operations.updateService(auth, id, body);
  }
}
