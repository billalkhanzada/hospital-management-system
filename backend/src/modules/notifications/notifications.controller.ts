import { Controller, Get, HttpCode, Param, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, SignedIn, type AuthContext } from "../../common/auth-context.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { prisma } from "../../database/prisma.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";

const querySchema = Yup.object({ ...pageFields, unreadOnly: Yup.boolean().default(false) });
type NotificationQuery = Yup.InferType<typeof querySchema>;

// Lists the user's own notifications.
const listNotifications = async (auth: AuthContext, query: NotificationQuery) => {
  const where = { userId: auth.userId, readAt: query.unreadOnly ? null : undefined };
  const [items, total] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, omit: { userId: true }, ...toSkipTake(query) }),
    prisma.notification.count({ where }),
  ]);
  return toPage(items, total, query);
};

@ApiTags("Notifications")
@SignedIn()
@Controller("notifications")
export class NotificationsController {
  @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(querySchema)) query: NotificationQuery) {
    return listNotifications(auth, query);
  }

  @Get("unread-count")
  async unreadCount(@Auth() auth: AuthContext) {
    return { count: await prisma.notification.count({ where: { userId: auth.userId, readAt: null } }) };
  }

  @Post("read-all") @HttpCode(204)
  async readAll(@Auth() auth: AuthContext) {
    await prisma.notification.updateMany({ where: { userId: auth.userId, readAt: null }, data: { readAt: new Date() } });
  }

  @Post(":id/read") @HttpCode(204)
  async read(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    await prisma.notification.updateMany({ where: { id, userId: auth.userId, readAt: null }, data: { readAt: new Date() } });
  }
}
