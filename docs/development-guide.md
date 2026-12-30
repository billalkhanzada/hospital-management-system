# Development guide

Follow the set-up in the [README](../README.md) first. Folders are explained in [project structure](project-structure.md).

## Environment variables

`backend/.env`:

| Name | Meaning |
| --- | --- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | API port, 4100 |
| `WEB_ORIGIN` | Address of the website, without a slash at the end |
| `OWNER_ORIGIN` | Address of the product owner's website, http://localhost:3200 |
| `DATABASE_URL` | `mysql://user:password@host:port/database` |
| `REDIS_URL` | Required in production. Empty in development runs jobs in the API process |
| `SESSION_IDLE_MINUTES`, `SESSION_MAX_HOURS` | Session length |
| `UPLOAD_DIR`, `UPLOAD_MAX_MB` | Private document folder and size limit |
| `SMTP_URL`, `MAIL_FROM` | Mail server. Required in production |
| `ENCRYPTION_KEY` | 64 hexadecimal characters. Encrypts uploaded files, saved keys and two-step secrets. Never change it |
| `BACKUP_KEY`, `BACKUP_DIR`, `MYSQL_BIN`, `CHECK_DATABASE_URL` | Optional, for `npm run backup`. See the [deployment guide](deployment-guide.md) |
| `SIGNUP_ON` | `true` lets new clinics open an account |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | AI. Only free models are accepted |
| `AI_ALLOW_REAL_PATIENTS` | `true` allows AI for patient records in production |
| `OPENROUTER_API_URL` | Only for tests with a stand-in server |
| `TRUST_PROXY` | Number of proxies in front of the API. Use 1 behind Nginx |
| `RATE_LIMIT_FACTOR` | 1 to 50. Multiplies the request limits when many people share one internet address. Set 20 before a full browser test run |
| `SEED_PASSWORD` | Password for demo accounts. Not used in production |

`frontend/.env.local`:

| Name | Meaning |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | API address including `/api`. It is built into the website, so restart `npm run dev` or build again after a change |

Outside these files, `MYSQLD_PATH` tells `npm run db:start` where the MySQL program is. Tests also accept `PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_API_URL` and `PLAYWRIGHT_CHANNEL`.

## Add a feature

Example: a list of equipment for each location.

1. **Database:** add the model to `backend/prisma/schema.prisma` with `organizationId`, `locationId` and indexes. Run `npm run db:migrate -- --name add_equipment`.
2. **Permissions:** add `equipment.view` and `equipment.manage`. See [Add a permission](roles-and-permissions.md#add-a-permission).
3. **API:** create `backend/src/modules/equipment` with a controller, schemas, operations and module. Copy the shape of `modules/locations`. Add the module to `app.module.ts`.
4. **Website:** create `frontend/src/features/equipment` with `types.ts`, `service.ts`, `schema.ts` and `components`. Add a key to `constants/query-keys.ts`.
5. **Route and menu:** add `src/app/(app)/equipment/page.tsx` and an entry in `constants/navigation.ts`.
6. **Tests:** add `frontend/tests/equipment.spec.ts` with one success and one failure case.
7. **Checks:** run `npm run typecheck`, `npm run lint` and `npm run test:browser`.

The [frontend](frontend-guide.md) and [backend](backend-guide.md) guides show where each kind of code belongs.

## Database

| Task | Command |
| --- | --- |
| Apply migrations that came with the code | `npm run db:deploy` |
| Create a migration | `npm run db:migrate -- --name short_description` |
| Add demo data | `npm run db:seed` |
| Browse data | `npx prisma studio` in `backend` |
| Start over with demo data | `npx prisma migrate reset` in `backend`, then `npm run db:seed` |

`migrate reset` deletes everything in the database named in `backend/.env`. Check that address first. The demo data is invented, and the seed refuses to run in production. Running it on an existing demo database keeps everything and only adds examples that are missing: patient forms, referrals and results, insurance approvals, messages, a restricted record and billing checks.

## Browser tests

Playwright is the only test tool in this project. The tests use the real API and database.

1. Start the database and both apps. For steadier results, build first: `npm run build`, then `npm start --prefix backend` and `npm start --prefix frontend`.
2. Run `npm run test:browser`.

| Task | Command in `frontend` |
| --- | --- |
| One file | `npx playwright test billing` |
| Phone size only | `npx playwright test --project=mobile` |
| Watch it run | `npx playwright test --headed` |
| Open the last report | `npx playwright show-report` |

- Tests use your installed Google Chrome. Set `PLAYWRIGHT_CHANNEL` to `msedge` to use Edge.
- Each test creates its own patient with a random name, so tests can run together and again. They leave these records in the demo database. Run them only against demo data.
- Tests that open links or codes read emails from `.local/mail`, so leave `SMTP_URL` empty.
- `manager` and `northdesk` are used only by the display tests, which end by setting them back to the standard look.

## Before you finish a change

- No `any`, no switched-off lint rules without a reason beside them.
- Loading, empty, error and no-permission states work.
- It works with the keyboard and at phone width.
- The guide for that area is still correct.
