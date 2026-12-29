# Security guide

The app contains health information. These protections support a clinic's own compliance work. **The app is not certified, and it does not make a clinic compliant with HIPAA, GDPR or any other law by itself.** Get legal advice and an independent security test before using real patient data.

## Protections in the app

| Risk | Protection |
| --- | --- |
| Stolen passwords | argon2id hashes, pause after five failures, limits per address, optional two-step sign-in |
| Guessed portal codes | Five tries for a code, five codes an hour for a person, limits per address |
| Leaked private links | Random token, only a hash in the database, one purpose, end date |
| False webhooks | Signature of Twilio or Stripe is checked with the clinic's own key |
| Leaked provider keys | Encrypted in the database, never returned by the API |
| Patient text reaching an AI provider | Off in production by default, names removed from summaries |
| Stolen sessions | HttpOnly cookie, only a hash in the database, idle and maximum time |
| Cross-site requests | Custom header, Origin check, SameSite cookie, CORS for one origin |
| Script injection | React escaping, Content Security Policy, no raw HTML |
| SQL injection | Prisma parameters, also in raw queries |
| Seeing another clinic or location | `organizationId` and location checks in the API |
| Giving yourself more access | You cannot edit your own account or give stronger access than you hold |
| Harmful uploads | Type checked by content, 10 MB limit, random file names, private folder, sent as downloads |
| Silent changes | Audit log, note versions, signed visits, archived records |
| Repeated payments | Unique request key and row lock |
| Leaks in errors and logs | Generic messages, request ids, no patient text in logs or audit detail |

Reception can see contact details, but not visits, history or documents.

## What the clinic must do

- Use HTTPS everywhere, and keep the server and packages updated. Run `npm audit` in `backend` and `frontend` every month.
- Encrypt server disks and backups, and test restoring them.
- Give each person their own account and the smallest role that works. Deactivate leavers the same day.
- Review the audit log regularly.
- Decide how long records are kept. The app archives records but never deletes them by itself.
- Sign the agreements that the law requires with hosting and email providers. Emails, SMS and WhatsApp messages contain names and appointment times. Twilio, Stripe and OpenRouter also receive data when they are connected.
- Tell patients that people who share a phone or email share one portal.
- Create API keys only for systems you trust. One key reads the whole clinic.

## Not included

- Virus scanning of uploads
- Encryption of patient fields in the database
- Automatic deletion after a retention period
- Emergency access with extra approval

## Secrets

Keep them only in `backend/.env` or the server's secret store. Git ignores these files. If a secret leaks, change it at once. The exception is `ENCRYPTION_KEY`: after changing it, every clinic must enter its connections again and two-step sign-in must be set up again. To end every session, delete the rows in the `Session` table.

## Report a problem

Include the time, the page and the `X-Request-Id`. Do not send patient data or screenshots of records.
