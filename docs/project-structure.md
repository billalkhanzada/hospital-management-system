# Project structure

What every folder and file is for. Business terms and data flow are in the [architecture guide](architecture.md).

```
project folder
├── backend/               API: NestJS, Prisma
├── frontend/              Website: Next.js
├── docs/                  These guides
├── scripts/               Small programs for set-up, database and backups
├── .local/                Private data of this computer. Not in Git
├── package.json           Commands for the whole project
├── package-lock.json      Exact package versions for the root
├── README.md              Set-up and commands
├── .editorconfig          Spaces and line endings for editors
├── .gitattributes         Line endings in Git
├── .gitignore             What never goes into Git
└── node_modules/          Installed packages. Not in Git
```

`backend` and `frontend` are two separate apps, each with its own packages and settings. The website reaches the data only through the API. The root folder has no app code. It starts and builds both apps together.

## `.local`

Holds everything that belongs to one computer only. The project creates it by itself, Git ignores it, and it is never sent to a server.

| Inside | What it is | Safe to delete? |
| --- | --- | --- |
| `mysql/data` | The tables and records of the private MySQL from `npm run db:start` | **No.** This is your whole development database |
| `mysql/mysqld.log`, `mysql/mysqld.pid` | Messages of that server, and the number of its process | Only while the database is stopped |
| `mail` | Emails that would have been sent, when `SMTP_URL` is empty. Look here for reset links and codes | Yes |
| `backups` | Encrypted backups from `npm run backup`, unless `BACKUP_DIR` says otherwise | Only when you no longer need them |

To start again with an empty database, stop it with `npm run db:stop`, delete `.local/mysql`, then run `npm run db:start`, `npm run db:deploy` and `npm run db:seed`. All records in it are lost.

## Files in the root folder

| File | What it does |
| --- | --- |
| `scripts/setup-env.mjs` | `npm run setup`. Creates `backend/.env` and `frontend/.env.local` with random secrets. Keeps files that exist |
| `scripts/dev-db.mjs` | `npm run db:start` and `db:stop`. Runs the private MySQL with its data in `.local/mysql` |
| `scripts/backup.mjs` | `npm run backup`, `backup:check` and `backup:restore`. Encrypted backups of the database and uploaded files |

These files stay where they are, because the commands in `package.json` look for them there.

## `backend`

```
backend/
├── prisma/
│   ├── schema.prisma             All tables and relations
│   ├── migrations/               Every database change, in order. Never edit one that was already used
│   ├── seed.ts                   Demo data. Uses seed-features.ts, seed-workflows.ts and seed-owner.ts
│   ├── create-organization.ts    Creates a real clinic (npm run org:create)
│   ├── create-owner.ts           Creates a product owner account (npm run owner:create)
│   └── run-jobs.ts               Sends reminders and cleans up once, by hand (npm run jobs:run)
├── src/
│   ├── main.ts                   Starts the API
│   ├── app.module.ts             The list of all modules
│   ├── modules/                  One folder for each part, such as patients or billing
│   ├── common/                   Shared helpers: permissions, audit, files, encryption, money, time
│   ├── config/env.ts             Reads and checks backend/.env
│   ├── database/prisma.ts        The database connection
│   ├── guards/auth.guard.ts      Checks sign-in and permission on every request
│   ├── middleware/security.ts    Security headers, request limits, CSRF check
│   ├── filters/error.filter.ts   Turns every error into the same answer
│   ├── validators/               Shared rules for input
│   ├── queues/                   Emails, reminders and other background jobs
│   └── generated/                Made by Prisma. Never edit. Not in Git
├── uploads/                      Uploaded documents, encrypted. Not in Git
├── dist/                         Result of npm run build. Not in Git
├── .env                          Your settings and secrets. Not in Git
├── .env.example                  The same names with explanations
├── prisma.config.ts              Tells Prisma where the schema, migrations and database are
├── nest-cli.json                 Build settings of NestJS
├── tsconfig.json                 TypeScript settings. tsconfig.scripts.json also covers prisma/
└── eslint.config.mjs             Code rules
```

A module is made of these files. Large modules have several operations files:

| File | Job |
| --- | --- |
| `*.controller.ts` | Addresses and permissions. No business rules |
| `*.schemas.ts` | Checks the input |
| `*.operations.ts` | Business rules |
| `*.repository.ts` | Longer database queries, in larger modules |
| `*.module.ts` | Connects the controller to NestJS |

## `frontend`

```
frontend/
├── src/
│   ├── app/                  Pages. The folder name is the address
│   │   ├── (app)/            Pages for signed-in staff
│   │   ├── (owner)/          Pages of the product owner's website
│   │   ├── (auth)/           Sign-in, sign-up and password reset
│   │   ├── c/[slug]/         Public page of a clinic with online booking
│   │   ├── portal/           Patient portal
│   │   ├── form/, feedback/, my-appointment/   Pages a patient opens from a link
│   │   ├── display/          Waiting-room screen
│   │   ├── globals.css       Colors, shadows, fonts and dark theme
│   │   └── layout.tsx        Frame of every page
│   ├── features/             One folder for each part: its screens, API calls, types and rules
│   ├── components/
│   │   ├── ui/               Buttons, panels, dialogs, tables, icons, movement
│   │   ├── forms/            Form fields
│   │   ├── layout/           Menu, header and page frame
│   │   └── print/            Printing
│   ├── constants/            Menu, labels and query names
│   ├── hooks/                Hooks used by several parts
│   ├── i18n/                 English and Urdu, and the clinic's own words
│   ├── proxy.ts              Shows each website only its own pages
│   ├── lib/                  API client, data cache and which website this is
│   ├── stores/               Small shared state, such as the chosen location
│   ├── types/                Types shared by several parts
│   └── utils/                Dates, money, colors and checks
├── public/                   App icons, offline page and service worker
├── tests/                    Playwright tests. helpers.ts, api.ts, mail.ts and totp.ts are shared helpers
├── .env.local                Address of the API. Not in Git
├── .env.example              The same with explanations
├── next.config.ts            Next.js settings and security headers
├── owner-site.mjs           Starts or builds the product owner's website
├── playwright.config.ts      Browser test settings
├── postcss.config.mjs        Connects Tailwind CSS
├── tsconfig.json             TypeScript settings
├── eslint.config.mjs         Code rules
└── AGENTS.md                 Note for AI coding tools about the Next.js version
```

These appear while you work and are not in Git. You can delete them while the apps are stopped: `.next` (build), `.auth` (sign-ins of the tests), `test-results` and `playwright-report`.

## Where do I look?

| I want to change | Go to |
| --- | --- |
| A screen | `frontend/src/features/<part>/components` |
| The menu | `frontend/src/constants/navigation.ts` |
| Colors or shadows | `frontend/src/app/globals.css` |
| An Urdu text | `frontend/src/i18n/urdu.ts` |
| A business rule | `backend/src/modules/<part>/*.operations.ts` |
| Who may do something | `backend/src/common/permissions.ts`, see [roles](roles-and-permissions.md) |
| A table | `backend/prisma/schema.prisma`, see [Database](development-guide.md#database) |
| Demo data | `backend/prisma/seed*.ts` |
| Ports or passwords | `backend/.env` and `frontend/.env.local` |
