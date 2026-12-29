import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Response } from "express";
import { ACCESS_KEY, type AccessRule, type AuthedRequest } from "../common/auth-context.js";
import { appError, forbidden, unauthorized } from "../common/errors.js";
import { isModuleOff } from "../common/modules.js";
import { resolveSession, SESSION_COOKIE, setSessionCookie } from "../modules/auth/session.operations.js";

const reflector = new Reflector();

export const authGuard: CanActivate = {
  // Loads the session and checks the permission declared on the route.
  canActivate: async (context: ExecutionContext): Promise<boolean> => {
    const rule = reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_KEY, [context.getHandler(), context.getClass()]);
    if (rule === "public") return true;
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token: unknown = request.cookies?.[SESSION_COOKIE];
    const session = typeof token === "string" ? await resolveSession(token) : null;
    if (!session) throw unauthorized();
    if (session.renewedUntil) setSessionCookie(context.switchToHttp().getResponse<Response>(), token as string, session.renewedUntil);
    request.auth = session.auth;
    if (session.auth.needsTwoStep && !/^\/api\/auth(\/|$)/.test(request.path)) throw appError(403, "TWO_STEP_NEEDED", "Your clinic asks for two-step sign-in. Set it up to continue.");
    if (session.auth.isReadOnly && request.method !== "GET" && !/^\/api\/(auth|subscription|platform)(\/|$)/.test(request.path)) {
      throw appError(403, "SUBSCRIPTION_REQUIRED", "Your trial or subscription has ended. You can read your data, but changes are paused until you choose a plan.");
    }
    if (isModuleOff(session.auth.modulesOff, request.path)) throw appError(403, "MODULE_OFF", "Your clinic has switched this part off.");
    if (rule === "platform") {
      if (!session.auth.isPlatformAdmin) throw forbidden();
      return true;
    }
    if (rule === "signed-in") return true;
    if (!rule?.length || !rule.every((key) => session.auth.permissions.has(key))) throw forbidden();
    return true;
  },
};
