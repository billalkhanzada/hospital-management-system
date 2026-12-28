import { createParamDecorator, SetMetadata, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { forbidden } from "./errors.js";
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
};

export type AuthedRequest = Request & { auth?: AuthContext; requestId?: string };

export const ACCESS_KEY = "access";
export type AccessRule = "public" | "signed-in" | PermissionKey[];

// Route rules. A route without one is refused by the guard.
export const Public = () => SetMetadata(ACCESS_KEY, "public" satisfies AccessRule);
export const SignedIn = () => SetMetadata(ACCESS_KEY, "signed-in" satisfies AccessRule);
export const RequirePermission = (...keys: PermissionKey[]) => SetMetadata(ACCESS_KEY, keys satisfies AccessRule);

// Gives a controller the signed-in user's access details.
export const Auth = createParamDecorator((_: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<AuthedRequest>().auth);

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
