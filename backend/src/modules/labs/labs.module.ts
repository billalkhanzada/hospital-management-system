import { Module } from "@nestjs/common";
import { LabsController } from "./labs.controller.js";

@Module({ controllers: [LabsController] })
export class LabsModule {}
