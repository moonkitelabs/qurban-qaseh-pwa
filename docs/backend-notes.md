# Backend notes: differences from the contract and the plan

Record here every place where `backend/` differs from `docs/api-contract.md` or `docs/backend-plan.md`, and why.

## Phase 0

- **No permission package.** The plan named `spatie/laravel-permission`. Each login has exactly one role, so `users.role` plus Sanctum token abilities and policies cover it with fewer tables.
- **Rate limits answer `TOO_MANY_REQUESTS` (429).** The contract has no code for a general rate limit (`LOCKED_OUT` is for OTP attempts). The front end shows `message` as is, so the code only needs to be distinct.
- **405 answers `NOT_FOUND` with the message "Kaedah permintaan tidak disokong."** The contract has no method-not-allowed code.
- **No MinIO in local development.** MinIO stopped publishing Docker Hub images. Local development uses the local disk; tests fake the storage; staging and production use Spaces.
- **Larastan level 6 without `missingType.iterableValue` and `missingType.generics`.** Response arrays mirror `frontend/src/api/types.ts`.

## Phase 1

- **String ids everywhere.** Tables use prefixed string ids like the mock (`prg-td27` in the seed, `prg_01jf…` when created), so the front end's links and the demo scripts work unchanged. Bookings are keyed by `ref`, payouts by `BK-yyyy-nnn`.
- **`customer_sessions` holds `pelanggan` tokens.** "Tempahan saya" accepts any email that passes the OTP, even with no booking yet (`name: null`), so the token cannot belong to a customer row.
- **Admin two-factor enrolment is a command, not an endpoint.** The contract has no TOTP setup screen: `php artisan user:totp {email}`, then `--confirm=<code>`. Once enrolled (always in production), `POST /auth/login` needs `totp`; a missing or wrong code is `VALIDATION_ERROR` with `fields.totp`. The first admin is created with `php artisan user:create`.
- **Demo OTP.** With `DEMO_ENDPOINTS=true` (never in production) every emailed code is `123456`, as on the prototype.

## Phase 2

- **Booking abuse protection is rate limits plus an optional honeypot.** The conversion brief asked for a `website` honeypot and a form-time token of at least 8 seconds; the front end sends neither yet. `POST /bookings` is limited to 10 a minute and 60 an hour per IP, refuses a non-empty `website`, and checks Cloudflare Turnstile (`turnstile_token`) only when `TURNSTILE_SECRET` is set. Adding the token and Turnstile widget is a front-end change.
- **Booking refs follow the slaughter year.** `KK{yy}-{nnnn}` where `yy` is the programme's slaughter year (1448H → `KK27`), numbered per year like the seed.
- **The mock gateway's payment page is the front end's `/bayar/{ref}`**, so `payment_url` is a path there; real gateways return their own absolute URL.
- **Tags are unique across all programmes**, because the front end addresses animals by tag alone (`/penganjur/animals/{tag}`).

## Phase 3

- **The mock gateway's "simulate" signs its own webhook.** `POST /gateway/mock/bills/{ref}/simulate` builds the webhook a gateway would send, signs it with `PAYMENT_WEBHOOK_SECRET` and passes it through the same verification and storage as `POST /webhooks/payments/mock`, then processes it at once (a real webhook is processed on the queue). An HTTP call back to the API itself would deadlock the single-process development server.
- **`PAYMENT_EXPIRED` answers 409** as the contract says; the mock used 410.
- **A webhook whose amount differs from the booking is not applied.** It is recorded in the audit log for review.
- **A payment that arrives after the booking expired or failed** is accepted when the quota still allows it; otherwise the payment is recorded as received and the audit log asks for a refund.
- **Retrying a payment closes the previous open bill** (status `tamat`) and creates a new one.

## Phase 4

- **Media in `BookingStatusView` carry `url` and `thumbnail_url`** (signed, 15 minutes), which `types.ts` `MediaItem` does not list yet; the contract asks for "media with signed URLs".
- **Status lookup OTP is keyed by the booking ref**, so five wrong codes lock that booking's lookup for 15 minutes, not the whole email.
- **Resend link** sends a new email template, `pautan`, with the private status link.
- **Certificates are JSON only** for now (`?format=pdf` is optional in the contract and is not built).

