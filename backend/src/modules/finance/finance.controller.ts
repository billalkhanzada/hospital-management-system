import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./finance.operations.js";
import * as schemas from "./finance.schemas.js";
import * as payroll from "./payroll.operations.js";

@ApiTags("Finance")
@Controller()
export class FinanceController {
  @RequirePermission("billing.view") @Get("invoices/:id/extras")
  extras(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getInvoiceExtras(auth, id);
  }

  @RequirePermission("billing.update") @Put("invoices/:id/installments") @HttpCode(204) @YupBody(schemas.installmentsSchema)
  installments(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.installmentsSchema)) body: Yup.InferType<typeof schemas.installmentsSchema>) {
    return operations.setInstallments(auth, id, body.parts);
  }

  @RequirePermission("billing.update") @Post("invoices/:id/use-credit") @YupBody(schemas.useCreditSchema)
  useCredit(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.useCreditSchema)) body: Yup.InferType<typeof schemas.useCreditSchema>) {
    return operations.payFromCredit(auth, id, body);
  }

  @RequirePermission("billing.view") @Get("patients/:id/credit")
  credit(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getCredit(auth, id);
  }

  @RequirePermission("billing.update") @Post("patients/:id/credit") @HttpCode(204) @YupBody(schemas.depositSchema)
  deposit(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.depositSchema)) body: schemas.DepositInput) {
    return operations.changeDeposit(auth, id, body);
  }

  @RequirePermission("billing.view") @Get("transfers")
  transfers(@Auth() auth: AuthContext) {
    return operations.listTransfers(auth);
  }

  @RequirePermission("billing.update") @Post("transfers/:id/confirm") @HttpCode(204)
  confirm(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.reviewTransfer(auth, id, true);
  }

  @RequirePermission("billing.update") @Post("transfers/:id/reject") @HttpCode(204)
  reject(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.reviewTransfer(auth, id, false);
  }

  @RequirePermission("expenses.manage") @Get("expenses")
  expenses(@Auth() auth: AuthContext, @Query(yupPipe(schemas.expenseQuerySchema)) query: schemas.ExpenseQuery) {
    return operations.listExpenses(auth, query);
  }

  @RequirePermission("expenses.manage") @Post("expenses") @YupBody(schemas.expenseSchema)
  addExpense(@Auth() auth: AuthContext, @Body(yupPipe(schemas.expenseSchema)) body: schemas.ExpenseInput) {
    return operations.createExpense(auth, body);
  }

  @RequirePermission("expenses.manage") @Post("expenses/:id/void") @HttpCode(204)
  voidExpense(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.voidExpense(auth, id);
  }

  @RequirePermission("payroll.manage") @Get("payroll")
  payroll(@Auth() auth: AuthContext) {
    return payroll.listPayroll(auth);
  }

  @RequirePermission("payroll.manage") @Get("payroll/staff")
  staffPay(@Auth() auth: AuthContext) {
    return payroll.listPay(auth);
  }

  @RequirePermission("payroll.manage") @Put("payroll/staff/:id") @HttpCode(204) @YupBody(schemas.paySchema)
  savePay(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.paySchema)) body: Yup.InferType<typeof schemas.paySchema>) {
    return payroll.savePay(auth, id, body);
  }

  @RequirePermission("payroll.manage") @Post("payroll") @YupBody(schemas.monthSchema)
  createPayroll(@Auth() auth: AuthContext, @Body(yupPipe(schemas.monthSchema)) body: { month: string }) {
    return payroll.createPayroll(auth, body.month);
  }

  @RequirePermission("payroll.manage") @Put("payroll/:id") @HttpCode(204) @YupBody(schemas.payrollLinesSchema)
  adjust(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.payrollLinesSchema)) body: Yup.InferType<typeof schemas.payrollLinesSchema>) {
    return payroll.adjustPayroll(auth, id, body.lines);
  }

  @RequirePermission("payroll.manage") @Post("payroll/:id/pay") @HttpCode(204)
  pay(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return payroll.payPayroll(auth, id);
  }

  @RequirePermission("payroll.manage") @Delete("payroll/:id") @HttpCode(204)
  removeDraft(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return payroll.deletePayroll(auth, id);
  }
}
