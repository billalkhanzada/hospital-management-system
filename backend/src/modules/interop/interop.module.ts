import { Module } from "@nestjs/common";
import { ApiKeysController, InteropController } from "./interop.controller.js";

@Module({ controllers: [ApiKeysController, InteropController] })
export class InteropModule {}
