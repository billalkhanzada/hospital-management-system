import { Controller, Get, Header, Param, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { yupPipe } from "../../validators/yup.pipe.js";
import * as operations from "./reports.operations.js";
import * as schemas from "./reports.schemas.js";

@ApiTags("Reports")
@RequirePermission("reports.view")
@Controller("reports")
export class ReportsController {
  @Get(":kind")
  run(@Auth() auth: AuthContext, @Param("kind", yupPipe(schemas.reportKindSchema)) kind: schemas.ReportKind, @Query(yupPipe(schemas.reportQuerySchema)) query: schemas.ReportQuery) {
    return operations.runReport(auth, kind, query);
  }

  @Get(":kind/export") @Header("Content-Type", "text/csv; charset=utf-8") @Header("Content-Disposition", 'attachment; filename="report.csv"')
  export(@Auth() auth: AuthContext, @Param("kind", yupPipe(schemas.reportKindSchema)) kind: schemas.ReportKind, @Query(yupPipe(schemas.reportQuerySchema)) query: schemas.ReportQuery) {
    return operations.exportReport(auth, kind, query);
  }
}
