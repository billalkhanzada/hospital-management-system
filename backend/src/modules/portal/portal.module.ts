import { Module } from "@nestjs/common";
import { FamilyController, PortalCodeController, PortalController, PortalLoginController } from "./portal.controller.js";

@Module({ controllers: [FamilyController, PortalCodeController, PortalController, PortalLoginController] })
export class PortalModule {}
