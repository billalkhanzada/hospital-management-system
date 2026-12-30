# API documentation

Base address: `/api`. In development, the interactive version is at http://localhost:4100/api/docs. It is switched off in production.

## Conventions

- JSON in and out. Documents are uploaded as `multipart/form-data` in a field named `file`.
- Sign-in sets an HttpOnly cookie. Send requests with credentials.
- Every write needs the header `X-Requested-With: clinic-web`.
- Dates are `YYYY-MM-DD`. Times are ISO 8601 in UTC. Money is a string such as `"1250.50"`.
- Lists accept `page` and `pageSize`, and return `items`, `total`, `page` and `pageSize`.
- Most lists accept `locationId`. Without it, they cover every location the person may see.
- Each response has an `X-Request-Id` header. Use it to find the matching log line.

## Errors

```json
{ "code": "VALIDATION_FAILED", "message": "Please check the highlighted fields.", "fields": { "phone": "Enter a valid phone number" }, "requestId": "…" }
```

| Status | Meaning |
| --- | --- |
| 401 | Not signed in, or the session ended |
| 403 | No permission, or no access to that location |
| 404 | Not found in this clinic |
| 409 | Conflict: time already taken, newer version saved, duplicate email |
| 422 | Input is not valid. `fields` names each problem |
| 429 | Too many requests |

## Reports

Names: `appointments`, `patients`, `visits`, `doctors`, `staff`, `revenue`, `payments`, `profit`, `locations`.

`GET /api/reports/{kind}?from=2026-01-01&to=2026-01-31`, or `/export` for CSV. The names are defined in `backend/src/modules/reports`. Revenue and payment reports also need `reports.financial`.

`GET /api/reports/operations` compares locations with six numbers: `visits`, `noShows`, `openSlots`, `lateTasks`, `incompleteIntake` and `billingFixes`. It accepts `from`, `to`, `locationId`, `doctorId` and `visitTypeId`. Add `/{number}` for the list behind a number, and `/export` for CSV. Each answer contains the written definition.

## Special answers

| Code | Status | Meaning |
| --- | --- | --- |
| `MODULE_OFF` | 403 | The clinic group switched this part off |
| `RESTRICTED` | 403 | The patient record needs emergency access |
| `TWO_STEP_NEEDED` | 403 | The clinic asks for two-step sign-in. Set it up first |
| `ALREADY_EXPORTED` | 409 | Send `allowRepeat: true` to export the visits again |

## Endpoints

This table was generated from the controllers.

