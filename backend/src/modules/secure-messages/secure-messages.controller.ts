import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./secure-messages.operations.js";

@ApiTags("Portal messages")
@Controller()
export class SecureMessagesController {
  @RequirePermission("followups.manage") @Get("secure-messages")
  unread(@Auth() auth: AuthContext) {
    return operations.listUnread(auth);
  }

  @RequirePermission("followups.manage") @Get("patients/:id/messages")
  open(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.openConversation(auth, id);
  }

  @RequirePermission("followups.manage") @Post("patients/:id/messages") @YupBody(operations.secureMessageSchema)
  reply(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.secureMessageSchema)) body: { text: string }) {
    return operations.replyToPatient(auth, id, body.text);
  }
}
