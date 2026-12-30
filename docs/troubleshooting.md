# Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| "No connection to the clinic server" | The API is not running, or `NEXT_PUBLIC_API_URL` is wrong. Open http://localhost:4100/api/health |
| The browser reports a CORS error | `WEB_ORIGIN` must match the address bar exactly, including the port. `localhost` and `127.0.0.1` differ |
| Sign-in works, but the next page asks again | The cookie was not stored. Use the same domain for website and API, and HTTPS in production |
| Every write returns 403 | The `X-Requested-With` header is missing, or `WEB_ORIGIN` does not match |
| "Email or password is incorrect" with the right password | The account may be paused after five failures. Wait 15 minutes. An administrator can also deactivate and activate the account |
| 429 on sign-in | Too many failures from this address. Wait 15 minutes. Behind Nginx, set `TRUST_PROXY=1`, or everyone shares one limit |
| "Too many requests" in a busy clinic | Everyone there shares one internet address. Set `RATE_LIMIT_FACTOR` to 3 or more and restart the API |
| No email arrives | In development, look in `.local/mail`. In production, check `SMTP_URL` and the log of the API daemon in Forge |
| "REDIS_URL is required in production" | Set `REDIS_URL` and check with `redis-cli ping` |
| `db:start` cannot find MySQL | Set `MYSQLD_PATH` to the full path of `mysqld`, or use your own server in `DATABASE_URL` |
| `db:start` says another program uses port 3307 | A second copy of the project has its database open. Run `npm run db:stop` in that folder, or give this copy [its own ports](../README.md#run-two-copies-at-the-same-time) |
| "Demo data already exists" | The seed fills an empty database and adds missing examples once. See [Start over](development-guide.md#database) |
| A build stops with type errors in `.next/dev` | Files from an earlier `npm run dev`. Delete `frontend/.next/dev` and build again |
| "This phone number does not work with WhatsApp" | The number is incomplete, or the country code in Settings is wrong |
| A patient got no WhatsApp message | Staff send these by hand under Follow-ups, Messages. See the [connections guide](connections-guide.md#whatsapp-by-hand) |
| "AI is not connected" | Set `OPENROUTER_API_KEY` in `backend/.env` and restart the API |
| "The free AI limit is used up" | Free models have daily limits. Try again later or choose another `:free` model |
| No portal code arrives | The contact must match the patient's record, and only five codes an hour are sent. Codes are emailed only to email addresses. For a phone number, staff create one on the patient's page. In development look in `.local/mail` |
| The app cannot start: `ENCRYPTION_KEY` | Add 64 hexadecimal characters: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| Port 3100, 3200 or 4100 is in use | Stop the earlier process. When changing `PORT`, also change `NEXT_PUBLIC_API_URL` |
| Types are wrong after a schema change | Run `npm run generate --prefix backend` |
| No free times when booking | The doctor has no schedule at that location and day, has time off, or the location is closed |
| A visit cannot be exported for billing | Open it under Billing, Billing check. Every reason is listed there and can be sent as a task |
| A menu entry is missing | The person's role lacks the permission, or the part is off under Settings, Product parts |
| "Restricted record" | Only the treating team opens it. Others give a reason and get one hour; the admin is told |
| "Someone else edited these notes" | A newer version was saved. Copy your text, refresh and add it again |
| Browser tests stop at sign-in | Start both apps and seed the database first. Several runs in a short time can reach the sign-in limit |
| Playwright cannot find Chrome | Install Google Chrome, or set `PLAYWRIGHT_CHANNEL=msedge` |

To find the cause of an error, copy the `X-Request-Id` response header and search the API log for it.
