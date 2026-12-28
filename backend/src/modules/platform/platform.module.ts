import { Module } from "@nestjs/common";
import { PlatformController, SubscriptionController } from "./platform.controller.js";

@Module({ controllers: [PlatformController, SubscriptionController] })
export class PlatformModule {}
