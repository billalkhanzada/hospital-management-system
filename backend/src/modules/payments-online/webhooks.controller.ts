import { Body, Controller, Header, HttpCode, Param, Post, Req } from "@nestjs/common";
import type { RawBodyRequest } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { Request } from "express";
import { Public } from "../../common/auth-context.js";
import { unauthorized } from "../../common/errors.js";
import { env } from "../../config/env.js";
import { idPipe } from "../../validators/yup.pipe.js";
import { answerCall, answerMessage } from "../ai/assistant.operations.js";
import { findConnection } from "../connections/connections.operations.js";
import { isFromTwilio } from "../messages/twilio.js";
import { applySubscriptionEvent } from "../platform/subscription.operations.js";
import { completeCheckout } from "./checkout.operations.js";
import { readStripeEvent } from "./stripe.js";

type Fields = Record<string, string>;

// Refuses a call that was not signed with the clinic's own Twilio token.
const assertTwilio = async (organizationId: string, path: string, body: Fields, request: Request): Promise<void> => {
  const twilio = await findConnection(organizationId, "TWILIO");
  if (!twilio || !isFromTwilio(twilio, `${env.PUBLIC_API_URL}/webhooks/${path}/${organizationId}`, body, request.get("x-twilio-signature"))) throw unauthorized("Signature check failed.");
};

// Other services call these routes. Every request must carry a valid signature.
@ApiExcludeController()
@Public()
@Controller("webhooks")
export class WebhooksController {
  @Post("stripe/:id") @HttpCode(200)
  async stripe(@Param("id", idPipe) id: string, @Req() request: RawBodyRequest<Request>) {
    const connection = await findConnection(id, "STRIPE");
    const event = connection && readStripeEvent(connection.webhookSecret, request.rawBody, request.get("stripe-signature"));
    if (!event) throw unauthorized("Signature check failed.");
    await completeCheckout(id, event);
  }

  @Post("subscriptions") @HttpCode(200)
  async subscriptions(@Req() request: RawBodyRequest<Request>) {
    const event = env.PLATFORM_STRIPE_WEBHOOK_SECRET ? readStripeEvent(env.PLATFORM_STRIPE_WEBHOOK_SECRET, request.rawBody, request.get("stripe-signature")) : null;
    if (!event) throw unauthorized("Signature check failed.");
    await applySubscriptionEvent(event);
  }

  // Twilio waits only a few seconds, so the answer is sent as a separate message.
  @Post("messages/:id") @HttpCode(200) @Header("Content-Type", "text/xml")
  async message(@Param("id", idPipe) id: string, @Body() body: Fields, @Req() request: Request): Promise<string> {
    await assertTwilio(id, "messages", body, request);
    void answerMessage(id, body);
    return "<Response/>";
  }

  @Post("calls/:id") @HttpCode(200) @Header("Content-Type", "text/xml")
  async call(@Param("id", idPipe) id: string, @Body() body: Fields, @Req() request: Request): Promise<string> {
    await assertTwilio(id, "calls", body, request);
    return answerCall(id, body);
  }
}
