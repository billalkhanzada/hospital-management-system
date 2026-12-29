# Clinic Management Foundation

A web app for clinic groups with one or more locations. It covers patients, appointments, visits, prescriptions, tasks, billing, reports, staff and roles for general outpatient, dental, dermatology and physiotherapy clinics.

It also includes:

- **Before the visit:** online booking, forms in several languages that fill the patient record, uploads, consent with a signature, a portal with secure messages, reminders by email or by hand on WhatsApp with a link to confirm, cancel or ask for another time
- **Visit types:** length, room, doctors, forms and a list of steps that become tasks for the right role
- **Billing preparation:** every visit is checked for insurance, codes, signature and approval, problems become tasks, ready visits leave as a CSV file
- **Records:** restricted records with emergency access, possible duplicates, orders and referrals with results, full record export, import of patients, old visits and documents, insurance cards and referrals read into fields that staff confirm
- **Clinical:** medicine and allergy warnings, lab orders, body, tooth and gum charts, photos, vaccinations, scores, home exercises, letters
- **Clinic:** waiting-room screen, waiting list, recalls, stock, dental lab cases, patient import
- **Money:** estimates, packages, advances, installments, insurance claims, expenses, profit, payroll
- **Per clinic group:** each part of the product can be switched on or off, the clinic can use its own words, one report compares all locations
- **Platform:** clinic sign-up with a trial, plans, a page for the operator, a public page for each clinic
- **Other systems:** changed records are sent as FHIR R4 from a queue with retries, API keys, lab results by HL7
- **Everywhere:** English and Urdu, installable on phones, two-step sign-in that a clinic can require, encrypted files and backups, optional AI help through free OpenRouter models

It is not a hospital ward system and has no pharmacy sales. Some features need an outside service, see the [connections guide](docs/connections-guide.md).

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

Open http://localhost:3100. Demo accounts end in `@demo.test`: `admin`, `owner`, `manager`, `reception`, `northdesk`, `nurse`, `billing`, `doctor`, `dentist`, `skin` and `physio`. They share the password stored as `SEED_PASSWORD` in `backend/.env`.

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
| `npm run platform:admin --prefix backend -- --email ...` | Let a person manage all clinics and plans. Add `--remove` to undo |
| `npm run org:create --prefix backend -- ...` | Create a real clinic, see [deployment](docs/deployment-guide.md#create-the-first-clinic) |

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
| [Connections guide](docs/connections-guide.md) | Email, WhatsApp by hand, wallets, AI and lab systems |
| [Security guide](docs/security-guide.md) | Protections in place, and what the clinic must still do |
| [Troubleshooting](docs/troubleshooting.md) | Common problems and fixes |
