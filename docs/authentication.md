# Authentication

Code: `backend/src/modules/auth`, `backend/src/guards/auth.guard.ts` and `frontend/src/features/auth`.

## Sign-in

1. The API compares the password with its argon2id hash. Unknown emails take the same time and get the same message.
2. Five wrong attempts pause the account for 15 minutes. One address may fail 30 times in 15 minutes.
3. On success, the API creates a random token and stores only its SHA-256 hash in `Session`.
4. The browser receives the token in the `clinic_session` cookie: HttpOnly, SameSite=Lax, path `/api`, and Secure in production.

The website never stores a token in localStorage. It calls `GET /api/auth/me` for the person's name, permissions and locations.

## Session length

- Ends after 30 minutes without use (`SESSION_IDLE_MINUTES`).
- Ends 12 hours after sign-in in any case (`SESSION_MAX_HOURS`).
- Ends at once when an account is deactivated.

When a session ends, the website returns to the sign-in page and then back to the same screen.

## Invitations and password reset

- New staff receive a link that works for 72 hours. Reset links work for one hour. Each works once.
- The token sits after `#` in the link, so it does not reach server logs.
- The reset form gives the same answer for unknown addresses.
- New passwords need 10 characters with a letter and a number.

Without `SMTP_URL`, development emails are written to `.local/mail`.

## CSRF

Writes need the `X-Requested-With` header, and the `Origin` must match `WEB_ORIGIN`. Other websites cannot send this header because CORS allows only `WEB_ORIGIN`.

## Not included

Two-factor authentication and single sign-on are not built.
