# Connections guide

How to connect the outside services. The app works without them. Until a service is connected, its feature says so and nothing is faked.

| Service | Used for | Where it is set up |
| --- | --- | --- |
| SMTP | Email | `SMTP_URL` in `backend/.env` |
| WhatsApp | Messages that staff send by hand | No setup, only the country code in Settings |
| OpenRouter | AI writing help | `OPENROUTER_API_KEY` in `backend/.env` |

There is no card payment service, no SMS service, no automatic WhatsApp service and no video calls in this product.

## WhatsApp, by hand

The app prepares the message. A staff member opens it in WhatsApp and presses send there. Nothing is sent automatically and no WhatsApp business account is needed.

1. Set the country code in Settings, such as `92`. It is added to local numbers like `0300 1234567`.
2. On the patient, choose "Send messages by: WhatsApp, sent by staff".
3. Reminders, booking details, form links, recalls and feedback requests for this patient then wait under Follow-ups, Messages. The front desk gets one notification a day while messages wait.
4. Press "Send on WhatsApp". WhatsApp opens in a new tab with the number and the text.

The same button is on the patient's page, on a booked appointment, on an invoice, after creating a form link and with a portal code.

The app cannot see what happens inside WhatsApp. A waiting message is marked as sent when it is opened, so press send there. "Send again" opens it once more. When an appointment changes, its old waiting message is replaced. Messages that nobody sends within seven days are closed.

The computer or phone of the staff member must be signed in to the clinic's WhatsApp.

## JazzCash, Easypaisa and bank transfer

There is no automatic connection. The clinic writes its account details in Settings. The patient pays, enters the transaction number in the portal, and billing staff confirm it under Billing, Transfers after checking the account. Card payments on a card machine are recorded by staff on the bill.

## Clinic subscriptions

The product owner agrees the payment with the clinic outside the app, then starts, changes or ends its plan on the clinic's page of the product owner's website.

## OpenRouter

1. Create a key at openrouter.ai and put it in `backend/.env` as `OPENROUTER_API_KEY`. Restart the API.
2. `OPENROUTER_MODEL` accepts only `openrouter/free` or a model that ends in `:free`, so it cannot create a bill.

The AI drafts visit notes, a record summary and the letter of an insurance approval request. Staff always check the text before it is used, and the letter uses placeholders in square brackets instead of names. For the letter, staff can choose up to three documents of the patient, each up to 5 MB. They are sent as they are, so names on them reach the AI service. This needs the right to open patient documents. Without a key, or without the `ai.use` permission, the buttons are hidden.

Free models have daily limits and may store or train on what they receive. For this reason AI for patient records is off in production until `AI_ALLOW_REAL_PATIENTS=true`. Decide this with the clinic and its legal adviser. Names are removed from summaries, but notes can still identify a person.

The document reader sends a picture of an insurance card or a referral to the same service and puts the answer into fields. Nothing is saved until a person presses "Save checked details". The model must accept pictures.

This was tested against a stand-in server on a developer computer, not with a real OpenRouter account.

## Lab machines and other systems

Create an API key under Settings, Integrations. It is shown once. Send it as `Authorization: Bearer ck_…`.

| Address | Purpose |
| --- | --- |
| `GET /api/interop/fhir/Patient`, `Appointment`, `Observation`, `MedicationRequest` | Read-only FHIR R4 search with `patient`, `_count` and `_offset` |
| `POST /api/interop/hl7` | HL7 v2 result message as `text/plain` |

For HL7, `OBR-2` must hold our lab order number and `OBX-3` the test code from Clinic lists. Machines that speak only a serial or MLLP connection need a small bridge program in the lab that forwards messages to this address.

A key can read the whole clinic. Make one for each system and remove it when it is no longer used.

## Send records to another system

Under Settings, Integrations, "Other systems", add the FHIR R4 address and an access key, then turn on "Send changed records to this system".

1. Every five minutes, or after "Send now", the app looks for changed patients, appointments and signed visits.
2. Each record has one place in the queue. It is sent as `PUT {address}/{Type}/{id}` with the key as a Bearer token, so sending it again replaces the same record and never makes a copy. A record that did not change is not sent.
3. A failure waits longer each time. After five tries it is marked as failed, with the reason, until someone presses "Try failed again".

Restricted records are never sent. The address must use `https://`, and in production it may not lead into a private network. The key is stored encrypted and must be entered again when the address changes. Each sent record is in the activity log.

This was tested against a stand-in server. A real product may need its own sign-in or field mapping: change `backend/src/modules/interop/fhir-resources.ts` and `backend/src/modules/settings/sync.operations.ts`. Sign the agreements the law requires with the owner of the other system first.

## Bring records from an old system

On the Patients page, "Add from file" takes patients, then old visits, then documents. For documents, one CSV file says which file belongs to which patient, and up to 20 files travel with it. Each step first shows how many rows are ready, already here or wrong. A file that is already there is not added twice. Compare the totals with the old system at the end.

## FBR invoice

The tax invoice prints the NTN, STRN and tax lines. It is **not** sent to FBR, and it has no FBR invoice number or QR code.
