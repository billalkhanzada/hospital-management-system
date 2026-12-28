import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import * as Yup from "yup";
import { Auth, SignedIn, type AuthContext } from "../../common/auth-context.js";
import { optionalId } from "../../validators/fields.js";
import { yupPipe } from "../../validators/yup.pipe.js";
import { getDashboard } from "./dashboard.operations.js";

const querySchema = Yup.object({ locationId: optionalId("Location") });

@ApiTags("Dashboard")
@Controller("dashboard")
export class DashboardController {
  @SignedIn() @Get()
  get(@Auth() auth: AuthContext, @Query(yupPipe(querySchema)) query: { locationId?: string | null }) {
    return getDashboard(auth, query.locationId ?? null);
  }
}