| Method | Path | Needs |
| --- | --- | --- |
| GET | `/api/ai` | Signed in |
| POST | `/api/encounters/:id/ai-draft` | `ai.use`, `encounters.update` |
| POST | `/api/patients/:id/documents/:documentId/read` | `ai.use`, `patients.documents` |
| PUT | `/api/patients/:id/documents/:documentId/details` | `patients.documents`, `patients.update` |
| POST | `/api/patients/:id/ai-summary` | `ai.use`, `patients.view`, `encounters.view`, `prescriptions.view`, `labs.view` |
| GET | `/api/appointments` | `appointments.view` |
| GET | `/api/appointments/next-openings` | `appointments.view` |
| GET | `/api/appointments/:id/history` | `appointments.view` |
| GET | `/api/appointments/:id` | `appointments.view` |
| POST | `/api/appointments` | `appointments.create` |
| PUT | `/api/appointments/:id` | `appointments.update` |
| POST | `/api/appointments/:id/reschedule` | `appointments.update` |
| POST | `/api/appointments/:id/status` | `appointments.update` |
| POST | `/api/appointments/:id/call` | `appointments.update` |
| POST | `/api/appointments/:id/cancel` | `appointments.cancel` |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Signed in |
| GET | `/api/auth/me` | Signed in |
| PATCH | `/api/auth/profile` | Signed in |
| PUT | `/api/auth/preferences` | Signed in |
| POST | `/api/auth/change-password` | Signed in |
| POST | `/api/auth/two-factor` | Signed in |
| POST | `/api/auth/two-factor/enable` | Signed in |
| POST | `/api/auth/two-factor/disable` | Signed in |
| POST | `/api/auth/forgot-password` | Public |
| POST | `/api/auth/reset-password` | Public |
| GET | `/api/authorizations` | `authorizations.manage` |
| POST | `/api/authorizations` | `authorizations.manage` |
| PUT | `/api/authorizations/:id` | `authorizations.manage` |
| GET | `/api/authorizations/:id/gaps` | `authorizations.manage` |
| POST | `/api/authorizations/:id/ai-draft` | `authorizations.manage`, `ai.use`, `encounters.view`, `prescriptions.view`, `patients.documents` |
| GET | `/api/invoices` | `billing.view` |
| GET | `/api/invoices/:id` | `billing.view` |
| POST | `/api/invoices` | `billing.create` |
| POST | `/api/invoices/:id/payments` | `billing.update` |
| POST | `/api/invoices/:id/refunds` | `billing.refund` |
| POST | `/api/invoices/:id/void` | `billing.update` |
| GET | `/api/services` | `billing.view` |
| POST | `/api/services` | `services.manage` |
| PUT | `/api/services/:id` | `services.manage` |
| GET | `/api/billing-checks` | `coding.view` |
| GET | `/api/billing-checks/exports` | `coding.view` |
| POST | `/api/billing-checks/export` | `coding.manage` |
| GET | `/api/billing-checks/:id` | `coding.view` |
| PUT | `/api/billing-checks/:id/codes` | `coding.manage` |
| PUT | `/api/billing-checks/:id/payer` | `coding.manage` |
| POST | `/api/billing-checks/:id/hold` | `coding.manage` |
| POST | `/api/billing-checks/:id/release` | `coding.manage` |
| POST | `/api/billing-checks/:id/send-fixes` | `coding.manage` |
| GET | `/api/care-orders` | `encounters.view` |
| POST | `/api/care-orders` | `encounters.update` |
| POST | `/api/care-orders/:id/status` | `encounters.update` |
| POST | `/api/care-orders/:id/result` | `encounters.update`, `patients.documents` |
| GET | `/api/catalogs/:kind` | Signed in |
| POST | `/api/catalogs/:kind` | Signed in |
| PUT | `/api/catalogs/:kind/:id` | Signed in |
| DELETE | `/api/catalogs/:kind/:id` | Signed in |
| GET | `/api/patients/:id/vitals` | `patients.view`, `encounters.view` |
| GET | `/api/patients/:id/records/:kind` | `patients.view`, `encounters.view` |
| POST | `/api/patients/:id/records/:kind` | `encounters.update` |
| PATCH | `/api/patients/:id/records/teeth/:recordId` | `encounters.update` |
| PATCH | `/api/patients/:id/records/exercise-plans/:recordId/end` | `encounters.update` |
| GET | `/api/lab-cases` | `encounters.view` |
| PATCH | `/api/lab-cases/:id` | `encounters.update` |
| GET | `/api/dashboard` | Signed in |
| GET | `/api/doctors` | `doctors.view` |
| GET | `/api/doctors/:id` | `doctors.view` |
| GET | `/api/doctors/:id/availability` | `doctors.view` |
| PUT | `/api/doctors/:id` | `doctors.manage` |
| PUT | `/api/doctors/:id/schedule` | `schedules.manage` |
| POST | `/api/doctors/:id/time-off` | `schedules.manage` |
| DELETE | `/api/doctors/:id/time-off/:timeOffId` | `schedules.manage` |
| GET | `/api/encounters` | `encounters.view` |
| GET | `/api/encounters/:id` | `encounters.view` |
| GET | `/api/encounters/:id/revisions` | `encounters.view` |
| POST | `/api/encounters` | `encounters.create` |
| PUT | `/api/encounters/:id` | `encounters.update` |
| POST | `/api/encounters/:id/sign` | `encounters.sign` |
| POST | `/api/encounters/:id/addenda` | `encounters.update` |
| POST | `/api/encounters/:id/vitals` | `encounters.update` |
| PUT | `/api/encounters/:id/codes` | `encounters.view`, `encounters.update` |
| POST | `/api/encounters/:id/diagnoses` | `encounters.update` |
| POST | `/api/encounters/:id/treatment-plans` | `encounters.update` |
| POST | `/api/encounters/:id/form-submissions` | `encounters.update` |
| POST | `/api/encounters/:id/prescriptions/check` | `prescriptions.create` |
| POST | `/api/encounters/:id/prescriptions` | `prescriptions.create` |
| GET | `/api/prescriptions` | `prescriptions.view` |
| POST | `/api/prescriptions/:id/cancel` | `prescriptions.create` |
| GET | `/api/invoices/:id/extras` | `billing.view` |
| PUT | `/api/invoices/:id/installments` | `billing.update` |
| POST | `/api/invoices/:id/use-credit` | `billing.update` |
| GET | `/api/patients/:id/credit` | `billing.view` |
| POST | `/api/patients/:id/credit` | `billing.update` |
| GET | `/api/transfers` | `billing.view` |
| POST | `/api/transfers/:id/confirm` | `billing.update` |
| POST | `/api/transfers/:id/reject` | `billing.update` |
| GET | `/api/expenses` | `expenses.manage` |
| POST | `/api/expenses` | `expenses.manage` |
| POST | `/api/expenses/:id/void` | `expenses.manage` |
| GET | `/api/payroll` | `payroll.manage` |
| GET | `/api/payroll/staff` | `payroll.manage` |
| PUT | `/api/payroll/staff/:id` | `payroll.manage` |
| POST | `/api/payroll` | `payroll.manage` |
| PUT | `/api/payroll/:id` | `payroll.manage` |
| POST | `/api/payroll/:id/pay` | `payroll.manage` |
| DELETE | `/api/payroll/:id` | `payroll.manage` |
| GET | `/api/follow-ups/waitlist` | `followups.manage` |
| POST | `/api/follow-ups/waitlist` | `followups.manage` |
| PATCH | `/api/follow-ups/waitlist/:id` | `followups.manage` |
| GET | `/api/follow-ups/recalls` | `followups.manage` |
| POST | `/api/follow-ups/recalls` | `followups.manage` |
| PATCH | `/api/follow-ups/recalls/:id` | `followups.manage` |
| GET | `/api/follow-ups/messages` | `followups.manage` |
| POST | `/api/follow-ups/messages/:id/sent` | `followups.manage` |
| GET | `/api/follow-ups/feedback` | `followups.manage` |
| GET | `/api/follow-ups/no-show-risk` | `followups.manage` |
| GET | `/api/patients/:id/forms` | `patients.view` |
| POST | `/api/patients/:id/forms` | `patients.update` |
| GET | `/api/patient-forms` | `patients.view` |
| POST | `/api/patient-forms/:id/correction` | `patients.update` |
| PUT | `/api/form-templates/:id/translations` | `forms.manage` |
| GET | `/api/patient-forms/:id` | `patients.documents` |
| POST | `/api/patient-forms/:id/cancel` | `patients.documents` |
| GET | `/api/health` | Public |
| POST | `/api/patient-files/import` | `patients.create`, `patients.view` |
| POST | `/api/patient-files/import-visits` | `settings.manage`, `audit.view` |
| POST | `/api/patient-files/import-documents` | `settings.manage`, `patients.documents` |
| GET | `/api/patient-files/export` | `patients.view`, `audit.view` |
| GET | `/api/patients/:id/policies` | `billing.view` |
| PUT | `/api/patients/:id/policies` | `billing.update` |
| GET | `/api/claims` | `billing.view` |
| POST | `/api/invoices/:id/claims` | `insurance.manage` |
| PATCH | `/api/claims/:id` | `insurance.manage` |
| GET | `/api/api-keys` | `settings.manage` |
| POST | `/api/api-keys` | `settings.manage`, `locations.all`, `patients.view`, `encounters.view`, `labs.view`, `prescriptions.view` |
| DELETE | `/api/api-keys/:id` | `settings.manage` |
| GET | `/api/interop/fhir/metadata` | Public |
| GET | `/api/interop/fhir/:type` | Public |
| POST | `/api/interop/hl7` | Public |
| GET | `/api/stock` | `inventory.view` |
| POST | `/api/stock/receive` | `inventory.manage` |
| GET | `/api/stock/lots/:id/movements` | `inventory.view` |
| POST | `/api/stock/lots/:id/adjust` | `inventory.manage` |
| POST | `/api/encounters/:id/stock-use` | `encounters.update`, `inventory.view` |
| GET | `/api/patients/:id/stock-use` | `patients.view`, `encounters.view` |
| GET | `/api/lab-orders` | `labs.view` |
| GET | `/api/lab-orders/:id` | `labs.view` |
| POST | `/api/lab-orders` | `labs.manage` |
| PUT | `/api/lab-orders/:id/results` | `labs.manage` |
| POST | `/api/lab-orders/:id/review` | `labs.manage` |
| PATCH | `/api/lab-orders/:id/status` | `labs.manage` |
| GET | `/api/locations` | `locations.view` |
| GET | `/api/locations/:id` | `locations.view` |
| POST | `/api/locations` | `locations.manage` |
| PUT | `/api/locations/:id` | `locations.manage` |
| POST | `/api/locations/:id/screen` | `locations.manage` |
| PATCH | `/api/locations/:id/status` | `locations.manage` |
| GET | `/api/notifications` | Signed in |
| GET | `/api/notifications/unread-count` | Signed in |
| POST | `/api/notifications/read-all` | Signed in |
| POST | `/api/notifications/:id/read` | Signed in |
| GET | `/api/patients` | `patients.view` |
| GET | `/api/patients/emergency-access` | `audit.view`, `records.restricted` |
| POST | `/api/patients/:id/emergency-access` | `patients.view` |
| PUT | `/api/patients/:id/restricted` | `records.restricted` |
| GET | `/api/patients/:id/duplicates` | `patients.view` |
| POST | `/api/patients/:id/duplicates/:otherId/separate` | `patients.update` |
| GET | `/api/patients/:id/export` | `patients.view`, `encounters.view`, `patients.documents` |
| GET | `/api/patients/:id` | `patients.view` |
| POST | `/api/patients` | `patients.create` |
| PUT | `/api/patients/:id` | `patients.update` |
| PATCH | `/api/patients/:id/archive` | `patients.archive` |
| GET | `/api/patients/:id/history` | `patients.view`, `encounters.view` |
| POST | `/api/patients/:id/history` | `encounters.update` |
| PATCH | `/api/patients/:id/history/:entryId` | `encounters.update` |
| GET | `/api/patients/:id/documents` | `patients.documents` |
| POST | `/api/patients/:id/documents` | `patients.documents` |
| GET | `/api/patients/:id/documents/:documentId` | `patients.documents` |
| PATCH | `/api/patients/:id/documents/:documentId/archive` | `patients.documents` |
| GET | `/api/patients/:id/plans` | `billing.view` |
| POST | `/api/patients/:id/plans` | `billing.create` |
| POST | `/api/patient-plans/:id/use` | `billing.update` |
| GET | `/api/patients/:id/estimates` | `billing.view` |
| POST | `/api/patients/:id/estimates` | `billing.create` |
| PATCH | `/api/estimates/:id` | `billing.create` |
| POST | `/api/estimates/:id/invoice` | `billing.create` |
| GET | `/api/platform/clinics` | Product owner, only from the owner's website |
| POST | `/api/platform/clinics` | Product owner, only from the owner's website |
| GET | `/api/platform/clinics/:id` | Product owner, only from the owner's website |
| PUT | `/api/platform/clinics/:id` | Product owner, only from the owner's website |
| PATCH | `/api/platform/clinics/:id` | Product owner, only from the owner's website |
| POST | `/api/platform/clinics/:id/welcome` | Product owner, only from the owner's website |
| POST | `/api/platform/email-check` | Product owner, only from the owner's website |
| GET | `/api/platform/mail` | Product owner, only from the owner's website |
| POST | `/api/platform/mail/test` | Product owner, only from the owner's website |
| GET | `/api/platform/plans` | Product owner, only from the owner's website |
| PUT | `/api/platform/plans` | Product owner, only from the owner's website |
| GET | `/api/subscription` | `settings.manage` |
| POST | `/api/portal/code` | Public |
| POST | `/api/portal/login` | Public |
| POST | `/api/portal/logout` | Public |
| GET | `/api/portal/me` | Public |
| GET | `/api/portal/appointments` | Public |
| POST | `/api/portal/appointments` | Public |
| POST | `/api/portal/appointments/:id/cancel` | Public |
| GET | `/api/portal/health` | Public |
| GET | `/api/portal/invoices` | Public |
| POST | `/api/portal/invoices/:id/transfer` | Public |
| GET | `/api/portal/documents` | Public |
| GET | `/api/portal/documents/:id` | Public |
| GET | `/api/portal/messages` | Public |
| POST | `/api/portal/messages` | Public |
| GET | `/api/portal/forms` | Public |
| POST | `/api/portal/forms/:id/progress` | Public |
| POST | `/api/portal/forms/:id/files` | Public |
| POST | `/api/portal/forms/:id` | Public |
| GET | `/api/patients/:id/family` | `patients.view` |
| POST | `/api/patients/:id/family` | `patients.update` |
| DELETE | `/api/patients/:id/family/:relativeId` | `patients.update` |
| POST | `/api/patients/:id/portal-code` | `patients.update` |
| GET | `/api/public/clinics/:slug` | Public |
| GET | `/api/public/clinics/:slug/logo` | Public |
| GET | `/api/public/clinics/:slug/slots` | Public |
| POST | `/api/public/clinics/:slug/bookings` | Public |
| GET | `/api/public/appointment` | Public |
| POST | `/api/public/appointment/cancel` | Public |
| POST | `/api/public/appointment/confirm` | Public |
| POST | `/api/public/appointment/move` | Public |
| GET | `/api/public/form` | Public |
| POST | `/api/public/form/progress` | Public |
| POST | `/api/public/form/files` | Public |
| POST | `/api/public/form` | Public |
| GET | `/api/public/feedback` | Public |
| POST | `/api/public/feedback` | Public |
| GET | `/api/public/display` | Public |
| GET | `/api/public/plans` | Public |
| POST | `/api/public/signup` | Public |
| GET | `/api/reports/operations` | `reports.view` |
| GET | `/api/reports/operations/export` | `reports.view` |
| GET | `/api/reports/operations/:metric` | `reports.view` |
| GET | `/api/reports/operations/:metric/export` | `reports.view` |
| GET | `/api/reports/:kind` | `reports.view` |
| GET | `/api/reports/:kind/export` | `reports.view` |
| GET | `/api/roles` | `users.view` |
| GET | `/api/roles/permissions` | `roles.manage` |
| POST | `/api/roles` | `roles.manage` |
| PUT | `/api/roles/:id` | `roles.manage` |
| DELETE | `/api/roles/:id` | `roles.manage` |
| GET | `/api/secure-messages` | `followups.manage` |
| GET | `/api/patients/:id/messages` | `followups.manage` |
| POST | `/api/patients/:id/messages` | `followups.manage` |
| GET | `/api/settings` | `settings.manage` |
| PUT | `/api/settings` | `settings.manage` |
| PUT | `/api/settings/modules` | `settings.manage` |
| PUT | `/api/settings/logo` | `settings.manage` |
| GET | `/api/integrations` | `settings.manage` |
| PUT | `/api/integrations` | `settings.manage` |
| DELETE | `/api/integrations/:id` | `settings.manage` |
| GET | `/api/sync-items` | `settings.manage` |
| POST | `/api/integrations/:id/run` | `settings.manage` |
| POST | `/api/integrations/:id/retry` | `settings.manage` |
| GET | `/api/audit-logs` | `audit.view` |
| GET | `/api/specialty-forms` | Signed in |
| POST | `/api/specialty-forms` | `forms.manage` |
| PUT | `/api/specialty-forms/:id` | `forms.manage` |
| GET | `/api/tasks` | `tasks.view` |
| GET | `/api/tasks/:id` | `tasks.view` |
| POST | `/api/tasks` | `tasks.manage` |
| PUT | `/api/tasks/:id` | `tasks.manage` |
| POST | `/api/tasks/:id/status` | `tasks.manage` |
| POST | `/api/tasks/:id/claim` | `tasks.manage` |
| POST | `/api/tasks/:id/comments` | `tasks.manage` |
| GET | `/api/users` | `users.view` |
| GET | `/api/users/assignees` | `tasks.manage` |
| GET | `/api/users/:id` | `users.view` |
| POST | `/api/users` | `users.manage` |
| PUT | `/api/users/:id` | `users.manage` |
| PATCH | `/api/users/:id/status` | `users.manage` |
| GET | `/api/visit-types` | `appointments.view` |
| POST | `/api/visit-types` | `schedules.manage` |
| PUT | `/api/visit-types/:id` | `schedules.manage` |
| GET | `/api/rooms` | `appointments.view` |
| POST | `/api/rooms` | `schedules.manage` |
| PUT | `/api/rooms/:id` | `schedules.manage` |
