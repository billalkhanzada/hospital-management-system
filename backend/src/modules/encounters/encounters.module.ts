import { Module } from "@nestjs/common";
import { EncountersController, PrescriptionsController } from "./encounters.controller.js";

@Module({ controllers: [EncountersController, PrescriptionsController] })
export class EncountersModule {}
