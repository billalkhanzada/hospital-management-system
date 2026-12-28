import { Module } from "@nestjs/common";
import { AiModule } from "./modules/ai/ai.module.js";
import { CatalogsModule } from "./modules/catalogs/catalogs.module.js";
import { ChartsModule } from "./modules/charts/charts.module.js";
import { ConnectionsModule } from "./modules/connections/connections.module.js";
import { FinanceModule } from "./modules/finance/finance.module.js";
import { FollowUpsModule } from "./modules/followups/followups.module.js";
import { FormsModule } from "./modules/forms/forms.module.js";
import { ImportsModule } from "./modules/imports/imports.module.js";
import { InsuranceModule } from "./modules/insurance/insurance.module.js";
import { InteropModule } from "./modules/interop/interop.module.js";
import { InventoryModule } from "./modules/inventory/inventory.module.js";
import { LabsModule } from "./modules/labs/labs.module.js";
import { WebhooksModule } from "./modules/payments-online/payments-online.module.js";
import { PlansModule } from "./modules/plans/plans.module.js";
import { PlatformModule } from "./modules/platform/platform.module.js";
import { PortalModule } from "./modules/portal/portal.module.js";
import { PublicModule } from "./modules/public/public.module.js";
import { AppointmentsModule } from "./modules/appointments/appointments.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { BillingModule } from "./modules/billing/billing.module.js";
import { DashboardModule } from "./modules/dashboard/dashboard.module.js";
import { DoctorsModule } from "./modules/doctors/doctors.module.js";
import { EncountersModule } from "./modules/encounters/encounters.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { LocationsModule } from "./modules/locations/locations.module.js";
import { NotificationsModule } from "./modules/notifications/notifications.module.js";
import { PatientsModule } from "./modules/patients/patients.module.js";
import { ReportsModule } from "./modules/reports/reports.module.js";
import { RolesModule } from "./modules/roles/roles.module.js";
import { SettingsModule } from "./modules/settings/settings.module.js";
import { SpecialtyFormsModule } from "./modules/specialty-forms/specialty-forms.module.js";
import { TasksModule } from "./modules/tasks/tasks.module.js";
import { UsersModule } from "./modules/users/users.module.js";

@Module({
  imports: [
    HealthModule, AuthModule, DashboardModule, LocationsModule, RolesModule, UsersModule, DoctorsModule, PatientsModule, AppointmentsModule,
    EncountersModule, SpecialtyFormsModule, TasksModule, BillingModule, ReportsModule, NotificationsModule, SettingsModule,
    AiModule, CatalogsModule, ChartsModule, ConnectionsModule, FinanceModule, FollowUpsModule, FormsModule, ImportsModule, InsuranceModule,
    InteropModule, InventoryModule, LabsModule, WebhooksModule, PlansModule, PlatformModule, PortalModule, PublicModule,
  ],
})
export class AppModule {}
