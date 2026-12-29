import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as entries from "./clinical-entries.operations.js";
import { codesSchema, saveCodes } from "../billing-checks/billing-checks.operations.js";
import * as operations from "./encounters.operations.js";
import * as schemas from "./encounters.schemas.js";

@ApiTags("Visits and clinical records")
@Controller("encounters")
export class EncountersController {
  @RequirePermission("encounters.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.encounterQuerySchema)) query: schemas.EncounterQuery) {
    return operations.listEncounters(auth, query);
  }

  @RequirePermission("encounters.view") @Get(":id")
  get(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.getEncounter(auth, id);
  }

  @RequirePermission("encounters.view") @Get(":id/revisions")
  revisions(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listRevisions(auth, id);
  }

  @RequirePermission("encounters.create") @Post() @YupBody(schemas.createEncounterSchema)
  create(@Auth() auth: AuthContext, @Body(yupPipe(schemas.createEncounterSchema)) body: schemas.CreateEncounterInput) {
    return operations.createEncounter(auth, body);
  }

  @RequirePermission("encounters.update") @Put(":id") @YupBody(schemas.updateEncounterSchema)
  update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.updateEncounterSchema)) body: schemas.UpdateEncounterInput) {
    return operations.updateEncounter(auth, id, body);
  }

  @RequirePermission("encounters.sign") @Post(":id/sign") @HttpCode(204)
  sign(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.signEncounter(auth, id);
  }

  @RequirePermission("encounters.update") @Post(":id/addenda") @YupBody(schemas.addendumSchema)
  addAddendum(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.addendumSchema)) body: { text: string }) {
    return operations.addAddendum(auth, id, body.text);
  }

  @RequirePermission("encounters.update") @Post(":id/vitals") @YupBody(schemas.vitalsSchema)
  addVitals(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.vitalsSchema)) body: schemas.VitalsInput) {
    return entries.addVitals(auth, id, body);
  }

  @RequirePermission("encounters.view", "encounters.update") @Put(":id/codes") @HttpCode(204) @YupBody(codesSchema)
  async saveCodes(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(codesSchema)) body: Yup.InferType<typeof codesSchema>) {
    await operations.assertVisible(auth, id);
    await saveCodes(auth, id, body);
  }

  @RequirePermission("encounters.update") @Post(":id/diagnoses") @YupBody(schemas.diagnosisSchema)
  addDiagnosis(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.diagnosisSchema)) body: schemas.DiagnosisInput) {
    return entries.addDiagnosis(auth, id, body);
  }

  @RequirePermission("encounters.update") @Post(":id/treatment-plans") @YupBody(schemas.treatmentPlanSchema)
  addTreatmentPlan(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.treatmentPlanSchema)) body: schemas.TreatmentPlanInput) {
    return entries.addTreatmentPlan(auth, id, body);
  }

  @RequirePermission("encounters.update") @Post(":id/form-submissions") @YupBody(schemas.submissionSchema)
  submitForm(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.submissionSchema)) body: schemas.SubmissionInput) {
    return entries.submitForm(auth, id, body);
  }

  @RequirePermission("prescriptions.create") @Post(":id/prescriptions/check") @HttpCode(200) @YupBody(schemas.safetySchema)
  checkSafety(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.safetySchema)) body: schemas.SafetyInput) {
    return entries.previewSafety(auth, id, body);
  }

  @RequirePermission("prescriptions.create") @Post(":id/prescriptions") @YupBody(schemas.prescriptionSchema)
  addPrescription(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.prescriptionSchema)) body: schemas.PrescriptionInput) {
    return entries.addPrescription(auth, id, body);
  }
}

@ApiTags("Prescriptions")
@Controller("prescriptions")
export class PrescriptionsController {
  @RequirePermission("prescriptions.view") @Get()
  list(@Auth() auth: AuthContext, @Query(yupPipe(schemas.prescriptionQuerySchema)) query: schemas.PrescriptionQuery) {
    return entries.listPrescriptions(auth, query);
  }

  @RequirePermission("prescriptions.create") @Post(":id/cancel") @HttpCode(204) @YupBody(schemas.reasonSchema)
  cancel(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(schemas.reasonSchema)) body: { reason: string }) {
    return entries.cancelPrescription(auth, id, body.reason);
  }
}
