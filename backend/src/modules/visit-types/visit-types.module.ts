import { Module } from "@nestjs/common";
import { VisitTypesController } from "./visit-types.controller.js";

@Module({ controllers: [VisitTypesController] })
export class VisitTypesModule {}
