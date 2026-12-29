# Security guide

The app contains health information. These protections support a clinic's own compliance work. **The app is not certified, and it does not make a clinic compliant with HIPAA, GDPR or any other law by itself.** Get legal advice and an independent security test before using real patient data.

## Protections in the app

| Risk | Protection |
| --- | --- |
| Stolen passwords | argon2id hashes, pause after five failures, limits per address, two-step sign-in that a clinic can require for everyone |
| Guessed portal codes | Five tries for a code, five codes an hour for a person, limits per address |
| Leaked private links | Random token, only a hash in the database, one purpose, end date |
| Patient text reaching an AI provider | Off in production by default, sent only when a person asks for a draft |
| Stolen sessions | HttpOnly cookie, only a hash in the database, idle and maximum time |
| Cross-site requests | Custom header, Origin check, SameSite cookie, CORS for one origin |
| Script injection | React escaping, Content Security Policy, no raw HTML |
| SQL injection | Prisma parameters, also in raw queries |
| Seeing another clinic or location | `organizationId` and location checks in the API |
| Giving yourself more access | You cannot edit your own account or give stronger access than you hold |
| Harmful uploads | Type checked by content, 10 MB limit, random file names, private folder, sent as downloads |
| Curious staff | Restricted records, emergency access with a written reason and an alert, audit log by patient and person |
| Stolen server disk or backup | Uploaded files and backups are encrypted with AES-256. Keep the key somewhere else |
| Patient details in messages | A setting reduces emails and WhatsApp texts to a short notice and a private link. New clinic groups start with it |
| Address in the settings that leads inside the server | Only https, no private networks, no redirects |
| Silent changes | Audit log, note versions, signed visits, archived records |
| Leaks in errors and logs | Generic messages, request ids, no patient text in logs or audit detail |

The front desk sees contact and insurance details and whether a form is complete, but not visits, history or documents. A group admin has no clinical access unless someone grants it.

Access is tested for every default role against every module, and between two clinic groups, in `frontend/tests/access.spec.ts`.

## What the clinic must do

- Use HTTPS everywhere, and keep the server and packages updated. Run `npm audit` in `backend` and `frontend` every month.
- Encrypt the server disk, because the database itself is not encrypted by the app. Use the backup command and its check, see the [deployment guide](deployment-guide.md).
- Give each person their own account and the smallest role that works. Deactivate leavers the same day.
- Review the audit log and the emergency access list regularly.
- Decide how long records are kept. The app archives records but never deletes them by itself.
- Sign the agreements that the law requires with hosting and email providers. Emails and WhatsApp messages contain names and appointment times unless "Keep patient details out of emails and WhatsApp" is on. OpenRouter also receives data when it is connected.
- Send WhatsApp messages only from a phone or computer that belongs to the clinic. The chats stay on that device.
- Tell patients that people who share a phone or email share one portal.
- Create API keys only for systems you trust. One key reads the whole clinic.

## Not included

- Virus scanning of uploads
- Encryption of patient fields in the database
- Automatic deletion after a retention period

## Secrets

Keep them only in `backend/.env` or the server's secret store. Git ignores these files. If a secret leaks, change it at once. The exception is `ENCRYPTION_KEY`: after changing it, two-step sign-in must be set up again, saved keys must be entered again, and **uploaded files can no longer be opened**. Change it only after decrypting them. To end every session, delete the rows in the `Session` table.

## Report a problem

Include the time, the page and the `X-Request-Id`. Do not send patient data or screenshots of records.
