# Clinic Management Foundation

A web app for clinic groups with several locations. It can stand beside the record system a group already uses, or be its main system. Visits go from online booking to a file that is ready for billing without typing anything twice.

| Part | What it does |
| --- | --- |
| Intake and patient portal | Forms before the visit by private link or in the portal, uploads, consent with a signature, saved progress, staff see what is missing or needs a correction, answers fill the record |
| Scheduling | One calendar for providers, rooms and locations, visit types with length, room, forms and steps, repeating bookings, next opening across locations, online booking, waiting list, reminders |
| Tasks | The steps of a visit become tasks for the right role, with owner, due time and priority. Managers see late work by location |
| Billing preparation | Every visit is checked for insurance, provider, codes, signed note and authorization. Problems become tasks, ready visits leave as CSV |
| Staff and activity log | Invitations, roles, locations, two-step sign-in, and a log of views, edits, exports and sign-ins |
| Reports | Locations side by side. Every number has a written definition and opens its list |
| Patient record | Summary, notes from templates, vitals, codes, signed notes with dated amendments, orders and referrals with results, allergies, full export |
| Add-ons | Form builder with versions, insurance approvals with an AI draft, connections by FHIR R4 and HL7, clinic branding, import of patients, visits and documents |
| Also included | Reading of insurance cards and referrals, secure messages, forms in several languages, an AI draft for notes |

Each part can be switched on or off for a clinic group. Forms, visit steps, words and branding are settings, not code.

It does not send claims, post payments, write electronic prescriptions, check drug interactions or host video visits. Some features need an outside service, see the [connections guide](docs/connections-guide.md).

## Requirements

- Node.js 22.12 or newer
- MySQL 8
- Redis 7 for production (optional in development)
- Google Chrome for the browser tests

## Installation

Run these in the project folder:

```bash
npm run install:all   # packages for the root, backend and frontend
npm run setup         # creates backend/.env and frontend/.env.local with random secrets
npm run db:start      # starts a private MySQL on port 3307
npm run db:migrate    # creates the tables
npm run db:seed       # adds invented demo data
npm run dev           # starts the API and the website
```

Open http://localhost:3100. Demo accounts end in `@demo.test`: `admin`, `manager`, `reception`, `northdesk`, `nurse`, `billing`, `doctor`, `dentist`, `skin` and `physio`. They share the password stored as `SEED_PASSWORD` in `backend/.env`.

`db:start` needs the MySQL 8 server program on your computer. It uses its own data folder in `.local/mysql` and does not touch an installed MySQL service. To use your own server, change `DATABASE_URL` in `backend/.env` and skip `db:start`.

## Configuration

All settings live in `backend/.env` and `frontend/.env.local`. Each one is explained in the [development guide](docs/development-guide.md#environment-variables). Never commit these files.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | API on port 4100 and website on port 3100, both reload on change |
| `npm run build` | Production builds of both apps |
| `npm run typecheck` | Strict TypeScript checks |
| `npm run lint` | ESLint for both apps |
| `npm run test:browser` | Playwright tests on desktop and phone sizes |
| `npm run db:start` / `db:stop` | Start or stop the private MySQL |
| `npm run db:migrate` | Create and apply database changes in development |
| `npm run db:seed` | Add demo data to an empty database |
| `npm run platform:admin --prefix backend -- --email ...` | Let a person add and pause clinic groups. Add `--remove` to undo |
| `npm run org:create --prefix backend -- ...` | Create the first real clinic group, see [deployment](docs/deployment-guide.md#create-the-first-clinic-group) |

API documentation: http://localhost:4100/api/docs (development only).

## Deployment

The app runs on Laravel Forge with Nginx and PM2. Follow the [deployment guide](docs/deployment-guide.md).

## Documentation

| Guide | Contents |
| --- | --- |
| [Architecture](docs/architecture.md) | How the parts fit together, and known limits |
| [Database design](docs/database-design.md) | Tables, relations and data rules |
| [API documentation](docs/api-documentation.md) | Conventions and every endpoint |
| [Authentication](docs/authentication.md) | Sign-in, sessions and password reset |
| [Roles and permissions](docs/roles-and-permissions.md) | Who can do what, and how to change it |
| [Frontend guide](docs/frontend-guide.md) | Screens, forms and API calls |
| [Backend guide](docs/backend-guide.md) | Modules, business functions and queries |
| [Development guide](docs/development-guide.md) | Daily work, adding a feature, migrations and tests |
| [Deployment guide](docs/deployment-guide.md) | Forge, Nginx, PM2 and backups |
| [Connections guide](docs/connections-guide.md) | Email, WhatsApp by hand, AI and other systems |
| [Security guide](docs/security-guide.md) | Protections in place, and what the clinic must still do |
| [Troubleshooting](docs/troubleshooting.md) | Common problems and fixes |
