# Authentication

Code: `backend/src/modules/auth`, `backend/src/guards/auth.guard.ts` and `frontend/src/features/auth`.

## Sign-in

1. The API compares the password with its argon2id hash. Unknown emails take the same time and get the same message.
2. Five wrong attempts pause the account for 15 minutes. One address may fail 30 times in 15 minutes.
3. On success, the API creates a random token and stores only its SHA-256 hash in `Session`.
4. The browser receives the token in the `clinic_session` cookie, or `owner_session` on the product owner's website: HttpOnly, SameSite=Lax, path `/api`, and Secure in production.

The website never stores a token in localStorage. It calls `GET /api/auth/me` for the person's name, permissions and locations.

## Session length

- Ends after 30 minutes without use (`SESSION_IDLE_MINUTES`).
- Ends 12 hours after sign-in in any case (`SESSION_MAX_HOURS`).
- Ends at once when an account is deactivated.

When a session ends, the website returns to the sign-in page and then back to the same screen.

## First password of a new clinic

The product owner creates the admin account. The API makes a random password, stores only its hash and emails it once. It works for 7 days. Until the admin replaces it, every other request answers `NEW_PASSWORD_NEEDED`.

## Invitations and password reset

- New staff receive a link that works for 72 hours. Reset links work for one hour. Each works once.
- The token sits after `#` in the link, so it does not reach server logs.
- The reset form gives the same answer for unknown addresses.
- New passwords need 10 characters with a letter and a number.

Without `SMTP_URL`, development emails are written to `.local/mail`.

## CSRF

Writes need the `X-Requested-With` header, and the `Origin` must match: `clinic-web` with `WEB_ORIGIN`, `owner-web` with `OWNER_ORIGIN`. Other websites cannot send this header because CORS allows only these two.

## Two-step sign-in

Each person can turn it on under Profile with an authenticator app. When "Everyone must use two-step sign-in" is on in Settings, staff see only the setup page until they have done it, the API answers `TWO_STEP_NEEDED` to every other request, and nobody can turn it off. New clinics start with this rule. The secret is encrypted in the database. Wrong codes count as failed sign-ins, and each code works once. Recovery codes are shown once when it is turned on; each replaces one code from a lost phone.

## Patient portal

Code: `backend/src/modules/portal`. Patients have no password.

1. The patient enters an email that the clinic has on file and receives a 6-digit code. For a phone number nothing is sent: staff press "Portal code" on the patient's page and send the code by WhatsApp. That code works for 24 hours, and making it is recorded in the activity log.
2. A code allows five tries and works once. One person can get five codes an hour, and one address ten in 15 minutes. After that the front desk must help, or the patient waits an hour.
3. The `patient_session` cookie works only for portal routes.

The answer is the same when nobody matches. **Everyone who shares a phone or email appears in the same portal**, which is how family accounts work. Record a separate contact for a patient who wants privacy from relatives.

## Private links

Forms, feedback, appointment and waiting-room links hold a random token after `#`. Only its hash is stored, and each link opens one thing. An appointment link can confirm, cancel or ask for another time. Asking does not free the booked time: staff see the request under Appointments and move the visit.

## Not included

Single sign-on is not built.