## Phase 5

- **Setting a password.** The contract has no endpoint for a new ejen or staff member to set a password. Approval, invite and reset emails link to a small page served by the API host outside `/api`: `GET/POST /kata-laluan?token=&email=` (Laravel password broker, 60 minutes, at least 10 characters; existing tokens are revoked). After saving, it links to the portal (`/agen`, `/penganjur`, `/admin`, `/pelaksana`). No front-end change needed.
- **`changed[]` in `AgentPageReview` holds camelCase names** (`logoUrl`, `coverUrl`, …), because the front end looks them up in `CONTENT_LABEL` and the HTTP client camelises keys, not values. Page content itself is stored and sent in snake_case.
- **Flag parity.** `backend/tests/Fixtures/agent-page-flags.json` is generated from `frontend/src/lib/agentPage.ts` by `agent-page-flags.gen.ts` (Node 22, no build step). `AgentTest` checks that the PHP port gives the same flags, field errors and changed keys. Regenerate the fixture whenever the front-end rules change.
- **A taken-down page stops crediting.** A code whose page is `diturunkan` answers `valid: false` and is not credited on a new booking, like a suspended agent.
- **A special rate of 0% is a real rate** (the admin form allows 0–30%). Only `null` means the default rate.
- **Suspend and reactivate check the status.** Suspend needs `aktif`, reactivate needs `digantung` (409 otherwise); the mock does not check.
- **Application documents** are accepted as JSON `{ type, file_name }` (prototype) or as multipart `documents[n][type]` with `documents[n][file]` (PDF, JPEG or PNG, at most 10 MB), stored privately under `private/agent-documents/{agent}`. `page` may be sent as a JSON string in a multipart request. A filled `website` field (honeypot) is refused.
- **Applicant uploads (`POST /applications/uploads`)** come with the uploads endpoint in phase 8.

## Phase 6

- **Penganjur animal status is forward only** (`mengisi → penuh → disembelih → diagihkan`, 409 otherwise), as the contract says; the mock allowed any change. Payers with a name on the animal are emailed when it reaches `disembelih`.
- **Penganjur writes are Penganjur-only.** Admin can read the summary, bookings, booking detail, animals, lafaz, payouts, implementers and reports, but refund, resend, animal changes, agihan nama, payouts, implementers and report review answer 403 for Admin. The mock allowed Admin to refund.
- **Resend email** sends the receipt again for a paid booking, otherwise the private status link.
- **Report review emails payers once**: the first review sends "Laporan agihan" to every paid booking with a name on an animal in the report.
- **Payout paid email** (`bayaran_komisen`) goes to the ejen contact when a payout is recorded or marked paid, with a link to `/agen/bayaran/{id}`.
- **Payout statements are JSON only** for now; a PDF is not built.
- **A refunded goat** goes back to `mengisi` with no names (the mock kept it `penuh`).
- **`sort` accepts camelCase** (`-createdAt`, as the front end sends it) and is converted to snake_case.
- **`changed_bookings` lists the moved booking first**, then bookings swapped out, as in the mock.

## Phase 7

- **Upload URLs.** On Spaces (an S3 disk) `upload_url` is a pre-signed PUT valid for one hour. On any other disk (local development, tests) it is a signed route on the API host, `PUT /uploads/media/{id}` (outside `/api`). Files are private under `media/{programme-slug}/{tag}/{id}.{ext}`; the status page gets 15-minute signed URLs.
- **`complete` checks that the file arrived** (409 "The file has not arrived yet. Try again.") except in demo mode, where the prototype field app sends no file. A thumbnail job then makes a 480 px JPEG (ffmpeg frame at 1 s for video, GD for photos), best effort.
- **Multipart upload for large video is not built yet.** A single pre-signed PUT handles up to 5 GB on Spaces, which covers the 500 MB limit; resumable multipart can be added if field connections need it.
- **Allowed types:** video MP4, MOV, WebM, 3GP; photo JPEG, PNG, WebP, HEIC.
- **Report photos are stored as sent** (strings, at most 500 characters each): the prototype sends labels; a real client sends uploaded paths or URLs. Only animals of the implementer in that programme are kept in `animal_tags`, and the programme must be assigned to the implementer.
- **Upload rate limit** is 300 an hour per signed-in account and 30 an hour per IP without a login (applicants), so a field team sharing one connection is not blocked.

