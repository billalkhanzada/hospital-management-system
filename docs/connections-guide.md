# Connections guide

How to connect the outside services. The app works without them. Until a service is connected, its feature says so and nothing is faked.

Clinic services are entered in the app under Settings, Integrations. Their keys are encrypted with `ENCRYPTION_KEY` and never shown again. The same page shows the addresses that Twilio and Stripe must call. `PUBLIC_API_URL` must be the address of the API as the internet reaches it, because signatures are checked against it.

| Service | Used for | Where the key goes |
| --- | --- | --- |
| Twilio | SMS, WhatsApp, automated assistant | In the app, for each clinic |
| Stripe | Patients pay bills by card | In the app, for each clinic |
| Stripe | Clinics pay for this product | `PLATFORM_STRIPE_*` in `backend/.env` |
| OpenRouter | AI | `OPENROUTER_API_KEY` in `backend/.env` |
| Jitsi server | Video visits | Settings, Video service |
| SMTP | Email | `SMTP_URL` in `backend/.env` |

These flows were tested against stand-in servers on a developer computer, not with real Twilio, Stripe or OpenRouter accounts. Test each one with the service's own test mode first.

## Twilio

1. Copy the account SID and auth token from the Twilio console, and add an SMS number, a WhatsApp number or both.
2. Save, then press Test.
3. In Twilio, set "Incoming messages" and "Incoming calls" of the number to the addresses shown in the app, with method POST.
4. For WhatsApp reminders, create a message template with one variable, `{{1}}`, get it approved and enter its content SID. WhatsApp refuses free text unless the patient wrote in the last 24 hours.

A patient who prefers SMS or WhatsApp gets email instead while that channel is not connected.

## Stripe

1. In Stripe, add a webhook with the address shown in the app and the event `checkout.session.completed`.
2. Enter the secret key and the signing secret of that webhook, then press Test.

A payment counts only after Stripe confirms it with a signed message. Refunds are made in Stripe and then recorded on the bill.

Stripe does not open merchant accounts in every country. Pakistan is one of the countries to check first.

For subscriptions, add the webhook `/api/webhooks/subscriptions` with the events `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`. Then enter the Stripe price of each plan on the Platform page.

## JazzCash, Easypaisa and bank transfer

There is no automatic connection. The clinic writes its account details in Settings. The patient pays, enters the transaction number in the portal, and billing staff confirm it under Billing, Transfers after checking the account.

## OpenRouter

1. Create a key at openrouter.ai and put it in `backend/.env` as `OPENROUTER_API_KEY`. Restart the API.
2. `OPENROUTER_MODEL` accepts only `openrouter/free` or a model that ends in `:free`, so it cannot create a bill.

Free models have daily limits and may store or train on what they receive. For this reason AI for patient records is off in production until `AI_ALLOW_REAL_PATIENTS=true`. Decide this with the clinic and its legal adviser. Names are removed from summaries, but notes can still identify a person.

The assistant that answers messages and calls sees only public clinic facts: hours, services, prices and doctors. It cannot book or read records. It passes the conversation to the front desk when it cannot help.

## Video visits

Enter the address of a Jitsi server in Settings. Each video visit gets its own private room name. The public `meet.jit.si` server is not meant for medical use, so run your own or rent one.

## Lab machines and other systems

Create an API key under Settings, Integrations. It is shown once. Send it as `Authorization: Bearer ck_…`.

| Address | Purpose |
| --- | --- |
| `GET /api/interop/fhir/Patient`, `Appointment`, `Observation`, `MedicationRequest` | Read-only FHIR R4 search with `patient`, `_count` and `_offset` |
| `POST /api/interop/hl7` | HL7 v2 result message as `text/plain` |

For HL7, `OBR-2` must hold our lab order number and `OBX-3` the test code from Clinic lists. Machines that speak only a serial or MLLP connection need a small bridge program in the lab that forwards messages to this address.

A key can read the whole clinic. Make one for each system and remove it when it is no longer used.

## FBR invoice

The tax invoice prints the NTN, STRN and tax lines. It is **not** sent to FBR, and it has no FBR invoice number or QR code.
