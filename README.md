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

| Program | Needed for |
| --- | --- |
| Node.js 22.12 or newer | Everything. Check with `node -v` |
| MySQL 8 | The database. Only the program has to be installed, the project can start its own private server |
| Google Chrome | Browser tests only |
| Redis 7 | Production only |

The project has an API, two websites from one code base, and one database:

| Part | Folder | Address | Settings file |
| --- | --- | --- | --- |
| API (NestJS) | `backend` | http://localhost:4100/api | `backend/.env` |
| Website (Next.js) | `frontend` | http://localhost:3100 | `frontend/.env.local` |
| Product owner's website | `frontend` | http://localhost:3200 | `frontend/.env.local` |
| MySQL | `.local/mysql` | port 3307 | `DATABASE_URL` in `backend/.env` |

What each folder and file is for, including `.local`, is in [project structure](docs/project-structure.md).

There are two ways to set it up. Choose one: [everything at once](#set-up-everything-at-once), or [backend and frontend separately](#set-up-backend-and-frontend-separately).

## Set up everything at once

Get the code and open a terminal in the project folder, the one with this README:

```bash
npm run setup:all
npm run dev
```

Then open http://localhost:3100 and [sign in](#sign-in). `setup:all` is needed only once. It runs these steps, which you can also run one by one:

| Step | Command | What it does |
| --- | --- | --- |
| 1 | `npm run install:all` | Installs the packages of the root, backend and frontend |
| 2 | `npm run setup` | Creates `backend/.env` and `frontend/.env.local` with random secrets. Existing files are kept |
| 3 | `npm run db:start` | Starts the private MySQL on port 3307 |
| 4 | `npm run db:deploy` | Creates the tables |
| 5 | `npm run db:seed` | Adds invented demo data |

**Every day after that:**

```bash
npm run db:start
npm run dev
```

Stop the apps with `Ctrl+C`, and the database with `npm run db:stop`. After you pull new code, run `npm run install:all` and `npm run db:deploy` once.

## Set up backend and frontend separately

Use this to run the two apps in two terminals, or to work on only one of them. Set up the backend first, because the website needs it.

### 1. Backend

Open a terminal in the `backend` folder.

1. Install the packages:

   ```bash
   npm install
   ```

2. Create the settings file. Either run `npm run setup` in the project folder, which fills in random secrets for both apps, or copy the example and edit it:

   ```bash
   cp .env.example .env
   ```

   In your copy, set these three values. The rest works as it is:

   | Name | What to write |
   | --- | --- |
   | `DATABASE_URL` | `mysql://USER:PASSWORD@127.0.0.1:PORT/DATABASE` |
   | `ENCRYPTION_KEY` | 64 characters from `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `SEED_PASSWORD` | A password for the demo accounts |

3. Get a database, in one of two ways:

   - **Private server:** run `npm run db:start` in the project folder. It creates the user, password and database named in `DATABASE_URL` the first time. It keeps its data in `.local/mysql` and does not touch an installed MySQL service.
   - **Your own MySQL server** (usually port 3306): run this in MySQL, with your own password, and put the same values in `DATABASE_URL`:

     ```sql
     CREATE DATABASE clinic CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
     CREATE USER 'clinic'@'%' IDENTIFIED BY 'YOUR_PASSWORD';
     GRANT ALL PRIVILEGES ON clinic.* TO 'clinic'@'%';
     ```

     To create new migrations with `npm run db:migrate`, the user must also be allowed to create databases: use `*.*` instead of `clinic.*`.

4. Create the tables, add demo data and start the API:

   ```bash
   npm run db:deploy
   npm run db:seed
   npm run dev
   ```

5. Check it: http://localhost:4100/api/health answers, and http://localhost:4100/api/docs lists every endpoint.

### 2. Frontend

Open a second terminal in the `frontend` folder. The API must be running.

1. Install the packages:

   ```bash
   npm install
   ```

2. Create the settings file. Skip this if you ran `npm run setup`:

   ```bash
   cp .env.example .env.local
   ```

   It holds one value, the address of the API: `NEXT_PUBLIC_API_URL=http://localhost:4100/api`

3. Start the website:

   ```bash
   npm run dev
   ```

4. Open http://localhost:3100.

From the project folder, `npm run dev:api` starts only the API, `npm run dev:web` only the clinic website and `npm run dev:owner` only the product owner's website.

## Sign in

Demo accounts end in `@demo.test`: `admin`, `owner`, `manager`, `reception`, `northdesk`, `nurse`, `billing`, `doctor`, `dentist`, `skin` and `physio`. Example: `admin@demo.test`. They share the password stored as `SEED_PASSWORD` in `backend/.env`.

Layout, theme, colors, font and notification sound are under **Display and sound** in the menu. Each person has their own.

## Settings files

| File | Used by | Made from |
| --- | --- | --- |
| `backend/.env` | API, database commands, backups | `backend/.env.example` |
| `frontend/.env.local` | Website | `frontend/.env.example` |

- Every value is explained in the example files and in the [development guide](docs/development-guide.md#environment-variables).
- These values must match each other:

  | This | Must match |
  | --- | --- |
  | `PORT` in `backend/.env` | The port in `NEXT_PUBLIC_API_URL` |
  | `WEB_ORIGIN` in `backend/.env` | The address of the website in the browser. `localhost` and `127.0.0.1` are different |

- Restart the app after you change its file.
- Emails, Redis and AI need nothing in development. Emails are written to `.local/mail`, jobs run inside the API, and AI stays off without a key.
- Never commit these files. Git ignores them.

### Run two copies at the same time

Two copies of this project, for example two branches in two folders, cannot share ports. Give the second one its own before you set it up:

1. In `backend/.env`: `PORT=4110`, `WEB_ORIGIN=http://localhost:3110`, `OWNER_ORIGIN=http://localhost:3210`, and port `3317` in `DATABASE_URL`.
2. In `frontend/.env.local`: `NEXT_PUBLIC_API_URL=http://localhost:4110/api`.
3. Start the API with `npm run dev:api`, and the website with `npm run dev:web -- -- -p 3110`.

Both share the sign-in cookie of `localhost`, so use a private window for the second one.

## The product owner's website

Open http://localhost:3200. Here you add a clinic after it buys the product. It has its own accounts: a clinic account cannot sign in here, and an owner account cannot sign in to a clinic.

1. Connect email first, see below. The page **Email** shows whether it works and sends a test.
2. Choose **New clinic** and enter its name, contact details, logo, brand color and the name and email of its admin. The app asks the mail server of each address whether it exists.
3. The admin receives an email with a random first password. It works for 7 days, and you never see it. If it got lost, open the clinic and choose **Send a new password**.
4. At the first sign-in the admin chooses their own password, sets up two-step sign-in, and adds the branches. All branches are equal and share one logo and brand color.

### Send email with Google

1. Switch on 2-Step Verification in the Google account.
2. Create an app password at https://myaccount.google.com/apppasswords.
3. In `backend/.env`, write the address with `%40` instead of `@`, and the app password without spaces:

   ```
   SMTP_URL=smtps://you%40gmail.com:APP_PASSWORD@smtp.gmail.com:465
   MAIL_FROM="Caremint <you@gmail.com>"
   ```

4. Restart the API, then send a test from the page **Email**.

Without `SMTP_URL`, emails are only saved in `.local/mail`.

The mailbox check uses port 25. Many home and office networks close it. The app then still refuses domains that receive no email, and says that the mailbox itself was not confirmed.

## Commands

Run these in the project folder:

| Command | What it does |
| --- | --- |
| `npm run setup:all` | First set-up: packages, settings, database, tables and demo data |
| `npm run dev` | API and both websites together. All reload on change |
| `npm run dev:api` / `dev:web` / `dev:owner` | Only the API, the clinic website, or the product owner's website |
| `npm run build` | Production builds of the API and both websites. Start them with `npm start --prefix backend`, `npm start --prefix frontend` and `npm run owner:start --prefix frontend` |
| `npm run typecheck` | Strict TypeScript checks |
| `npm run lint` | ESLint for both apps |
| `npm run test:browser` | Playwright tests on desktop and phone sizes. The API and both websites must be running |
| `npm run db:start` / `db:stop` | Start or stop the private MySQL |
| `npm run db:deploy` | Apply the database changes that came with the code |
| `npm run db:migrate` | Create a new database change while developing |
| `npm run db:seed` | Add demo data, or the examples that are missing |
| `npm run backup` | Encrypted backup of the database and files |
| `npm run owner:create -- --email ... --first ... --last ...` | Create an account for the product owner's website. Add `--remove` to undo |
| `npm run org:create --prefix backend -- ...` | Create a real clinic, see [deployment](docs/deployment-guide.md#create-the-first-clinic) |

## When something does not start

| Message | Fix |
| --- | --- |
| `Another program uses port 3307` | Stop the other copy with `npm run db:stop` in its folder, or change the port in `DATABASE_URL` |
| `EADDRINUSE` 3100, 3200 or 4100 | An app is already running. Stop it with `Ctrl+C` in its terminal |
| MySQL is not found | Set `MYSQLD_PATH` to the full path of `mysqld`, or use your own server |
| "No connection to the clinic server" | The API is not running, or `NEXT_PUBLIC_API_URL` is wrong |
| CORS error in the browser | `WEB_ORIGIN` or `OWNER_ORIGIN` does not match the address of the website |

More are in [troubleshooting](docs/troubleshooting.md).

API documentation: http://localhost:4100/api/docs (development only).

## Deployment

The app runs on Laravel Forge with Nginx. Follow the [deployment guide](docs/deployment-guide.md).

## Documentation

| Guide | Contents |
| --- | --- |
| [Project structure](docs/project-structure.md) | Every folder and file, and what `.local` is |
| [Architecture](docs/architecture.md) | How the parts fit together, and known limits |
| [Database design](docs/database-design.md) | Tables, relations and data rules |
| [API documentation](docs/api-documentation.md) | Conventions and every endpoint |
| [Authentication](docs/authentication.md) | Sign-in, sessions and password reset |
| [Roles and permissions](docs/roles-and-permissions.md) | Who can do what, and how to change it |
| [Frontend guide](docs/frontend-guide.md) | Screens, forms and API calls |
| [Backend guide](docs/backend-guide.md) | Modules, business functions and queries |
| [Development guide](docs/development-guide.md) | Daily work, adding a feature, migrations and tests |
| [Deployment guide](docs/deployment-guide.md) | Forge, Nginx and backups |
| [Connections guide](docs/connections-guide.md) | Email, WhatsApp by hand, wallets, AI and lab systems |
| [Security guide](docs/security-guide.md) | Protections in place, and what the clinic must still do |
| [Troubleshooting](docs/troubleshooting.md) | Common problems and fixes |
