import { Body, Controller, Get, Header, Headers, HttpCode, Ip, Param, Post, Query, StreamableFile, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Public } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { yupPipe } from "../../validators/yup.pipe.js";
import { completeByLink, completeFormSchema, formFileSchema, openForm, progressSchema, saveProgressByLink, uploadByLink, type CompleteFormInput, type ProgressInput } from "../forms/forms.operations.js";
import { UPLOAD_LIMITS, type UploadedDocument } from "../patients/documents.operations.js";
import { signUp, signupSchema } from "../platform/platform.operations.js";
import { listPlans } from "../platform/subscription.operations.js";
import * as operations from "./public.operations.js";

const LINK = "x-link-token";

// Open to everyone. Private links travel in a header, so they stay out of server logs.
@ApiTags("Public pages")
@Public()
@Controller("public")
export class PublicController {
  @Get("clinics/:slug")
  clinic(@Param("slug") slug: string) {
    return operations.getClinicPage(slug);
  }

  @Get("clinics/:slug/logo") @Header("Cache-Control", "public, max-age=300") @Header("Cross-Origin-Resource-Policy", "cross-origin")
  async logo(@Param("slug") slug: string) {
    const { content, type } = await operations.openLogo(slug);
    return new StreamableFile(content, { type });
  }

  @Get("clinics/:slug/slots")
  async slots(@Param("slug") slug: string, @Query(yupPipe(operations.slotsSchema)) query: Yup.InferType<typeof operations.slotsSchema>) {
    return operations.listSlots(await operations.findBookableClinic(slug), query);
  }

  @Post("clinics/:slug/bookings") @HttpCode(204) @YupBody(operations.bookingSchema)
  book(@Param("slug") slug: string, @Body(yupPipe(operations.bookingSchema)) body: Yup.InferType<typeof operations.bookingSchema>) {
    return operations.bookAsVisitor(slug, body);
  }

  @Get("appointment")
  appointment(@Headers(LINK) token?: string) {
    return operations.openAppointment(token);
  }

  @Post("appointment/cancel") @HttpCode(204)
  cancel(@Headers(LINK) token?: string) {
    return operations.cancelByLink(token);
  }

  @Post("appointment/confirm") @HttpCode(204)
  confirm(@Headers(LINK) token?: string) {
    return operations.confirmByLink(token);
  }

  @Post("appointment/move") @HttpCode(204) @YupBody(operations.moveSchema)
  move(@Headers(LINK) token: string | undefined, @Body(yupPipe(operations.moveSchema)) body: { note: string }) {
    return operations.askToMove(token, body.note);
  }

  @Get("form")
  form(@Headers(LINK) token?: string) {
    return openForm(token);
  }

  @Post("form/progress") @HttpCode(204) @YupBody(progressSchema)
  formProgress(@Headers(LINK) token: string | undefined, @Body(yupPipe(progressSchema)) body: ProgressInput) {
    return saveProgressByLink(token, body);
  }

  @Post("form/files") @ApiConsumes("multipart/form-data") @UseInterceptors(FileInterceptor("file", UPLOAD_LIMITS))
  formFile(@Headers(LINK) token: string | undefined, @UploadedFile() file: UploadedDocument | undefined, @Body(yupPipe(formFileSchema)) body: { key: string }) {
    return uploadByLink(token, body.key, file);
  }

  @Post("form") @HttpCode(204) @YupBody(completeFormSchema)
  completeForm(@Headers(LINK) token: string | undefined, @Body(yupPipe(completeFormSchema)) body: CompleteFormInput, @Ip() ip: string) {
    return completeByLink(token, body, ip);
  }

  @Get("feedback")
  feedback(@Headers(LINK) token?: string) {
    return operations.openFeedback(token);
  }

  @Post("feedback") @HttpCode(204) @YupBody(operations.feedbackSchema)
  saveFeedback(@Headers(LINK) token: string | undefined, @Body(yupPipe(operations.feedbackSchema)) body: Yup.InferType<typeof operations.feedbackSchema>) {
    return operations.saveFeedback(token, body);
  }

  @Get("display")
  display(@Headers(LINK) key?: string) {
    return operations.getDisplay(key);
  }

  @Get("plans")
  plans() {
    return listPlans();
  }

  @Post("signup") @HttpCode(204) @YupBody(signupSchema)
  signup(@Body(yupPipe(signupSchema)) body: Yup.InferType<typeof signupSchema>) {
    return signUp(body);
  }
}
