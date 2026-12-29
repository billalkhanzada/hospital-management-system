# Backend guide

NestJS on Express, Prisma, MySQL, Yup, BullMQ and Swagger. The project uses ES modules, so local imports end in `.js`.

## Where things go

| What | Where |
| --- | --- |
| Routes and access rules | `src/modules/<name>/<name>.controller.ts` |
| Input validation and input types | `<name>.schemas.ts`, using `src/validators/fields.ts` |
| Business functions | `<name>.operations.ts` |
| Larger or shared database queries | `<name>.repository.ts` |
| Permissions | `src/common/permissions.ts` |
| Errors | `src/common/errors.ts`: `notFound`, `forbidden`, `conflict`, `invalid` |
| Background jobs | `src/queues` |
| Settings from the environment | `src/config/env.ts` |

Nest provides routing and modules. Business code is plain functions, so it is easy to read, reuse and call from scripts.

## Controllers

One line per route: access rule, method, validation, one function call.

```ts
@RequirePermission("doctors.manage") @Put(":id") @HttpCode(204) @YupBody(doctorDetailsSchema)
update(@Auth() auth: AuthContext, @Param("id", idPipe) id: string, @Body(yupPipe(doctorDetailsSchema)) body: DoctorDetailsInput) {
  return operations.updateDoctor(auth, id, body);
}
```

A route needs `@Public()`, `@SignedIn()` or `@RequirePermission(...)`. Without one, the guard refuses every request to it. `@YupBody` adds the same schema to Swagger.

## Business functions

- Take `auth` first and filter by `auth.organizationId` every time.
- For data that belongs to a location, use `locationScope(auth, locationId)` in lists and `assertLocation(auth, id)` before writes.
- Put related writes in `inTransaction` and pass `tx` to each query.
- Call `writeAudit(tx, auth, "patient.updated", "Patient", id)` in the same transaction. Never put patient or clinical text in the detail.
- Never trust prices, totals or roles from the browser. Load them again.

## Concurrency

When two people can change the same thing, choose one:

| Method | Example |
| --- | --- |
| Lock the row with `FOR UPDATE` | Bookings, payments |
| Compare a version | Visit notes |
| A unique key sent by the client | Payments |

## Money and time

Use the helpers in `common/money.ts` with `Decimal`. Never use floating-point numbers for money. Store UTC, and convert with `common/time.ts` and the location's timezone.

## Outside services and AI

- Load clinic keys with `findConnection(organizationId, kind)`. Never return or log them.
- Check the signature of every incoming webhook, and make handling it twice harmless.
- Call AI only through `askAi` in `modules/ai/openrouter.ts`. It checks the shape of the answer. Clinical use also needs `isClinicalAiOn`. Show AI text as a draft that a person saves.

## Background jobs

`queueMail` queues an email. `messagePatient` sends by the channel a patient prefers and keeps a record. Never send codes or passwords with it; use `deliverText`. Reminders and cleanup run every five minutes from `queues/reminders.ts`. With Redis, BullMQ runs them. Without Redis, they run inside the API process, which is meant for development only. To run the reminders once by hand: `npm run jobs:run --prefix backend`.

To add a job, add its name to `runJob` in `queues/queue.ts`. Make it safe to run twice.