## Phase 8

- **Payment settings code.** `PUT /admin/settings/payment` without `confirm_code` emails a code to the signed-in admin (`OtpMail`, purpose `admin_confirm`) and answers `CONFIRMATION_REQUIRED`; the front end then opens its code dialog. A wrong code also answers `CONFIRMATION_REQUIRED` ("Kod pengesahan tidak betul."), as the Settings screen expects. Five wrong codes lock for 15 minutes.
- **Settings groups accept known keys only**; unknown keys are dropped. Unknown groups answer 404.
- **Brand contrast parity.** `tests/Fixtures/brand-contrast.json` is generated from `frontend/src/lib/color.ts` (`brand-contrast.gen.ts`), and `App\Support\Contrast` must give the same messages.
- **Uploads.** Staff and ejen uploads are public: on Spaces under `public/{purpose}/` with public visibility (CDN URL when `SPACES_URL` is set), locally on the `public` disk (`php artisan storage:link`). SVG (logos only) is cleaned to drawing elements, without scripts, event handlers, external references, entities or `foreignObject`.
- **Applicant uploads** are private and returned as a signed link on the API host, `GET /files/applications/{id}` (30 days), so the review screen can show them. On approval the files referenced by the page move to public storage and the page content gets the public URLs. `uploads:prune-applications` (daily) deletes applicant files older than 30 days that no page refers to.
- **Users.** `linked_id` is the agent code for `agen` and the implementer id for `pelaksana` (required for both). Deactivating revokes the user's tokens; an admin cannot deactivate their own account (409). Invite and reset email a set-password link (see phase 5).
- **Admin summary health** reports the gateway mode, the mail queue (pending and failed in 24 hours), the storage disk and the database.
- **The full contract test is now mandatory** (all 113 endpoints), and CI runs `contract:status --strict`.

## Phase 9

