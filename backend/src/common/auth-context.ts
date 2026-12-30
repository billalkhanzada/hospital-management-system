import { createParamDecorator, SetMetadata, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { forbidden } from "./errors.js";
import type { ModuleKey } from "./modules.js";
import type { PermissionKey } from "./permissions.js";

export type AuthContext = {
  userId: string;
  userName: string;
  sessionId: string;
  organizationId: string;
  timezone: string;
  permissions: ReadonlySet<string>;
  // null means every location in the organization.
  locationIds: string[] | null;
  doctorId: string | null;
  roleIds: string[];
  modulesOff: ModuleKey[];
  isPlatformAdmin: boolean;
  // True until the person replaces the password from the welcome email.
  needsNewPassword: boolean;
  // True until the person sets up the two-step sign-in their clinic asks for.
  needsTwoStep: boolean;
  // True when the trial or subscription ended. Data stays readable.
  isReadOnly: boolean;
};

export type AuthedRequest = Request & { auth?: AuthContext; requestId?: string };

export const ACCESS_KEY = "access";
export type AccessRule = "public" | "signed-in" | "platform" | PermissionKey[];

// Route rules. A route without one is refused by the guard.
export const Public = () => SetMetadata(ACCESS_KEY, "public" satisfies AccessRule);
export const SignedIn = () => SetMetadata(ACCESS_KEY, "signed-in" satisfies AccessRule);
export const PlatformAdmin = () => SetMetadata(ACCESS_KEY, "platform" satisfies AccessRule);
export const RequirePermission = (...keys: PermissionKey[]) => SetMetadata(ACCESS_KEY, keys satisfies AccessRule);

// Gives a controller the signed-in user's access details.
export const Auth = createParamDecorator((_: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<AuthedRequest>().auth);

// Acts for a clinic when nobody from its team is signed in, such as an online booking.
export const systemAuth = (organizationId: string, timezone: string): AuthContext => ({
  userId: "", userName: "Online", sessionId: "", organizationId, timezone, permissions: new Set(), locationIds: null, doctorId: null, roleIds: [], modulesOff: [], isPlatformAdmin: false, needsNewPassword: false, needsTwoStep: false, isReadOnly: false,
});

export const can = (auth: AuthContext, key: PermissionKey): boolean => auth.permissions.has(key);

// Stops the request when a permission is missing.
export const assertCan = (auth: AuthContext, key: PermissionKey): void => {
  if (!can(auth, key)) throw forbidden();
};

// Stops the request when the user is not assigned to the location.
export const assertLocation = (auth: AuthContext, locationId: string): void => {
  if (auth.locationIds && !auth.locationIds.includes(locationId)) {
    throw forbidden("You do not have access to this location.");
  }
};

// Builds a Prisma filter limited to the chosen location, or to all allowed ones.
export const locationScope = (auth: AuthContext, locationId?: string | null): { in: string[] } | string | undefined => {
  if (locationId) {
    assertLocation(auth, locationId);
    return locationId;
  }
  return auth.locationIds ? { in: auth.locationIds } : undefined;
};
