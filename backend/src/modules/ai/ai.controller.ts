import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, SignedIn, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { env } from "../../config/env.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./clinical-ai.operations.js";
import { isAiConnected, isClinicalAiOn } from "./openrouter.js";

@ApiTags("AI assistant")
@Controller()
export class AiController {
  @SignedIn() @Get("ai")
  status() {
    return { isConnected: isAiConnected, isClinicalOn: isClinicalAiOn, model: env.OPENROUTER_MODEL };
  }

  @RequirePermission("ai.use", "encounters.update") @Post("encounters/:id/ai-draft") @HttpCode(200) @YupBody(operations.transcriptSchema)
  draft(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.transcriptSchema)) body: { transcript: string }) {
    return operations.draftNotes(auth, id, body.transcript);
  }

  @RequirePermission("ai.use", "patients.view", "encounters.view", "prescriptions.view", "labs.view") @Post("patients/:id/ai-summary") @HttpCode(200)
  summary(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.summarizePatient(auth, id);
  }
}
