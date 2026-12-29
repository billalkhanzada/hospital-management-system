import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { choice } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import { listMessages, markSent, type MessageQuery } from "../messages/messages.operations.js";
import * as operations from "./followups.operations.js";

const waitlistStatusSchema = Yup.object({ status: choice(["BOOKED", "CLOSED"] as const, "Status").required("Status is required") });
const recallStatusSchema = Yup.object({ status: choice(["DONE", "CANCELLED"] as const, "Status").required("Status is required") });
type Place = { locationId?: string | null };

@ApiTags("Follow-ups")
@RequirePermission("followups.manage")
@Controller("follow-ups")
export class FollowUpsController {
  @Get("waitlist")
  waitlist(@Auth() auth: AuthContext, @Query(yupPipe(operations.placeSchema)) query: Place) {
    return operations.listWaitlist(auth, query.locationId);
  }

  @Post("waitlist") @YupBody(operations.waitlistSchema)
  addWaiting(@Auth() auth: AuthContext, @Body(yupPipe(operations.waitlistSchema)) body: Yup.InferType<typeof operations.waitlistSchema>) {
    return operations.addToWaitlist(auth, body);
  }

  @Patch("waitlist/:id") @HttpCode(204) @YupBody(waitlistStatusSchema)
  closeWaiting(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(waitlistStatusSchema)) body: { status: "BOOKED" | "CLOSED" }) {
    return operations.closeWaitlistEntry(auth, id, body.status);
  }

  @Get("recalls")
  recalls(@Auth() auth: AuthContext, @Query(yupPipe(operations.placeSchema)) query: Place) {
    return operations.listRecalls(auth, query.locationId);
  }

  @Post("recalls") @YupBody(operations.recallSchema)
  addRecall(@Auth() auth: AuthContext, @Body(yupPipe(operations.recallSchema)) body: Yup.InferType<typeof operations.recallSchema>) {
    return operations.createRecall(auth, body);
  }

  @Patch("recalls/:id") @HttpCode(204) @YupBody(recallStatusSchema)
  closeRecall(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(recallStatusSchema)) body: { status: "DONE" | "CANCELLED" }) {
    return operations.closeRecall(auth, id, body.status);
  }

  @Get("messages")
  messages(@Auth() auth: AuthContext, @Query(yupPipe(operations.messageQuerySchema)) query: MessageQuery) {
    return listMessages(auth, query);
  }

  @Post("messages/:id/sent") @HttpCode(204)
  sent(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return markSent(auth, id);
  }

  @Get("feedback")
  feedback(@Auth() auth: AuthContext, @Query(yupPipe(operations.pageSchema)) query: { page: number; pageSize: number }) {
    return operations.listFeedback(auth, query);
  }

  @Get("no-show-risk")
  risk(@Auth() auth: AuthContext, @Query(yupPipe(operations.placeSchema)) query: Place) {
    return operations.listNoShowRisk(auth, query.locationId);
  }
}
