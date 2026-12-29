import { Module } from "@nestjs/common";
import { BillingChecksController } from "./billing-checks.controller.js";

@Module({ controllers: [BillingChecksController] })
export class BillingChecksModule {}
