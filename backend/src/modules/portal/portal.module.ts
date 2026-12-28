import { Module } from "@nestjs/common";
import { FamilyController, PortalController, PortalLoginController } from "./portal.controller.js";

@Module({ controllers: [FamilyController, PortalController, PortalLoginController] })
export class PortalModule {}
