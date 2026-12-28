import { Module } from "@nestjs/common";
import { SpecialtyFormsController } from "./specialty-forms.controller.js";

@Module({ controllers: [SpecialtyFormsController] })
export class SpecialtyFormsModule {}
