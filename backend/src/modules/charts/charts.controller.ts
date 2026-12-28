import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { ToothStatus } from "../../generated/prisma/enums.js";
import { choice, optionalId } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./charts.operations.js";

const toothStatusSchema = Yup.object({ status: choice(ToothStatus, "Status").required("Status is required") });
const caseStatusSchema = Yup.object({ status: choice(["RECEIVED", "FITTED", "CANCELLED"] as const, "Status").required("Status is required") });
const placeSchema = Yup.object({ locationId: optionalId("Location") });

@ApiTags("Clinical charts")
@Controller()
export class ChartsController {
  @RequirePermission("patients.view", "encounters.view") @Get("patients/:id/vitals")
  vitals(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listVitals(auth, id);
  }

  @RequirePermission("patients.view", "encounters.view") @Get("patients/:id/records/:kind")
  list(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("kind") kind: string) {
    return operations.listRecords(auth, id, kind);
  }

  @RequirePermission("encounters.update") @Post("patients/:id/records/:kind")
  add(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("kind") kind: string, @Body() body: unknown) {
    return operations.addRecord(auth, id, kind, body);
  }

  @RequirePermission("encounters.update") @Patch("patients/:id/records/teeth/:recordId") @HttpCode(204) @YupBody(toothStatusSchema)
  tooth(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("recordId", idPipe) recordId: string, @Body(yupPipe(toothStatusSchema)) body: { status: ToothStatus }) {
    return operations.setToothStatus(auth, id, recordId, body.status);
  }

  @RequirePermission("encounters.update") @Patch("patients/:id/records/exercise-plans/:recordId/end") @HttpCode(204)
  endPlan(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Param("recordId", idPipe) recordId: string) {
    return operations.endExercisePlan(auth, id, recordId);
  }

  @RequirePermission("encounters.view") @Get("lab-cases")
  labCases(@Auth() auth: AuthContext, @Query(yupPipe(placeSchema)) query: { locationId?: string | null }) {
    return operations.listOpenLabCases(auth, query.locationId);
  }

  @RequirePermission("encounters.update") @Patch("lab-cases/:id") @HttpCode(204) @YupBody(caseStatusSchema)
  labCase(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(caseStatusSchema)) body: { status: "RECEIVED" | "FITTED" | "CANCELLED" }) {
    return operations.setLabCaseStatus(auth, id, body.status);
  }
}
