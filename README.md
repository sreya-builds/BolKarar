# BolKarar

**Your work. Your word.** A voice-first work-record wallet for India's informal workers.

**Hackathon theme:** Livelihoods and small business.

A worker describes a job. The hirer gives their version. BolKarar uses Firebase AI Logic to extract terms, asks about missing or conflicting details, reads a summary aloud, and helps track work and payments. Money is calculated in application code, never by a language model.

This is a **deployed prototype** with shared agreements, anonymous browser accounts, independent acceptance and a voice ledger. The recorded demonstration exercises real cloud AI extraction, cloud saving, two anonymous accounts joining and confirming, ledger updates, and export. Broader automated and device testing remains pending. Phone numbers are self-reported; no SMS or OTP verification is used.

[Watch the demo](https://www.youtube.com/watch?v=lElBcPf5_HY) · [Open BolKarar](https://bolkarar.web.app) · [Pitch deck](pitch/BolKarar-Pitch-Deck.pdf) · [Privacy policy](https://bolkarar.web.app/privacy/)

![BolKarar voice-first agreement capture with worker and hirer turns](assets/voice-agreement.png)

The screenshot above and those below are frames from the recorded application, not design mockups. The walkthrough uses demonstration job details, fictional contact numbers, typed transcripts and real cloud AI.

## Inspiration

Many daily-wage jobs begin with a spoken agreement. A worker and hirer discuss the rate, hours and payday, then get on with the work. Days later, they may remember those details differently. Advances and partial payments make the picture harder to follow.

BolKarar grew from a simple idea: help people keep a shared record in the same conversational way they already arrange work. Voice is central because typing long forms or switching scripts can create unnecessary friction. The aim is clearer conversations about work and pay.

## What it does

BolKarar lets workers and hirers speak or type their versions of a job agreement. AI extracts the work, daily rate, duration, hours, location and payday, and asks about missing or conflicting details. People can correct the terms and hear a summary before saving.

The worker shares a private, single-use invitation. The hirer joins through a separate browser account, reviews the same saved terms and confirms independently. Each acceptance has a server timestamp. Phone numbers are self-reported contact details, not verified identities.

During the job, users can describe an entry such as “I worked eight hours today” or “I received a ₹500 advance.” The app fills a ledger form for review before saving. It calculates recorded earnings and payments, keeps planned work separate from completed work, and prepares a neutral payment reminder. Users can also print or export their timeline.

## How we built it

We built a responsive web app with React and TypeScript, using Codex and the official Firebase Agent Skills guidance.

Firebase AI Logic extracts structured agreement terms and ledger entries. The app offers device-only inference and an explicit option for cloud fallback. Our recorded walkthrough uses real cloud inference; on-device Nano execution still needs validation on a supported setup.

Firebase Anonymous Authentication gives each browser an account without requiring SMS sign-in. Firestore stores agreements, independent confirmations and ledger entries, with security rules controlling participant access. App Check uses invisible reCAPTCHA Enterprise, Remote Config supplies the cloud model setting, and Firebase Hosting serves the app.

Browser speech recognition handles transcription, while speech synthesis reads summaries aloud. Speech processing is separate from AI inference and may use an online service. Payment calculations run in application code rather than relying on AI arithmetic.

## Challenges we ran into

Turning a conversation into a useful record requires preserving uncertainty. A daily rate is different from a total price, and “Saturday” is not an exact payment date. We needed review steps that let people resolve these details instead of silently accepting an AI guess.

Shared confirmation also required careful boundaries. Joining an agreement must not count as accepting it, and one browser account must not confirm both roles. We made saved terms fixed and ledger entries append-only, while clearly distinguishing agreement acceptance from an individual’s report of work or payment.

## Accomplishments that we're proud of

We completed a working flow from two descriptions to a saved agreement, separate confirmations, a daily ledger and a payday summary. Our demonstration uses real Firebase AI calls and two independent browser accounts, including live updates between them.

We also kept important distinctions visible: planned wages versus earned wages, pending versus confirmed terms, and self-reported contact details versus verified identity.

## What we learned

A useful AI feature is not just extraction. It also needs a clear way to review, correct and confirm the result.

We learned that voice input needs an accessible text fallback, and that anonymous access reduces sign-in friction but creates a recovery problem if browser data is lost. These trade-offs need to be understandable to the people using the product.

## What's next for BolKarar

Next, we want to test the flow with workers and hirers, improve Hindi and regional-language support, and validate on-device inference on compatible hardware.

We also want to add account recovery, corrections and acknowledgements for ledger entries, offline drafts, and clear retention and deletion controls. An Android version could make the product more practical at worksites.

BolKarar will remain a shared record and navigation aid, not legal advice or a claim that every recorded event has been independently verified.

## Run locally

Node 24.12+ and npm are required. The lockfile is included.

```bash
npm ci
cp .env.example .env.local # only for a fresh checkout; preserve existing local configuration
npm run dev
```

Use the URL printed by the development server (currently `http://localhost:3001`). If sharp detects an incompatible system libvips on macOS, use `SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm ci`.

Click **House Painting** in the sidebar or **See it with a sample** to explore a ready ledger. Alternatively, use **Try sample term extraction** to walk through review and saving. Fill an exact payment date and work location, review and save the sample. Add workdays, advances and payments. A sample stays in memory for this page session and is explicitly not an AI result. Export before reloading if you want to keep it.

## Implementation details

The visual design follows the supplied warm-ivory, orange and navy reference, with a desktop agreement sidebar and responsive Speak, Review, Work ledger and Payday views. Official help navigation remains planned.

- Responsive English UI with English/Hindi speech recognition and read-aloud. Browser/system language support varies; the entire interface is not translated.
- Separate worker and hirer transcripts, explicit speech-processing permission, editable text fallback.
- Real `firebase/ai` integration in `lib/ai.ts`: `getAI`, `getGenerativeModel`, `initializeDeviceModel`, and `generateContent`.
- Device-only inference by default; explicit opt-in enables `PREFER_ON_DEVICE` with cloud fallback. The response's actual `inferenceSource` is shown.
- Structured extraction with runtime validation, missing-field questions, and disagreement instructions.
- Immutable saved terms with separate worker/hirer acceptance, voice or typed statements, separate browser accounts and server timestamps.
- Deterministic integer-paise ledger, fractional workdays, duplicate-date protection, advances and payment records. Planned days are not automatically earned wages.
- Neutral payment-message preparation, printable record and JSON timeline export. Nothing is automatically sent.
- Firebase App Check initialization; debug mode is restricted to local development.
- Firebase Anonymous Authentication, participant-only Firestore records, one-time invitation links and live updates.
- Voice/text extraction for work, advances and payments, followed by review and optional read-aloud before append-only saving.
- Remote Config reads `bolkarar_cloud_model` with a packaged fallback. Configuration refresh applies to the next extraction; it never overrides the user's cloud consent.
- Minimal privacy policy at `/privacy`, linked from the footer. Firebase build emits a standalone HTML policy that works without JavaScript.
- MIT license, tests and reproducible build instructions.

## See the workflow

### Extract and review

Firebase AI Logic turns the two descriptions into editable terms. People review the rate, hours, duration, location and payday before saving. This recorded take used **Cloud AI**; it does not demonstrate on-device Nano.

![Actual AI extraction showing the painting job, ₹900 daily rate, six days and eight hours per day](assets/ai-terms-review.png)

### Confirm separately

The worker shares a private, single-use invitation. The hirer joins with a separate anonymous browser account and reviews the same fixed terms before accepting. Contact numbers are self-reported; no OTP or identity verification is claimed.

![Worker and hirer confirmations saved against the same agreement](assets/shared-confirmation.png)

### Track work and review payday

The demo records one eight-hour workday at ₹900, a ₹500 advance, and a ₹200 part payment. The remaining recorded balance is ₹200. Planned wages for all six days remain separate from earned wages. A neutral reminder and JSON export help take the record into a conversation.

![Payday view with the work and payment ledger, ₹200 remaining balance and a neutral reminder](assets/payday-ledger.png)

## Recorded demonstration

**[Watch BolKarar on YouTube](https://www.youtube.com/watch?v=lElBcPf5_HY)** — a public, narrated product walkthrough lasting **2:09**.

[![Watch the BolKarar product walkthrough](assets/youtube-thumbnail.jpg)](https://www.youtube.com/watch?v=lElBcPf5_HY)

## Firebase project and setup

Selected project: **`codrcrew`**. Dedicated web app: **BolKarar**, app ID `1:517463115484:web:207cd08c4f0f071b371619`. Hosting site: **`bolkarar`**, URL `https://bolkarar.web.app`.

The Firebase CLI was already authenticated. The web app was registered and `firebase init ailogic --project codrcrew --interactive` successfully enabled AI Logic for it. Local web configuration is in ignored `.env.local`; no service-account credential or Gemini API key is required in source.

### App Check

A private local debug token has been registered for this checkout. A score-based reCAPTCHA Enterprise key has also been created and registered for `bolkarar.web.app` and `bolkarar.firebaseapp.com`, with domain checking on and a 0.5 risk threshold. This invisible App Check mode does not show CAPTCHA challenges. The site key and private local token are in `.env.local`; the token is explicitly removed from the Firebase production build and checked against both build outputs. Other apps’ provider settings were not changed. With explicit user approval, Firebase AI Logic App Check enforcement was enabled project-wide. A request with a valid App Check token succeeds; a request without one now returns HTTP 401.

For a fresh development machine:

1. For localhost, set `NEXT_PUBLIC_APPCHECK_DEBUG=true` and run the app.
2. Click the real extraction button. Firebase generates a debug token in the browser console.
3. In the [codrcrew App Check console](https://console.firebase.google.com/project/codrcrew/appcheck), register that token for the BolKarar web app. Confirm AI Logic enforcement is enabled.
4. Retry. Keep the token private; do not commit it, add it to source, or publish a debug build.
5. Set `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` to the registered BolKarar site key for production builds. Production builds ignore debug mode. Keep `localhost` off the production key’s domain list.

A synthetic **live cloud SDK request passed** with the registered App Check debug token (`node scripts/smoke-ai.mjs`). Live browser extraction on localhost also passed under enforcement. Production browser extraction on `bolkarar.web.app` also passed with invisible reCAPTCHA Enterprise and debug mode off. On-device model responses have **not** been verified yet. A successful build or a sample interaction is not proof that Gemini Nano 4 ran. Record an actual on-device response on the target Chrome setup before claiming the contest's model requirement is satisfied. The SDK selects Chrome's installed device model; this app does not fabricate a model-version label.

### Chrome and language caveats

Follow the current [Firebase web hybrid guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started). It documents supported desktop Chrome, required flags, hardware/storage requirements and model download. Device initialization is triggered by a user click. With cloud consent, requests may fall back while the device model downloads.

Firebase's web hybrid path does not support local audio input or Gemini Live API. This starter transcribes with browser speech recognition, then sends text through Firebase AI Logic. Speech recognition may use the browser vendor's cloud service even in device-only AI mode. No fully offline voice claim is made. Hindi inference and synthesis must be tested on the actual device. Missing language support should produce an honest error rather than an invented translation.

### Firestore and Authentication

The existing STANDARD `(default)` database is in `nam5`. Anonymous Authentication is enabled; existing providers are preserved. No billing change or SMS provider is needed for this authentication flow.

```text
bolkararAgreements/{recordId}
  terms, workerWords, hirerWords, source, createdAt
  workerUid, hirerUid, workerPhone, hirerPhone, invitationToken
  workerConfirmation, hirerConfirmation
bolkararAgreements/{recordId}/entries/{eventId}
  kind, quantity, date, note, authorUid, recordedAt
bolkararInvitations/{256-bit-random-token}
  agreementId, workerUid, createdAt, expiresAt
  claimedUid, claimedPhone, claimedAt
```

`NEXT_PUBLIC_FIRESTORE_ENABLED=true` enables cloud saving. The previous deployed Firestore rules denied all client access. New rules preserve that policy outside BolKarar's collections. A browser gets an anonymous Firebase UID. The worker enters both contact numbers and saves immutable terms. Numbers are **self-reported**, not verified and not a sign-in/recovery credential.

The app creates a 256-bit random invitation and agreement in one atomic batch. Share the private fragment URL with the intended hirer; the fragment avoids sending the secret as an HTTP URL path/query. The recipient supplies the declared hirer number and explicitly joins using a separate browser account. Rules atomically bind that account to the agreement and consume the invitation. Claiming alone does not accept the terms. Invitations expire after seven days, cannot be listed, and can be used once. Anyone with the secret link and declared contact number could claim it: this is consent tracking between browser accounts, **not identity verification**. A person controlling two accounts could act as both roles. Exported JSON excludes the invitation secret.

Only the creator and joined hirer account can read the agreement or its entries. Each independently submits a voice-transcribed or typed acceptance of the same immutable terms. Server timestamps and account IDs are preserved. Rules block one UID from filling both roles, changing terms, rewriting acceptances, editing entries or deleting shared records. Status derives from the acceptance fields, never a client-writable flag. Voice statements are text transcripts; audio is not retained. Ledger entries remain individual reports, not mutually acknowledged payments. Deterministic work-date IDs prevent duplicate workdays across clients.

The UI lists up to 50 created and 50 joined records. Firestore listeners update an open agreement when another participant confirms or adds an entry. Clearing browser storage, losing the device or closing a private browser session may permanently lose account access. Contact phone numbers cannot recover access. Shared records have no automatic expiry or in-app deletion. Corrections, disputes and retention/deletion controls remain future work. Keep important exports and use sample data until these limitations are acceptable.

Firebase App Check remains enabled with invisible reCAPTCHA Enterprise. Phone Auth CAPTCHA and SMS are not part of this flow.

## Validation

```bash
npm run typecheck
npm test
npm run lint
npm run test:rules
npm run build
npm run build:firebase
```

Build, type and lint checks passed, and Firebase compiled the deployed rules. The later demo recording exercised real cloud extraction, saving, invitation claiming, independent confirmation, voice/text ledger extraction, live updates, reminder copying and JSON export through the hosted UI. This was a recorded happy-path walkthrough, not a comprehensive test suite. Automated rule tests, denied-access cases, microphone capture, Hindi speech quality and actual on-device inference still need validation. `test:rules` uses the Firestore emulator and **demo-bolkarar**, not production; Java 21+ is required.

Suggested manual flow: in the worker's browser, extract/review terms, enter two contact numbers, save, speak acceptance and confirm. Copy the invitation into a separate browser/profile for the hirer, enter the declared hirer number, join, review and confirm. Record “I worked eight hours today”, review the converted day fraction, save, and check the other browser receives it. Repeat with an advance and payment. Check that a third account cannot read the agreement, the invite cannot be claimed twice, duplicate workdays fail, and reload restores the record. On-device Nano and Hindi quality must be checked on a supported device.

## Deployment

The prototype is deployed. The Firebase build is a static SPA, separate from the Sites/Vinext development build:

```bash
npm run build:firebase
npm run preview:firebase
# Deploy code and the scoped rules:
firebase deploy --only hosting,firestore:rules --project codrcrew
```

`firebase.json` targets only the `bolkarar` Hosting site in `codrcrew`, serving `dist-firebase`. `npm run deploy:firebase` deploys Hosting only; the combined command above also deploys the scoped Firestore rules. Authentication configuration is maintained separately. `/privacy/index.html` is generated from `lib/privacy.json`; the footer points to `/privacy`. The prototype is deployed at https://bolkarar.web.app with the standalone policy at https://bolkarar.web.app/privacy/.

### Docker evaluation build

The repository also includes a self-contained evaluation build. It opens the main product and the in-memory sample flow without Firebase credentials:

```bash
docker compose up --build
```

Open `http://localhost:3000`. Cloud AI, shared agreements and cloud persistence require the Firebase configuration described above; the packaged sample flow remains available without secrets.

## Sources and tooling

- [Firebase hybrid AI](https://firebase.google.com/docs/ai-logic/hybrid)
- [Web hybrid setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)
- [Hybrid configuration](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options)
- [Structured output](https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output)
- [Firebase agent skills](https://firebase.google.com/docs/ai-assistance/agent-skills)

Built with Codex, using the official Firebase agent skills guidance read from `firebase/agent-skills` and the Sites local scaffold. The skills were read from a temporary checkout, not installed globally. No outbound messages were sent.
