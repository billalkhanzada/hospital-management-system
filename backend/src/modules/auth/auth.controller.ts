import { Body, Controller, Get, HttpCode, Patch, Put, Post, Req, Res } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { Auth, Public, SignedIn, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./auth.operations.js";
import * as twoFactor from "./two-factor.operations.js";
import * as schemas from "./auth.schemas.js";
import { clearSessionCookie, setSessionCookie, siteOf } from "./session.operations.js";

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  @Public() @Post("login") @HttpCode(204) @YupBody(schemas.loginSchema)
  async login(@Body(yupPipe(schemas.loginSchema)) body: schemas.LoginInput, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const session = await operations.login(body, siteOf(request), request.ip, request.get("user-agent"));
    setSessionCookie(response, siteOf(request), session.token, session.expiresAt);
  }

  @SignedIn() @Post("logout") @HttpCode(204)
  async logout(@Auth() auth: AuthContext, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await operations.logout(auth);
    clearSessionCookie(response, siteOf(request));
  }

  @SignedIn() @Get("me")
  me(@Auth() auth: AuthContext) {
    return operations.getCurrentUser(auth);
  }

  @SignedIn() @Patch("profile") @HttpCode(204) @YupBody(schemas.profileSchema)
  updateProfile(@Auth() auth: AuthContext, @Body(yupPipe(schemas.profileSchema)) body: schemas.ProfileInput) {
    return operations.updateProfile(auth, body);
  }

  @SignedIn() @Put("preferences") @HttpCode(204) @YupBody(schemas.preferencesSchema)
  savePreferences(@Auth() auth: AuthContext, @Body(yupPipe(schemas.preferencesSchema)) body: schemas.PreferencesInput) {
    return operations.savePreferences(auth, body);
  }

  @SignedIn() @Post("change-password") @HttpCode(204) @YupBody(schemas.changePasswordSchema)
  changePassword(@Auth() auth: AuthContext, @Body(yupPipe(schemas.changePasswordSchema)) body: schemas.ChangePasswordInput) {
    return operations.changePassword(auth, body);
  }

  @SignedIn() @Post("two-factor") @HttpCode(200)
  startTwoFactor(@Auth() auth: AuthContext) {
    return twoFactor.startTwoFactor(auth);
  }

  @SignedIn() @Post("two-factor/enable") @HttpCode(200) @YupBody(schemas.twoFactorCodeSchema)
  enableTwoFactor(@Auth() auth: AuthContext, @Body(yupPipe(schemas.twoFactorCodeSchema)) body: { code: string }) {
    return twoFactor.enableTwoFactor(auth, body.code);
  }

  @SignedIn() @Post("two-factor/disable") @HttpCode(204) @YupBody(schemas.passwordSchema)
  disableTwoFactor(@Auth() auth: AuthContext, @Body(yupPipe(schemas.passwordSchema)) body: { password: string }) {
    return twoFactor.disableTwoFactor(auth, body.password);
  }

  @Public() @Post("forgot-password") @HttpCode(204) @YupBody(schemas.forgotPasswordSchema)
  forgotPassword(@Body(yupPipe(schemas.forgotPasswordSchema)) body: { email: string }, @Req() request: Request) {
    return operations.requestPasswordReset(body.email, siteOf(request));
  }

  @Public() @Post("reset-password") @HttpCode(204) @YupBody(schemas.resetPasswordSchema)
  resetPassword(@Body(yupPipe(schemas.resetPasswordSchema)) body: schemas.ResetPasswordInput) {
    return operations.resetPassword(body);
  }
}
