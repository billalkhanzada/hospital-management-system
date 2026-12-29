import { Module } from "@nestjs/common";
import { FollowUpsController } from "./followups.controller.js";

@Module({ controllers: [FollowUpsController] })
export class FollowUpsModule {}
