import { Body, Controller, Get, HttpCode, Param, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { YupBody } from "../../common/swagger.js";
import { optionalId } from "../../validators/fields.js";
import { idPipe, yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./stock.operations.js";

const placeSchema = Yup.object({ locationId: optionalId("Location") });

@ApiTags("Clinic stock")
@Controller()
export class InventoryController {
  @RequirePermission("inventory.view") @Get("stock")
  list(@Auth() auth: AuthContext, @Query(yupPipe(placeSchema)) query: { locationId?: string | null }) {
    return operations.listStock(auth, query.locationId);
  }

  @RequirePermission("inventory.manage") @Post("stock/receive") @YupBody(operations.receiveSchema)
  receive(@Auth() auth: AuthContext, @Body(yupPipe(operations.receiveSchema)) body: Yup.InferType<typeof operations.receiveSchema>) {
    return operations.receiveStock(auth, body);
  }

  @RequirePermission("inventory.view") @Get("stock/lots/:id/movements")
  movements(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listBatchMovements(auth, id);
  }

  @RequirePermission("inventory.manage") @Post("stock/lots/:id/adjust") @HttpCode(204) @YupBody(operations.adjustSchema)
  adjust(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.adjustSchema)) body: Yup.InferType<typeof operations.adjustSchema>) {
    return operations.adjustStock(auth, id, body);
  }

  @RequirePermission("encounters.update", "inventory.view") @Post("encounters/:id/stock-use") @YupBody(operations.useStockSchema)
  use(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(operations.useStockSchema)) body: Yup.InferType<typeof operations.useStockSchema>) {
    return operations.useInVisit(auth, id, body);
  }

  @RequirePermission("patients.view", "encounters.view") @Get("patients/:id/stock-use")
  patientUse(@Auth() auth: AuthContext, @Param("id", idPipe) id: string) {
    return operations.listPatientUse(auth, id);
  }
}
