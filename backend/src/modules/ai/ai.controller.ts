import { Body, Controller, Get, HttpCode, Param, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, SignedIn, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { env } from "../../config/env.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./clinical-ai.operations.js";
import * as reader from "./document-reader.operations.js";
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

  @RequirePermission("ai.use", "patients.documents") @Post("patients/:id/documents/:documentId/read") @HttpCode(200)
  read(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("documentId", idPipe) documentId: string) {
    return reader.readDocument(auth, id, documentId);
  }

  // Works without AI too, when staff type the details from the document.
  @RequirePermission("patients.documents", "patients.update") @Put("patients/:id/documents/:documentId/details") @YupBody(reader.confirmReadingSchema)
  confirm(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("documentId", idPipe) documentId: string, @Body(yupPipe(reader.confirmReadingSchema)) body: { fields: object }) {
    return reader.confirmReading(auth, id, documentId, body.fields);
  }

  @RequirePermission("ai.use", "patients.view", "encounters.view", "prescriptions.view", "labs.view") @Post("patients/:id/ai-summary") @HttpCode(200)
  summary(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.summarizePatient(auth, id);
  }
}
