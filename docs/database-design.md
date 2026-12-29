# Database design

MySQL 8 with Prisma. The schema is `backend/prisma/schema.prisma`; migrations are in `backend/prisma/migrations`.

## Tables

| Area | Models |
| --- | --- |
| Clinic | `Organization`, `NumberSequence`, `Location`, `LocationHour`, `Integration`, `SyncItem` |
| Access | `User`, `Session`, `PasswordResetToken`, `Role`, `Permission`, `RolePermission`, `UserRole`, `UserLocation` |
| Platform | `ApiKey`, `AccessLink`, `Message` |
| Portal | `PatientAccount`, `PatientAccountMember`, `PatientSession`, `FormTemplate`, `PatientForm`, `SecureMessage` |
| People | `Patient`, `PatientMedicalHistory`, `PatientDocument`, `Doctor`, `StaffProfile` |
| Calendar | `VisitType`, `VisitTypeStep`, `Room`, `DoctorSchedule`, `DoctorTimeOff`, `Appointment`, `WaitlistEntry` |
| Clinical | `Encounter`, `EncounterRevision`, `EncounterAddendum`, `Vital`, `Diagnosis`, `TreatmentPlan`, `SpecialtyForm`, `SpecialtyFormSubmission` |
| Lists | `NoteTemplate`, `Insurer` |
| Orders | `CareOrder` |
| Insurance | `InsurancePolicy`, `Authorization` |
| Billing preparation | `ClinicalCode`, `EncounterProcedure`, `BillingReview`, `BillingExport` |
| Work | `Task`, `TaskComment`, `Notification` |
| History | `AuditLog`, `EmergencyAccess` |

## Relations

```
Organization ─┬─ Location ─┬─ Appointment ── Encounter ─┬─ Vital, Diagnosis, TreatmentPlan
              │                                          ├─ EncounterProcedure, BillingReview
              ├─ User ─┬─ UserRole ── Role               ├─ SpecialtyFormSubmission ── SpecialtyForm
              │        ├─ UserLocation ── Location       └─ EncounterRevision, EncounterAddendum
              │        └─ Doctor ── DoctorSchedule, DoctorTimeOff
              └─ Patient ── PatientMedicalHistory, PatientDocument
```

## Rules

- **Isolation:** queries always filter by `organizationId`. Location data also uses `locationScope(auth)`.
- **No hard deletes for records:** patients and documents are archived, appointments cancelled.
- **Numbers:** `NumberSequence` gives each clinic its own `P-000001` series without duplicates.
- **Bookings:** the doctor, room and patient rows are locked with `SELECT … FOR UPDATE` while overlaps are checked.
- **Notes:** `Encounter.version` rejects a save based on an older copy. The previous text goes to `EncounterRevision`.
- **Forms:** editing a form makes a new version. Old answers keep pointing to the version they were given for.
- **Visit steps:** the steps are copied to the appointment at check-in, so later changes to the visit type do not touch visits under way.
- **Billing check:** `BillingReview` stores the result for a visit and is refreshed when the note, codes, insurance or approval change. Only `READY` visits can be exported.
- **Restricted records:** `Patient.isRestricted` hides a record from everyone except the treating team. `EmergencyAccess` opens it for one hour with a reason.
- **Exports:** `BillingExport` keeps who exported which visits and when. A visit edited after its export is flagged.
- **Opening hours and schedules:** stored as minutes after midnight in the location's own time.

## The first migration step

The second migration turns the first version of this app into the agreed feature list. It drops the old invoice, payment, service and prescription tables. On a new database this changes nothing. If a database of the first version holds data you need, make a backup first.

## Changing the schema

1. Edit `schema.prisma`.
2. Run `npm run db:migrate -- --name short_description`.
3. Read the generated SQL before keeping it.
4. Production applies it with `npm run db:deploy --prefix backend`.

Never edit a migration that has already run in production.