- **The demo data is the prototype's own.** `database/seeders/demo/seed.json` is `createSeed()` from `frontend/src/data/seed.ts` (seed v9), run in Node by `export-seed.ts` with a small resolve hook (`@/` paths, `import.meta.env`). No hand port, so the numbers match the prototype. Regenerate after any front-end seed change: `node --import ./database/seeders/demo/register.mjs --experimental-strip-types --no-warnings database/seeders/demo/export-seed.ts <yyyy-mm-dd> > database/seeders/demo/seed.json` (from `backend/`).
- **Dates.** The prototype builds its data relative to "now". The snapshot lists which dates follow "now" (`relative`, found by building the seed again 10 days later); `DemoSeeder` moves only those, by the whole days since the snapshot, and payouts by whole months (ids follow the new year). Fixed dates (Aidiladha, closing dates, last season's slaughter) stay. Over months the gap between a commission's day and its payout month can drift by a few days; regenerate the snapshot now and then.
- **Stored values that differ from the mock:** phone numbers without dashes; agent bank accounts are made-up numbers ending in the masked digits (encrypted); payments use gateway `mock`; demo media point at `demo/media/...` with no file behind them (the front end shows labelled placeholders); report photos stay labels. The report presenter now passes a plain label through and only signs real paths.
- **Demo staff** get a random password, or `DEMO_PASSWORD`. Personas sign in through `/demo/login` (staging only). `DatabaseSeeder` runs `DemoSeeder` everywhere except production.
- **`ProductionSeeder`** needs `FIRST_ADMIN_EMAIL` (and `FIRST_ADMIN_NAME`). It creates that admin with a set-password link (printed, valid 60 minutes), and the organisation profile and closing kit as starting content. **Every person in the profile is private and every representative's name hidden** until consent for the names and photos is confirmed. Settings use the config defaults until an admin saves them. No programmes, implementers or other staff: those are created in the app. Running it again changes nothing.

## Phase 10

- **Deployment guide:** `docs/deploy-digitalocean.md`, with the server files in `backend/deploy/`. One Droplet (nginx, PHP-FPM, two queue workers, cron), Managed MySQL over the VPC with SSL, one Spaces bucket with the CDN, zero-downtime releases (`deploy.sh`).
- **Trusted proxies are now opt-in** (`TRUSTED_PROXIES`). Before, every `X-Forwarded-For` was believed, so a client could fake its IP past the per-IP rate limits. nginx also clears the header.
- **Field media are stored under `private/media/...`** (they were under `media/...`), matching the plan's two prefixes. Thumbnails follow.
- **Scheduled jobs completed:** `payouts:generate` (1st of the month, 01:00), `otp:purge` (daily) and `backup:check` (daily; emails the admins when the Managed MySQL's latest backup is older than 36 hours; needs `DO_API_TOKEN` and `DO_DATABASE_ID`).
- **Sentry** (`sentry/sentry-laravel`) is wired in; nothing is sent without `SENTRY_LARAVEL_DSN`, personal data stays off, and `ApiException` (expected API answers) is not reported.
- **Open:** the restore drill has to be run on real infrastructure once it exists (guide §10).

## Phase 11

- **The 10 demo scripts pass end to end** through the front end's own HTTP client (`frontend/src/api/http`, run in Node) against the API on the demo data: 62 checks, including commissions at 6% (MAF03) and 5% (KGS01), no customer contact or names in ejen responses, the offline report, certificates, rebooking, the PTM06 page going public, the suspended link and the payout. Script: `backend/tests/E2E/demo-scripts.ts`; CI runs it, then works the mail queue and fails on any failed job.
- **CI also checks that `seed.json` matches the front-end seed**, so a change to `frontend/src/data/seed.ts` must be exported again.
- **Screens in `http` mode:** 59 screens across the public site and the four portals opened in headless Chromium with no page errors, console errors or API answers ≥ 400 (237 API calls). Ejen screens show no customer contact. This check uses the Playwright setup from the front-end work and is not in the repo.
- **Mock and API give the same figures** on the same seed: Penganjur and admin summaries, the KGS01 summary and payouts, and the bookings list. Differences:
  - phone numbers: `+60193265747` (the contract's form) where the seed text had dashes;
  - one booking paid near midnight falls in the next month on the admin chart, because the API counts months in Malaysian time;
  - agent performance is sorted by code, where the mock keeps the seed's order.
- **Not done here (needs staging):**
  - the `/e/*` link previews on Vercel (page source and Facebook's Sharing Debugger);
  - a real gateway sandbox;
  - mail deliverability (SPF, DKIM, DMARC);
  - the restore drill.

## Individual ejen (2026-12-21)

- **The mock does not enforce one account per MyKad.** It only stores the masked MyKad, so it cannot match a repeat application. The API checks it against `id_number_hash`, an HMAC of the digits keyed with `APP_KEY`. Rotating `APP_KEY` would break that check as well as the encrypted columns.
- **The duplicate check is not locked.** Two applications with the same MyKad sent at the same moment could both pass. Admin reviews every application by hand, so this is left as is.
- **Retention (decided 2026-12-21).** Documents are stored under `private/agent-documents/` and opened only by Platform Admin through signed links.
  - Rejected applications: `agents:prune-rejected` deletes the documents, the encrypted MyKad, the bank account number and the unpublished page 90 days after rejection. Applications rejected before `rejected_at` existed fall back to `updated_at`.
  - Ejen who leave: the privacy notice says documents are deleted 12 months after the account ends. There is no "end ejen" action yet (only suspend), so nothing to delete; build it together with that action.
- **The age check uses the server's date.** A two-digit birth year after the current one is read as the 1900s, the same as the front end.
- **Organisations send one MyKad copy, of the person in charge.** Their MyKad number is not collected.
