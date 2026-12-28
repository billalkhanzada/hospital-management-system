# Architecture

```
Browser ──► Next.js website (3100)
   │
   └──────► NestJS API (4100) ──► MySQL 8
                   │
                   ├──► Redis + BullMQ ──► email, reminders
                   └──► private upload folder
```

The website holds no business rules that matter for safety. The API checks every request again.

## Folders

| Path | Contents |
| --- | --- |
| `frontend/src/app` | Routes only. Each page renders one screen component |
| `frontend/src/features/<name>` | Everything for one area: `components`, `service.ts`, `schema.ts`, `types.ts` |
| `frontend/src/components` | Shared UI, form and layout components |
| `frontend/tests` | Playwright tests |
| `backend/src/modules/<name>` | Controller, schemas, operations and repository for one area |
| `backend/src/common` | Shared helpers: access rules, errors, money, time, audit |
| `backend/src/queues` | Background jobs |
| `backend/prisma` | Schema, migrations, demo data and command-line scripts |
| `scripts` | Local setup and the private MySQL |

## One request

1. Middleware adds a request id and security headers, then checks limits and CSRF.
2. The guard loads the session and the user's permissions and locations. A route without an access rule is refused.
3. A Yup pipe validates the input and drops unknown fields.
4. The controller calls one function in `*.operations.ts`.
5. That function checks location access and business rules, then reads or writes through Prisma. Related writes share one transaction with their audit entry.
6. The error filter turns every failure into the same response shape.

## Main decisions

| Decision | Reason |
| --- | --- |
| Server sessions, not JWT | Signing out or deactivating someone works at once |
| Every record has `organizationId` | Clinics on one installation never see each other's data |
| Double booking is prevented with row locks | Two people can press "Book" at the same moment |
| Signed visits are locked | Corrections become addenda, so history stays intact |
| Specialty forms are data, not code | A clinic can change its questions without a release |
| Money uses `Decimal` | No rounding errors |
| Times are stored in UTC | Each location has its own timezone |

## Known limits

- Integrations store connection details only. No HL7, FHIR or other data is exchanged yet.
- Payments are records of money received elsewhere. No card is charged.
- Diagnoses, vitals and plans cannot be deleted from an open visit. Add a correction in the notes.
- Reports that cross a daylight-saving change group days by the offset at the start of the range.
- Request limits are kept in memory, so run one API process.
- Documents are stored on the server disk and are not scanned for viruses.
