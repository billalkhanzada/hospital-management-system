import { Module } from "@nestjs/common";
import { InsuranceController } from "./insurance.controller.js";

@Module({ controllers: [InsuranceController] })
export class InsuranceModule {}
