import { Module } from "@nestjs/common";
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
  ],
})
export class AppModule {}
