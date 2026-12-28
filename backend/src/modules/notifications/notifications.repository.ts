import type { Db } from "../../database/prisma.js";
import type { NotificationType } from "../../generated/prisma/enums.js";
import type { PermissionKey } from "../../common/permissions.js";

// Saves an in-app message. Keep patient details out of the text.
export const createNotification = async (db: Db, userId: string, type: NotificationType, title: string, body: string, link: string): Promise<void> => {
  await db.notification.create({ data: { userId, type, title, body: body.slice(0, 255), link } });
};

// Finds active people at a location who hold a permission.
export const findRecipients = async (db: Db, organizationId: string, locationId: string, permission: PermissionKey, exceptUserId: string): Promise<string[]> => {
  const users = await db.user.findMany({
    where: {
      organizationId, status: "ACTIVE", id: { not: exceptUserId },
      roles: { some: { role: { permissions: { some: { permissionKey: permission } } } } },
      OR: [{ locations: { some: { locationId } } }, { roles: { some: { role: { permissions: { some: { permissionKey: "locations.all" } } } } } }],
    },
    select: { id: true }, take: 50,
  });
  return users.map((user) => user.id);
};
