# Architecture

```
Browser ──► Next.js website (3100 for clinics, 3200 for the product owner)
   │
   └──────► NestJS API (4100) ──► MySQL 8
                   │
                   ├──► Redis + BullMQ ──► email, reminders
                   ├──► private upload folder
                   └──► OpenRouter (optional)
```

The website holds no business rules that matter for safety. The API checks every request again.

## Folders

The main ones for code. Every folder and file is explained in [project structure](project-structure.md).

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
| Forms and visit steps are data, not code | A clinic can change them without a release. Forms already sent and visits under way keep the old version |
| Product parts are switched per clinic group | `backend/src/common/modules.ts` lists the parts and the addresses they own. The guard answers `MODULE_OFF` for a part that is off, and its data stays stored |
| Reminders and checks run in the queue | A slow email server never blocks a screen |
| Money uses `Decimal` | No rounding errors |
| Patients have their own accounts and cookie | A patient session can never reach staff routes |
| Outside services are called from the server only | Keys never reach the browser |
| Times are stored in UTC | Each location has its own timezone |

## Known limits

- The billing check prepares visits. It does not send claims to an insurer or post insurer payments.
- Procedure codes such as CPT need a license. The app has no code list of its own; the clinic enters the codes it may use.
- There is no automatic insurance eligibility check and no connection to a named record system. Both need a contract with a provider.
- Possible duplicate patients are only pointed out. The app never merges records.
- Other systems receive patients, appointments and signed visits as FHIR R4. Nothing is read back from them, except lab results by HL7. This was tested with a stand-in server, not with a named product.
- The clinic's own words replace single words on English screens. Sentences that contain a name, a number or a date keep the standard words, and so does the Urdu version.
- The document reader needs a picture. PDF files are typed in by hand.
- JazzCash, Easypaisa and bank transfers are confirmed by hand. Tax invoices are printed, not sent to FBR.
- The medicine warning list is short and must be completed by the clinic. No warning does not mean that a combination is safe.
- Without a connection, the app shows an offline page. Work cannot be saved offline, and patient data is never kept on the device.
- A clinic's own domain needs a change on the web server. The app gives each clinic a page at `/c/<name>`.
- No-show risk is a simple calculation from past visits, not a trained model.
- A few screen-reader labels that contain names are partly English in the Urdu version.
- Diagnoses, vitals and plans cannot be deleted from an open visit. Add a correction in the notes.
- Reports that cross a daylight-saving change group days by the offset at the start of the range.
- Request limits are kept in memory, so run one API process.
- Documents are stored encrypted on the server disk and are not scanned for viruses.
