import { Module } from "@nestjs/common";
import { SecureMessagesController } from "./secure-messages.controller.js";

@Module({ controllers: [SecureMessagesController] })
export class SecureMessagesModule {}
