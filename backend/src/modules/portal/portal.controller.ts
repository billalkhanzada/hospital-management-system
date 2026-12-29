import { Body, Controller, Delete, Get, HttpCode, Ip, Param, Post, Res, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import * as Yup from "yup";
import { Auth, Public, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { requiredId } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import { completeFormSchema, formFileSchema, progressSchema, type CompleteFormInput, type ProgressInput } from "../forms/forms.operations.js";
import { UPLOAD_LIMITS, type UploadedDocument } from "../patients/documents.operations.js";
import { closePortalSession, Portal, portalGuard, type PortalContext } from "./portal-session.js";
import { listForPatient, secureMessageSchema, writeAsPatient } from "../secure-messages/secure-messages.operations.js";
import * as operations from "./portal.operations.js";

const portalMessageSchema = secureMessageSchema.shape({ patientId: requiredId("Patient") });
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

  @Get("documents")
  documents(@Portal() portal: PortalContext) {
    return operations.listDocuments(portal);
  }

  @Get("documents/:id")
  async document(@Portal() portal: PortalContext, @Param("id", idPipe) id: string) {
    const { content, fileName, mimeType } = await operations.openDocument(portal, id);
    return new StreamableFile(content, { type: mimeType, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}` });
  }

  @Get("messages")
  messages(@Portal() portal: PortalContext) {
    return listForPatient(portal.patientIds);
  }

  @Post("messages") @YupBody(portalMessageSchema)
  write(@Portal() portal: PortalContext, @Body(yupPipe(portalMessageSchema)) body: Yup.InferType<typeof portalMessageSchema>) {
    operations.assertMine(portal, body.patientId);
    return writeAsPatient(portal.organizationId, body.patientId, body.text);
  }

  @Get("forms")
  forms(@Portal() portal: PortalContext) {
    return operations.listForms(portal);
  }

  @Post("forms/:id/progress") @HttpCode(204) @YupBody(progressSchema)
  progress(@Portal() portal: PortalContext, @Param("id", idPipe) id: string, @Body(yupPipe(progressSchema)) body: ProgressInput) {
    return operations.saveFormProgress(portal, id, body);
  }

  @Post("forms/:id/files") @ApiConsumes("multipart/form-data") @UseInterceptors(FileInterceptor("file", UPLOAD_LIMITS))
  file(@Portal() portal: PortalContext, @Param("id", idPipe) id: string, @UploadedFile() file: UploadedDocument | undefined, @Body(yupPipe(formFileSchema)) body: { key: string }) {
    return operations.uploadFormFile(portal, id, body.key, file);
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
