import { Module } from "@nestjs/common";
import { AuthorizationsController } from "./authorizations.controller.js";

@Module({ controllers: [AuthorizationsController] })
export class AuthorizationsModule {}
