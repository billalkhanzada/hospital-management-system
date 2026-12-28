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

Names: `appointments`, `patients`, `visits`, `doctors`, `staff`, `revenue`, `payments`, `locations`.

`GET /api/reports/{kind}?from=2026-01-01&to=2026-01-31`, or `/export` for CSV. The names are defined in `backend/src/modules/reports`. Revenue and payment reports also need `reports.financial`.

## Endpoints

This table was generated from the controllers.

| Method | Path | Needs |
| --- | --- | --- |
| GET | `/api/appointments` | `appointments.view` |
| GET | `/api/appointments/:id` | `appointments.view` |
| POST | `/api/appointments` | `appointments.create` |
| PUT | `/api/appointments/:id` | `appointments.update` |
| POST | `/api/appointments/:id/reschedule` | `appointments.update` |
| POST | `/api/appointments/:id/status` | `appointments.update` |
| POST | `/api/appointments/:id/cancel` | `appointments.cancel` |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Signed in |
| GET | `/api/auth/me` | Signed in |
| PATCH | `/api/auth/profile` | Signed in |
| POST | `/api/auth/change-password` | Signed in |
| POST | `/api/auth/forgot-password` | Public |
| POST | `/api/auth/reset-password` | Public |
| GET | `/api/invoices` | `billing.view` |
| GET | `/api/invoices/:id` | `billing.view` |
| POST | `/api/invoices` | `billing.create` |
| POST | `/api/invoices/:id/payments` | `billing.update` |
| POST | `/api/invoices/:id/refunds` | `billing.refund` |
| POST | `/api/invoices/:id/void` | `billing.update` |
| GET | `/api/services` | `billing.view` |
| POST | `/api/services` | `services.manage` |
| PUT | `/api/services/:id` | `services.manage` |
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
| POST | `/api/encounters/:id/diagnoses` | `encounters.update` |
| POST | `/api/encounters/:id/treatment-plans` | `encounters.update` |
| POST | `/api/encounters/:id/form-submissions` | `encounters.update` |
| POST | `/api/encounters/:id/prescriptions` | `prescriptions.create` |
| GET | `/api/prescriptions` | `prescriptions.view` |
| POST | `/api/prescriptions/:id/cancel` | `prescriptions.create` |
| GET | `/api/health` | Public |
| GET | `/api/locations` | `locations.view` |
| GET | `/api/locations/:id` | `locations.view` |
| POST | `/api/locations` | `locations.manage` |
| PUT | `/api/locations/:id` | `locations.manage` |
| PATCH | `/api/locations/:id/status` | `locations.manage` |
| GET | `/api/notifications` | Signed in |
| GET | `/api/notifications/unread-count` | Signed in |
| POST | `/api/notifications/read-all` | Signed in |
| POST | `/api/notifications/:id/read` | Signed in |
| GET | `/api/patients` | `patients.view` |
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
| GET | `/api/reports/:kind` | `reports.view` |
| GET | `/api/reports/:kind/export` | `reports.view` |
| GET | `/api/roles` | `users.view` |
| GET | `/api/roles/permissions` | `roles.manage` |
| POST | `/api/roles` | `roles.manage` |
| PUT | `/api/roles/:id` | `roles.manage` |
| DELETE | `/api/roles/:id` | `roles.manage` |
| GET | `/api/settings` | `settings.manage` |
| PUT | `/api/settings` | `settings.manage` |
| GET | `/api/integrations` | `settings.manage` |
| PUT | `/api/integrations` | `settings.manage` |
| DELETE | `/api/integrations/:id` | `settings.manage` |
| GET | `/api/audit-logs` | `audit.view` |
| GET | `/api/specialty-forms` | Signed in |
| POST | `/api/specialty-forms` | `forms.manage` |
| PUT | `/api/specialty-forms/:id` | `forms.manage` |
| GET | `/api/tasks` | `tasks.view` |
| GET | `/api/tasks/:id` | `tasks.view` |
| POST | `/api/tasks` | `tasks.manage` |
| PUT | `/api/tasks/:id` | `tasks.manage` |
| POST | `/api/tasks/:id/status` | `tasks.manage` |
| POST | `/api/tasks/:id/comments` | `tasks.manage` |
| GET | `/api/users` | `users.view` |
| GET | `/api/users/assignees` | `tasks.manage` |
| GET | `/api/users/:id` | `users.view` |
| POST | `/api/users` | `users.manage` |
| PUT | `/api/users/:id` | `users.manage` |
| PATCH | `/api/users/:id/status` | `users.manage` |
