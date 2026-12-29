# Database design

MySQL 8 with Prisma. The schema is `backend/prisma/schema.prisma`; migrations are in `backend/prisma/migrations`.

## Tables

| Area | Models |
| --- | --- |
| Clinic | `Organization`, `NumberSequence`, `Location`, `LocationHour`, `Integration`, `SyncItem` |
| Access | `User`, `Session`, `PasswordResetToken`, `Role`, `Permission`, `RolePermission`, `UserRole`, `UserLocation` |
| Platform | `Plan`, `ApiKey`, `AccessLink`, `Message` |
| Portal | `PatientAccount`, `PatientAccountMember`, `PatientSession`, `FormTemplate`, `PatientForm`, `SecureMessage`, `Feedback` |
| People | `Patient`, `PatientMedicalHistory`, `PatientDocument`, `Doctor`, `StaffProfile` |
| Calendar | `VisitType`, `VisitTypeStep`, `Room`, `DoctorSchedule`, `DoctorTimeOff`, `Appointment`, `WaitlistEntry`, `Recall` |
| Clinical | `Encounter`, `EncounterRevision`, `EncounterAddendum`, `Vital`, `Diagnosis`, `TreatmentPlan`, `Prescription`, `PrescriptionItem`, `SpecialtyForm`, `SpecialtyFormSubmission` |
| Lists | `Medicine`, `DrugInteraction`, `PrescriptionTemplate`, `NoteTemplate`, `LabTest`, `Exercise` |
| Charts and labs | `LabOrder`, `LabOrderItem`, `LabCase`, `BodyChart`, `ToothRecord`, `PerioExam`, `Vaccination`, `OutcomeScore`, `ExercisePlan`, `Letter` |
| Orders | `CareOrder` |
| Billing preparation | `ClinicalCode`, `EncounterProcedure`, `BillingReview`, `BillingExport`, `Authorization` |
| Stock | `InventoryItem`, `StockBatch`, `StockMovement` |
| Work | `Task`, `TaskComment`, `Notification` |
| Money | `ServiceItem`, `Invoice`, `InvoiceItem`, `Payment`, `Estimate`, `CarePlan`, `PatientPlan`, `PlanUse`, `Insurer`, `InsurancePolicy`, `Claim`, `Installment`, `CreditEntry`, `Expense`, `PayrollRun`, `TransferClaim` |
| History | `AuditLog`, `EmergencyAccess` |

## Relations

```
Organization ─┬─ Location ─┬─ Appointment ── Encounter ─┬─ Vital, Diagnosis, TreatmentPlan
              │            └─ Invoice                    ├─ Prescription ── PrescriptionItem
              ├─ User ─┬─ UserRole ── Role               ├─ SpecialtyFormSubmission ── SpecialtyForm
              │        ├─ UserLocation ── Location       └─ EncounterRevision, EncounterAddendum
              │        └─ Doctor ── DoctorSchedule, DoctorTimeOff
              └─ Patient ── PatientMedicalHistory, PatientDocument
Invoice ── InvoiceItem, Payment
```

## Rules

- **Isolation:** queries always filter by `organizationId`. Location data also uses `locationScope(auth)`.
- **No hard deletes for records:** patients and documents are archived, invoices voided, prescriptions and appointments cancelled.
- **Numbers:** `NumberSequence` gives each clinic its own `P-000001` and `INV-000001` series without duplicates.
- **Bookings:** the doctor, room and patient rows are locked with `SELECT … FOR UPDATE` while overlaps are checked.
- **Notes:** `Encounter.version` rejects a save based on an older copy. The previous text goes to `EncounterRevision`.
- **Forms:** editing a form makes a new version. Old answers keep pointing to the version they were given for.
- **Visit steps:** the steps are copied to the appointment at check-in, so later changes to the visit type do not touch visits under way.
- **Billing check:** `BillingReview` stores the result for a visit and is refreshed when the note, codes, insurance or approval change. Only `READY` visits can be exported.
- **Restricted records:** `Patient.isRestricted` hides a record from everyone except the treating team. `EmergencyAccess` opens it for one hour with a reason.
- **Payments:** `Payment.requestKey` is unique, so a repeated click or retry records the money once.
- **Prices:** invoice lines copy the description and price, so later price changes do not alter them.
- **Opening hours and schedules:** stored as minutes after midnight in the location's own time.

## Changing the schema

1. Edit `schema.prisma`.
2. Run `npm run db:migrate -- --name short_description`.
3. Read the generated SQL before keeping it.
4. Production applies it with `npm run db:deploy --prefix backend`.

Never edit a migration that has already run in production.
