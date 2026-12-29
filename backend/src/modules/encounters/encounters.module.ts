import { Module } from "@nestjs/common";
import { EncountersController } from "./encounters.controller.js";

@Module({ controllers: [EncountersController] })
export class EncountersModule {}
