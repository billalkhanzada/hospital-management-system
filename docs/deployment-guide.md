# Deployment guide

This guide uses one server from Laravel Forge with Nginx, MySQL 8 and Redis. The website and API share one domain: Nginx sends `/api` to the API and everything else to the website.

This setup was written from the project's configuration. It has not been run on a live server yet. Try it on a staging server first.

## Server

1. Create an App Server in Forge with MySQL 8 and Redis.
2. Install Node.js 22.12 or newer.
3. Create a database and a database user in Forge.
4. Create a site, connect the repository and turn on a Let's Encrypt certificate.

## Environment

Create `backend/.env` on the server:

```
NODE_ENV=production
PORT=4100
WEB_ORIGIN=https://clinic.example.com
OWNER_ORIGIN=https://owner.example.com
DATABASE_URL=mysql://USER:PASSWORD@127.0.0.1:3306/DATABASE
REDIS_URL=redis://127.0.0.1:6379
SMTP_URL=smtps://USER:PASSWORD@mail.example.com:465
MAIL_FROM=Clinic <no-reply@clinic.example.com>
UPLOAD_DIR=/home/forge/clinic-uploads
UPLOAD_MAX_MB=10
TRUST_PROXY=1
ENCRYPTION_KEY=64_HEXADECIMAL_CHARACTERS
SIGNUP_ON=false
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openrouter/free
AI_ALLOW_REAL_PATIENTS=false
```

Create the encryption key with `openssl rand -hex 32`. Keep a copy in a safe place: without it, uploaded files and backups cannot be opened and two-step sign-in stops working. Set `SIGNUP_ON=true` only if other clinics may open accounts themselves. The [connections guide](connections-guide.md) covers the outside services.

Create `frontend/.env.production.local`:

```
NEXT_PUBLIC_API_URL=https://clinic.example.com/api
```

Special characters in a password inside a URL must be percent-encoded. Limit both files to the site user: `chmod 600`. The API stops with a clear message if Redis or SMTP is missing in production.

Keep `UPLOAD_DIR` outside the site folder, so a new release never removes documents.

## Nginx

Replace the `location /` block of the site in Forge, and remove the PHP block:

```nginx
client_max_body_size 12m; # Raise it to 210m while you import documents, 20 files at a time.

location /api/ {
    proxy_pass http://127.0.0.1:4100;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location / {
    proxy_pass http://127.0.0.1:3100;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

add_header Strict-Transport-Security "max-age=31536000" always;
```

For the product owner's website, add a second site in Forge, such as `owner.example.com`, on the same main domain. It needs only the `location /` block, with port 3200. `npm run build` also builds it. Run it as one more daemon: `npm run owner:start` in the `frontend` folder.

Close ports 4100, 3100, 3200, 3306 and 6379 in the firewall.

## Keep both apps running

Forge can run a command in the background, start it again after a crash and after a reboot. In Forge this is called a daemon or background process. Add two for the user `forge`, after the first build:

| App | Command | Folder |
| --- | --- | --- |
| API | `node dist/main.js` | `/home/forge/clinic.example.com/backend` |
| Website | `npm start -- -H 127.0.0.1` | `/home/forge/clinic.example.com/frontend` |

Set one process for each, and 10 seconds to stop. Keep one API process: request limits are counted in memory, so more processes would weaken them.

Forge gives each one a number. Use the two numbers in the deploy script below.

## Deploy script

```bash
set -e
cd /home/forge/clinic.example.com
git pull origin $FORGE_SITE_BRANCH
npm ci --prefix backend --include=dev
npm ci --prefix frontend --include=dev
npm run build
npm run db:deploy --prefix backend
sudo supervisorctl restart daemon-API_NUMBER:*
sudo supervisorctl restart daemon-WEBSITE_NUMBER:*
```

For the first release, run the script without the two `supervisorctl` lines, because the daemons do not exist yet. Forge shows the exact restart command next to each daemon. Use that if it differs.

## Create the first clinic

Do not run the demo seed. Create your own account for the product owner's website:

```bash
npm run owner:create -- --email owner@example.com --first Sara --last Khan
```

You receive an email to choose a password. Then sign in and add each clinic there. The server can also create a clinic without that website:

```bash
npm run org:create --prefix backend -- --name "My Clinic" --email owner@example.com --first Sara --last Khan --timezone Asia/Karachi --currency PKR
```

The administrator receives an email to choose a password. Then add branches, staff, services and settings in the app.

## Check a release

1. `https://clinic.example.com/api/health` answers with status 200.
2. Sign in, open the calendar and send yourself a password reset email.
3. In Settings, Integrations, press Test for each connection.
4. The log of the API daemon in Forge shows no errors and no warning about `REDIS_URL`.

## Backups

`npm run backup` writes the database and all uploaded files, encrypted, into `BACKUP_DIR`. The default is `.local/backups`. It needs the MySQL client programs. Set `MYSQL_BIN` if they are not found.

- Run it every day with the Forge scheduler and copy the folder off the server.
- Prove each week that a backup works: `npm run backup:check -- <folder>`. It restores into a temporary database, compares the number of rows in every table, opens every file and removes the temporary database. The database user must be allowed to create a database, or give another server in `CHECK_DATABASE_URL`.
- To restore for real, use an empty database and an empty upload folder: `npm run backup:restore -- <folder>`. It refuses to overwrite anything.
- Old backups are not deleted by the command. Decide how long to keep them.
- Backups use `BACKUP_KEY`, or `ENCRYPTION_KEY` when it is empty. Keep both apart from the backups.
- Restore a backup on another server at least every three months to prove that it works.

## Go back to an earlier release

Check out the earlier commit, build and restart both daemons. Migrations do not run backwards: write changes that the previous release can still use, or restore the backup.
