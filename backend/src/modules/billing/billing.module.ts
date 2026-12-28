import { Module } from "@nestjs/common";
import { InvoicesController, ServicesController } from "./billing.controller.js";

@Module({ controllers: [InvoicesController, ServicesController] })
export class BillingModule {}
