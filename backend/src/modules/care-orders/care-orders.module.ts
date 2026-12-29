import { Module } from "@nestjs/common";
import { CareOrdersController } from "./care-orders.controller.js";

@Module({ controllers: [CareOrdersController] })
export class CareOrdersModule {}
