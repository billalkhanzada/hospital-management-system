import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Public } from "../../common/auth-context.js";
import { appError } from "../../common/errors.js";
import { prisma } from "../../database/prisma.js";

@ApiTags("Health")
@Controller("health")
export class HealthController {
  // Confirms the API can reach the database.
  @Public() @Get()
  async check() {
    await prisma.$queryRaw`SELECT 1`.catch(() => {
      throw appError(503, "DATABASE_DOWN", "The database is not reachable.");
    });
    return { status: "ok" };
  }
}
