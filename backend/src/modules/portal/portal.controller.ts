import { Body, Controller, Delete, Get, HttpCode, Ip, Param, Post, Res, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import * as Yup from "yup";
import { Auth, Public, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { requiredId } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import { completeFormSchema, type CompleteFormInput } from "../forms/forms.operations.js";
import { closePortalSession, Portal, portalGuard, type PortalContext } from "./portal-session.js";
import * as operations from "./portal.operations.js";

const relativeSchema = Yup.object({ relativeId: requiredId("Relative") });

@ApiTags("Patient portal sign-in")
@Public()
@Controller("portal")
export class PortalLoginController {
  @Post("code") @HttpCode(204) @YupBody(operations.codeSchema)
  code(@Body(yupPipe(operations.codeSchema)) body: Yup.InferType<typeof operations.codeSchema>) {
    return operations.sendCode(body);
  }

  @Post("login") @HttpCode(204) @YupBody(operations.loginSchema)
  login(@Body(yupPipe(operations.loginSchema)) body: Yup.InferType<typeof operations.loginSchema>, @Res({ passthrough: true }) response: Response) {
    return operations.signIn(body, response);
  }
}

// "Public" only skips the staff session. The portal guard checks the patient's own session.
@ApiTags("Patient portal")
@Public()
@UseGuards(portalGuard)
@Controller("portal")
export class PortalController {
  @Post("logout") @HttpCode(204)
  logout(@Portal() portal: PortalContext, @Res({ passthrough: true }) response: Response) {
    return closePortalSession(response, portal.sessionId);
  }

  @Get("me")
  me(@Portal() portal: PortalContext) {
    return operations.getPortalHome(portal);
  }

  @Get("appointments")
  appointments(@Portal() portal: PortalContext) {
    return operations.listAppointments(portal);
  }

  @Post("appointments") @YupBody(operations.portalBookingSchema)
  book(@Portal() portal: PortalContext, @Body(yupPipe(operations.portalBookingSchema)) body: Yup.InferType<typeof operations.portalBookingSchema>) {
    return operations.book(portal, body);
  }

  @Post("appointments/:id/cancel") @HttpCode(204)
  cancel(@Portal() portal: PortalContext, @Param("id", idPipe) id: string) {
    return operations.cancel(portal, id);
  }

  @Get("health")
  health(@Portal() portal: PortalContext) {
    return operations.getHealth(portal);
  }

  @Get("invoices")
  invoices(@Portal() portal: PortalContext) {
    return operations.listInvoices(portal);
  }

  @Post("invoices/:id/transfer") @HttpCode(204) @YupBody(operations.transferSchema)
  transfer(@Portal() portal: PortalContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.transferSchema)) body: Yup.InferType<typeof operations.transferSchema>) {
    return operations.reportTransfer(portal, id, body);
  }

  @Get("forms")
  forms(@Portal() portal: PortalContext) {
    return operations.listForms(portal);
  }

  @Post("forms/:id") @HttpCode(204) @YupBody(completeFormSchema)
  fill(@Portal() portal: PortalContext, @Param("id", idPipe) id: string, @Body(yupPipe(completeFormSchema)) body: CompleteFormInput, @Ip() ip: string) {
    return operations.fillForm(portal, id, body, ip);
  }
}

@ApiTags("Patients")
@Controller("patients/:id/family")
export class FamilyController {
  @RequirePermission("patients.view") @Get()
  list(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listFamily(auth, id);
  }

  @RequirePermission("patients.update") @Post() @HttpCode(204) @YupBody(relativeSchema)
  link(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(relativeSchema)) body: { relativeId: string }) {
    return operations.linkRelative(auth, id, body.relativeId);
  }

  @RequirePermission("patients.update") @Delete(":relativeId") @HttpCode(204)
  unlink(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("relativeId", idPipe) relativeId: string) {
    return operations.unlinkRelative(auth, id, relativeId);
  }
}

// Staff give this code to a patient who signs in with a phone number.
@ApiTags("Patients")
@Controller("patients/:id/portal-code")
export class PortalCodeController {
  @RequirePermission("patients.update") @Post() @HttpCode(200)
  create(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.createStaffCode(auth, id);
  }
}
