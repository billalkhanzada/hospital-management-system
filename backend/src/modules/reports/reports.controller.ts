import { Controller, Get, Header, Param, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, RequirePermission, type AuthContext } from "../../common/auth-context.js";
import { yupPipe } from "../../validators/yup.pipe.js";
import * as compare from "./operations-report.js";
import * as operations from "./reports.operations.js";
import * as schemas from "./reports.schemas.js";

const metricSchema = Yup.string().oneOf(compare.METRIC_KEYS, "This report does not exist").required();

@ApiTags("Reports")
@RequirePermission("reports.view")
@Controller("reports")
export class ReportsController {
  @Get("operations")
  operations(@Auth() auth: AuthContext, @Query(yupPipe(compare.operationsQuerySchema)) query: Yup.InferType<typeof compare.operationsQuerySchema>) {
    return compare.runOperationsReport(auth, query);
  }

  @Get("operations/export") @Header("Content-Type", "text/csv; charset=utf-8") @Header("Content-Disposition", 'attachment; filename="locations.csv"')
  exportOperations(@Auth() auth: AuthContext, @Query(yupPipe(compare.operationsQuerySchema)) query: Yup.InferType<typeof compare.operationsQuerySchema>) {
    return compare.exportOperations(auth, query);
  }

  @Get("operations/:metric")
  metric(@Auth() auth: AuthContext, @Param("metric", yupPipe(metricSchema)) metric: compare.MetricKey, @Query(yupPipe(compare.operationsQuerySchema)) query: Yup.InferType<typeof compare.operationsQuerySchema>) {
    return compare.listMetric(auth, metric, query);
  }

  @Get("operations/:metric/export") @Header("Content-Type", "text/csv; charset=utf-8") @Header("Content-Disposition", 'attachment; filename="list.csv"')
  exportMetric(@Auth() auth: AuthContext, @Param("metric", yupPipe(metricSchema)) metric: compare.MetricKey, @Query(yupPipe(compare.operationsQuerySchema)) query: Yup.InferType<typeof compare.operationsQuerySchema>) {
    return compare.exportMetric(auth, metric, query);
  }

  @Get(":kind")
  run(@Auth() auth: AuthContext, @Param("kind", yupPipe(schemas.reportKindSchema)) kind: schemas.ReportKind, @Query(yupPipe(schemas.reportQuerySchema)) query: schemas.ReportQuery) {
    return operations.runReport(auth, kind, query);
  }

  @Get(":kind/export") @Header("Content-Type", "text/csv; charset=utf-8") @Header("Content-Disposition", 'attachment; filename="report.csv"')
  export(@Auth() auth: AuthContext, @Param("kind", yupPipe(schemas.reportKindSchema)) kind: schemas.ReportKind, @Query(yupPipe(schemas.reportQuerySchema)) query: schemas.ReportQuery) {
    return operations.exportReport(auth, kind, query);
  }
}
