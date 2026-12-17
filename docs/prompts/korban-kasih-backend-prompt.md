# Build: Korban Kasih backend (Laravel API + MySQL on DigitalOcean)

You are building the **production backend** for **Korban Kasih**, a platform where **ANGKASA members** book and pay in full for **overseas qurban** programmes run by **one organiser (Penganjur)**. **Co-operatives registered under ANGKASA** act as referral agents and earn commission. **Overseas implementers (Pelaksana)** upload proof.

The React front end already exists as a prototype. It lives in `frontend/` of this monorepo and calls the API only through `frontend/src/api/`, and **`docs/api-contract.md` at the repo root is the contract you implement**. Where this prompt and that file disagree on a path or field name, follow the contract file and note the difference in `docs/backend-notes.md`.

Work autonomously and in the build order in section 14. Do not stop to ask questions. Where something is undecided, use the default given here, make it configurable, and record it in `docs/backend-notes.md`.

---

## 1. Stack

- **Laravel 11**, **PHP 8.3**, **MySQL 8**
- **Laravel Sanctum** for API tokens. The front end is a separate SPA/PWA on its own domain.
  - Token auth for members, agents, the Penganjur, admins and implementers.
  - No cookies needed across domains.
- **spatie/laravel-permission** for roles and permissions
- **Laravel Queues** with the **database** driver to start (switchable to Redis), and **Laravel Scheduler**
- **Laravel Mail** through an SMTP provider (env-configured; e.g. Brevo, Mailgun or SES SMTP)
- **league/flysystem-aws-s3-v3** against **DigitalOcean Spaces** (S3-compatible)
- **maatwebsite/excel** for the ANGKASA member list import and CSV exports
- **barryvdh/laravel-dompdf** for certificates and commission statements (PDF)
- **Pest** for tests
- **knuckleswtf/scribe** to generate API docs from the routes
- **Laravel Pint** for code style; **Larastan** (level 6) for static analysis

Use API Resources for every response, Form Requests for every input, Policies for authorisation, Actions or Services for business logic (no fat controllers), Enums for statuses, and database transactions wherever money or quota changes.

---

## 2. Hosting on DigitalOcean

Everything goes in the **Singapore region (SGP1)**.

| Component | DigitalOcean product | Notes |
|---|---|---|
| App server | **Droplet** (Ubuntu 24.04 LTS, start at 2 vCPU / 4 GB) running Nginx + PHP-FPM 8.3, with Supervisor for the queue worker and cron for the scheduler | Provisioned with Laravel Forge or a documented manual script; deploy with zero downtime (Forge or Envoyer-style release folders) |
| Database | **Managed MySQL 8** (start: 1 GB / 1 vCPU, one standby node before go-live) | **Trusted sources** limited to the Droplet; connect over the **VPC private network** with SSL required; daily backups plus point-in-time recovery (7 days) |
| Files | **Spaces** bucket `korbankasih-media` (private) with the CDN enabled | Videos, photos, agent documents, member list import files, generated PDFs. All objects private; access only by **pre-signed URLs** |
| Front end | DigitalOcean **App Platform (static site)** or Spaces + CDN | The SPA/PWA build; not part of this repo |
| DNS / TLS | DigitalOcean DNS, Let's Encrypt on the Droplet | `api.korbankasih.com` for the API |
| Monitoring | DigitalOcean Monitoring alerts (CPU, disk, DB connections), plus Laravel logs to a daily file and an error tracker (Sentry, via env DSN) | |

Deliver:
- `.env.example` with every variable (DB over the private host and SSL CA, Spaces key/secret/endpoint/bucket/CDN URL, mail, gateway, Sentry, app URLs, CORS origins)
- `docs/deploy-digitalocean.md` with step-by-step provisioning, the firewall (only 22/80/443 open; SSH restricted), the Managed MySQL trusted source, Spaces CORS for direct uploads, the Supervisor config, the cron entry, the backup and restore drill, and a go-live checklist

---

## 3. Domain rules (the backend is the source of truth)

1. **Only verified, active ANGKASA members can book.**
   - Verification = membership number + IC matching a record in the imported member list, with status `aktif`, **plus** a correct email OTP.
   - Every booking stores the member's id and membership number.
2. **Member verification:**
   - Validate the membership number format against a configurable regex (default `^AGK-\d{6}$`, placeholder) and the IC as 12 digits.
   - Errors: `MEMBER_NOT_FOUND`, `MEMBER_INACTIVE`, `IC_MISMATCH`, `OTP_INVALID`, `OTP_EXPIRED`, `LOCKED_OUT`.
   - The OTP is 6 digits, hashed in the database, valid 10 minutes, with a maximum of 5 tries. Resend is allowed after 60 seconds.
   - **Five failed attempts** (IC mismatch or wrong OTP) for one membership number or IP → 15-minute lockout.
   - Every attempt is logged in `verification_attempts`.
   - On success, issue a Sanctum token with the `member` ability, valid 30 days.
3. **Full payment only**, by **FPX** or **DuitNow QR**. No instalments anywhere.
4. **Booking:**
   - Price and quota are taken from the database, never from the client.
   - Booking reference format `KK{yy}-{seq4}`, e.g. `KK27-0142`.
   - Status token: 6–10 random URL-safe characters.
   - Payment expiry is configurable, default **48 hours**; a scheduled job marks expired bookings `tamat_tempoh` and releases held quota.
   - Participant names: one per share; anyone (family, the deceased); trimmed; max 120 characters.
5. **Quota and allocation:**
   - Quota is checked when the booking is created and held until it's paid or expires.
   - **Shares are allocated to animals only when payment is confirmed**, inside a transaction with `SELECT … FOR UPDATE`:
     - fill the oldest `mengisi` cow of that programme up to 7 shares
     - a whole-cow booking takes a fresh animal
     - when a cow reaches 7, it becomes `penuh`
   - Goats: one per booking unit.
   - If no animal is available, create the next tag automatically using the programme's prefix (e.g. `K-`).
6. **Payment confirmation comes only from the gateway webhook** (or the reconciliation job), never from the browser's redirect.
   - Webhooks are verified by signature and are **idempotent**: the same gateway reference is processed once.
   - On success, in one transaction: mark the payment paid → mark the booking `dibayar` → allocate → create commission (if referred) → write status events → queue the emails.
7. **Referral and commission:**
   - A booking is credited to an agent only if the code belongs to an **active** agent at the moment the booking is created.
   - `commission = booking amount × rate`, where the rate is the agent's special rate if set, else the default (5%). Use decimal math in sen (integers), not floats.
   - Commission is created only when the booking is paid. A refund changes it to `ditarik_balik`.
   - Monthly payouts group earned commission. A balance under the minimum (RM 100) rolls over.
8. **Agents are co-operatives registered under ANGKASA only.**
   - Applications require an ANGKASA registration number and documents.
   - Only the Platform Admin approves, rejects, suspends or reactivates.
   - A suspended agent's code is no longer credited.
9. **Privacy (PDPA):**
   - **Agents never receive** member names, membership numbers, IC, contact details or participant names; enforce this in API Resources and Policies, and test it.
   - **Implementers** receive participant names only (for lafaz), never membership numbers or contact details.
   - IC numbers are stored **encrypted** (Laravel `encrypted` cast), plus a **keyed hash** (HMAC-SHA256 with an app key) for lookup. Mask them in every response (`850312-**-**24`).
   - Public status responses mask the membership number (`AGK-1***45`).
10. **Status visibility:**
    - Members (with their token) and anyone with the status link see their own booking's timeline.
    - Media appears for the animals their shares are on.
    - Distribution reports appear only once the Penganjur marks them reviewed.
11. **Audit:** every admin, Penganjur and implementer write action is written to `audit_logs`, including:
    - member list imports, approvals, suspensions, rate changes, settings changes
    - status changes, refunds, payouts

---

## 4. Database schema

Write migrations with foreign keys, indexes, and `created_at`/`updated_at` on every table. Money is stored as **unsigned integers in sen**. Use string-backed PHP enums for every status column.

- **`organiser`** (single row): name, registration_no, collection_licence_no, address, bank_name, bank_account (encrypted), contact_email, contact_phone.
- **`angkasa_members`**: id, membership_no (unique), ic_encrypted, ic_hash (index), full_name, koperasi_name (nullable), email, phone, status (`aktif`/`tidak_aktif`), source_import_id, timestamps. Index on `(membership_no, status)`.
- **`member_list_imports`**: id, file_path, original_name, rows_total, added, updated, deactivated, error_count, errors_json, status (`diproses`/`selesai`/`gagal`), imported_by, timestamps.
- **`member_accounts`**: id, angkasa_member_id (unique), receipt_email, phone, marketing_consent, verified_at, last_login_at.
- **`member_saved_names`**: id, member_account_id, name.
- **`otp_codes`**: id, purpose (`verify_member`/`status_lookup`/`admin_confirm`), subject (membership_no or email), code_hash, attempts, expires_at, consumed_at, ip.
- **`verification_attempts`**: id, membership_no, ip, result (enum), agent_code (nullable), created_at.
- **`users`** (staff accounts): id, name, email, password, role (spatie), agent_id (nullable), implementer_id (nullable), is_active.
- **`programmes`**:
  - id, slug (unique), title, country, region, description, cover_path, implementer_id
  - slaughter_start, slaughter_end, opens_at, closes_at
  - cattle_quota, goat_quota, tag_prefix
  - status (`draf`/`dibuka`/`ditutup`/`selesai`), seo_title, seo_description
- **`packages`**: id, programme_id, type (`bahagian_lembu`/`seekor_lembu`/`kambing`), price_sen, quota_units, sold_units, held_units.
- **`animals`**: id, programme_id, tag (unique per programme), type (`lembu`/`kambing`), shares_filled (0–7), local_cost (nullable), local_currency, status (`mengisi`/`penuh`/`disembelih`/`diagihkan`), implementer_id.
- **`agents`**:
  - id, code (unique), coop_name, angkasa_registration_no, skm_registration_no, state, member_count
  - contact_name, contact_position, contact_phone, contact_email
  - bank_name, bank_account (encrypted)
  - status (`menunggu`/`aktif`/`ditolak`/`digantung`), commission_rate_bp (nullable; basis points, e.g. 600 = 6%)
  - approved_by, approved_at, rejection_reason
- **`agent_documents`**: id, agent_id, type (`skm_cert`/`angkasa_proof`/`bank_statement`/`board_resolution`), file_path, status.
- **`referral_clicks`**: id, agent_id, programme_id (nullable), ip_hash, user_agent_hash, created_at. Used to count clicks only; no personal data.
- **`bookings`**:
  - id, ref (unique), status_token (unique), member_account_id, membership_no
  - programme_id, package_id, quantity, amount_sen
  - agent_id (nullable), source (`carian_terus`/`rujukan_agen`)
  - payment_method (`fpx`/`duitnow_qr`), status (`menunggu_bayaran`/`dibayar`/`gagal`/`tamat_tempoh`/`dibatalkan`/`dipulangkan`)
  - payer_name, payer_email, payer_phone, wakalah_accepted_at, expires_at, paid_at
- **`booking_participants`**: id, booking_id, position, name, animal_id (nullable), share_no (nullable).
- **`payments`**: id, booking_id, gateway, gateway_bill_id, gateway_ref (unique, nullable), method, bank_name, amount_sen, status (`dicipta`/`berjaya`/`gagal`/`tamat`), raw_payload (json), paid_at.
- **`webhook_events`**: id, gateway, event_id (unique), payload, signature_valid, processed_at, error.
- **`commissions`**: id, booking_id (unique), agent_id, base_sen, rate_bp, amount_sen, status (`terkumpul`/`dalam_bayaran`/`dibayar`/`ditarik_balik`), payout_id.
- **`commission_payouts`**: id, ref (`BK-{yyyy}-{seq3}`), agent_id, period_start, period_end, amount_sen, booking_count, status (`dijadualkan`/`dibayar`), paid_at, bank_reference, statement_path.
- **`implementers`**: id, name, country, contact_name, contact_email, contact_phone.
- **`media_items`**: id, animal_id, type (`video`/`photo`), path, mime, size_bytes, duration_s, uploaded_by, status (`menunggu_muat_naik`/`dimuat_naik`/`gagal`), captured_at.
- **`distribution_reports`**: id, programme_id, location, report_date, est_families, meat_packs, submitted_by, client_uuid (unique, for offline de-duplication), reviewed_by, reviewed_at.
- **`distribution_report_animals`** and **`distribution_report_photos`**.
- **`status_events`**: id, subject_type, subject_id, status, note, actor_id, created_at.
- **`settings`**: key/value JSON, cached.
  - Keys: member_no_regex, ic_required, otp_channel, lockout_max, lockout_minutes, payment_link_hours, payment_methods, default_commission_bp, payout_min_sen, payout_schedule, recipient_name, whatsapp_number, anti_scam_text, season_label
- **`audit_logs`**: id, actor_id, actor_role, action, subject_type, subject_id, before (json), after (json), ip, created_at.

---

## 5. Authentication and roles

| Role | How they sign in | Token abilities |
|---|---|---|
| `member` | Membership no. + IC + email OTP | `member` |
| `agent` | Email + password, linked to `agents.id`; only if the agent is `aktif` (a `menunggu` agent gets read-only access to its application status) | `agent` |
| `penganjur` | Email + password (+ optional TOTP 2FA) | `penganjur` |
| `admin` | Email + password + **required TOTP 2FA** | `admin` |
| `pelaksana` | Email + password, linked to `implementers.id`; long-lived device token (90 days) for the PWA | `pelaksana` |

- **Rate limiting:**
  - verify and OTP endpoints: 5 per minute per IP and per membership number
  - login: 5 per minute
  - public status lookup: 10 per minute
- **Sensitive admin settings** (payment recipient, gateway keys, commission default) need a fresh OTP or TOTP confirmation in the same request.
- **CORS:** only the front-end origins from env.

---

## 6. Payment gateway integration

- Define an interface `PaymentGateway` with:
  - `createBill(Booking): BillResult` (returns the redirect URL for FPX or the QR payload/URL for DuitNow)
  - `verifyWebhook(Request): WebhookResult`
  - `fetchStatus(billId): StatusResult`
- Implement **`MockGateway`** fully, for local and staging. It has a hosted test page with Success/Fail buttons that posts a signed webhook.
- Leave **`ToyyibPayGateway`** and **`BillplzGateway`** as stubs with their real endpoint shapes documented. The client hasn't chosen yet; pick by `PAYMENT_GATEWAY` env.
- **Flow:**
  1. `POST /api/bookings` → hold quota → create the bill → return `{ ref, payment_url | qr, expires_at }`.
  2. The gateway calls `POST /api/webhooks/payments/{gateway}`:
     - verify the signature
     - store the event in `webhook_events` (unique `event_id`)
     - dispatch `ProcessPaymentWebhook` on the queue, which is idempotent
  3. The browser return page calls `GET /api/bookings/{ref}/payment-result` (read-only).
  4. A scheduled **reconciliation** job every 10 minutes checks `menunggu_bayaran` bookings younger than the expiry with `fetchStatus`, to catch missed webhooks.
- **Refunds:** an admin or Penganjur action records the refund (manual bank refund for now), sets the booking to `dipulangkan`, reverses the commission and releases the share. The animal's `shares_filled` is only reduced if the animal hasn't been slaughtered yet; otherwise the refund is blocked with an explanation.

---

## 7. Files and media (DigitalOcean Spaces)

- **Bucket layout:**
  - `media/{programme}/{animal_tag}/{uuid}.{ext}`
  - `agent-docs/{agent_id}/…`
  - `imports/…`
  - `reports/{report_id}/…`
  - `pdf/certificates/…`
  - `pdf/statements/…`
- **Direct upload from the Pelaksana app:**
  1. `POST /api/pelaksana/media/upload-url` with `{animal_tag, type, mime, size_bytes, captured_at}` → validate (video ≤ 500 MB mp4/mov, photo ≤ 15 MB jpg/png/heic) → create a `media_items` row (`menunggu_muat_naik`) → return a **pre-signed PUT URL** (valid 60 minutes) and `media_id`.
  2. For files over 100 MB, return **S3 multipart upload** part URLs instead (create, sign parts, complete), so uploads can resume on poor connections.
  3. `POST /api/pelaksana/media/{id}/complete` → check the object exists (HEAD) → mark it `dimuat_naik` → queue a job to generate a thumbnail and poster frame (ffmpeg on the Droplet).
- **Reading:** members and admins get **pre-signed GET URLs** (valid 15 minutes) through the CDN endpoint. Nothing in the bucket is public.
- Configure the Spaces **CORS** for the front-end origin (PUT, GET, HEAD, with the ETag header exposed) and document it.

---

## 8. Email and OTP

Queued mailables, all in Malay, branded with the organiser's details and the anti-scam line:

- `MemberOtpMail`
- `BookingReceiptMail` (receipt + private status link)
- `AllocatedMail` (animal tag)
- `SlaughteredMail` (video ready)
- `DistributionReadyMail` (report + certificate links)
- `AgentApplicationReceivedMail`, `AgentApprovedMail` (links + code), `AgentRejectedMail`, `AgentSuspendedMail`
- `PayoutPaidMail` (statement)
- `StaffInviteMail`

The OTP channel is an interface (`OtpSender`) with `EmailOtpSender` now; leave `SmsOtpSender` as a stub. Log every email send attempt (no message bodies).

---

## 9. ANGKASA member list import

- `POST /api/admin/members/imports` (CSV/XLSX upload to Spaces) → queued `ImportAngkasaMembers` job using maatwebsite/excel chunk reading (1,000 rows per chunk).
- **Column mapping:** membership_no, ic, full_name, koperasi_name, email, phone, status. Allow a mapping payload in case the headers differ.
- **Rules:**
  - upsert by membership_no
  - encrypt and hash the IC
  - normalise phone numbers (+60)
  - lower-case emails
  - rows with an invalid membership number or IC are errors
  - members in the database but missing from a **full** import are marked `tidak_aktif` only if the admin ticks "Import penuh (nyahaktifkan yang tiada)"
- **Preview step:** `POST …/imports/preview` parses the first 20 rows and returns the detected mapping and validation results without writing.
- Results are recorded in `member_list_imports` and the audit log.
- Leave a `MemberDirectory` interface (`ImportedListDirectory` now; `AngkasaApiDirectory` stub for a future ANGKASA API), so verification doesn't care where members come from.

---

## 10. API endpoints

All under `/api`. Responses use the shape `{ data, meta? }`. Errors use `{ error: { code, message, fields? } }` with proper HTTP status codes. List endpoints are paginated (`page`, `per_page` ≤ 100) with filters as query params, and every list that the front end exports has a matching `?format=csv` streamed download.

**Public / member**
- `GET /programmes`, `GET /programmes/{slug}` (only `dibuka` programmes; includes package availability)
- `GET /referrals/{code}` → `{ valid, coop_name }` (records a click, rate-limited)
- `POST /members/verify` → `{ otp_sent_to: { email_masked, phone_masked } }`
- `POST /members/verify/otp` → `{ token, member }`
- `GET /me`, `PATCH /me` (receipt email, phone, consent), `GET /me/bookings`, `GET /me/saved-names`
- `POST /bookings` (member token): `{ programme_slug, package_type, quantity, participants[], payment_method, referral_code?, wakalah_accepted: true }` → `{ ref, payment_url | qr, expires_at }`
- `GET /bookings/{ref}/payment-result`, `POST /bookings/{ref}/retry-payment`
- `GET /status/{ref}-{token}` → timeline, participants, animal(s), media (signed URLs), reviewed reports, certificate URLs
- `POST /status/lookup` (ref + membership_no → sends OTP), `POST /status/lookup/otp` → status URL
- `GET /certificates/{ref}/{position}` → PDF (stored in Spaces after first generation)
- `POST /agent-applications` (multipart documents), `GET /agent-applications/{id}/status` (with the application token)

**Agent** (`/agen/*`, active agents)
- `summary`: sales, rate, earned, unpaid, next payout, funnel (clicks, verifications started with the code, paid bookings)
- `links`: all-programmes link + one per open programme, QR as SVG/PNG
- `transactions`: date, ref, programme, amount, status, commission — **no personal data**
- `payouts`, `payouts/{id}/statement`
- `profile` (GET, plus PATCH for contact fields; bank change creates a request for admin approval)

**Penganjur** (`/penganjur/*`)
- `summary`: collections, members participating, by source, by koperasi, action list
- `programmes` CRUD + `publish`/`close`; `packages`
- `animals` list, create, `PATCH {tag}/status`, `GET {tag}/lafaz` (PDF/HTML sheet)
- `bookings` list and detail, `resend-email`, `refund`
- `members` (participating members; respects consent for export)
- `agents/performance` (read-only)
- `payouts` (generate for a period, `record-payment`, `mark-all-paid`, statements)
- `implementers` (invite, assign)
- `reports` (list, `review`)

**Admin** (`/admin/*`)
- `summary`, including verification results and system health (DB, queue depth, last import, gateway mode)
- `members` (search by membership_no, name, or IC — the IC is searched by hash)
- `members/imports` (preview, create, list, show errors)
- `verifications` (log + CSV)
- `agent-applications` (list, show, documents via signed URLs, `approve {code, rate_bp?}`, `reject {reason}`)
- `agents` (list, show, `suspend`, `reactivate`, `rate`)
- `commission-settings`
- `transactions` (all payments, filters, CSV)
- `users` (invite, deactivate, reset), `roles` (read-only matrix)
- `settings` (grouped; sensitive keys need confirmation)
- `audit-logs` (search)

**Pelaksana** (`/pelaksana/*`)
- `animals` (assigned programmes; filter by status/day)
- `animals/{tag}` (participant names for lafaz)
- `PATCH animals/{tag}/status` (`disembelih`, `diagihkan` only; forward-only transitions)
- `media/upload-url`, multipart endpoints, `media/{id}/complete`
- `reports`: POST with `client_uuid` for idempotent offline retries; photos uploaded the same way as media

**Webhooks**
- `POST /webhooks/payments/{gateway}`

---

## 11. Scheduled jobs

| Job | Schedule |
|---|---|
| Expire unpaid bookings and release held quota | every 5 minutes |
| Reconcile pending payments with the gateway | every 10 minutes |
| Close programmes past `closes_at` | hourly |
| Generate monthly commission payouts (draft) | 1st of the month, 01:00 MYT |
| Purge expired OTPs and old verification attempts (keep 12 months) | daily |
| Database and Spaces backup verification report (check last backup time via the DO API, email the admin) | daily |

Set the app timezone to **Asia/Kuala_Lumpur**.

---

## 12. Seeders

- **Local and staging**: a `DemoSeeder` that **mirrors the front-end prototype's sample data**, with the same programmes, agents (KGS01, KKS02, KJM03 at 6%, KPK04, KPF05 suspended, two pending), test membership numbers (`AGK-100245`, `AGK-100388`, `AGK-100977` inactive), roughly 500 members and roughly 200 bookings, so the front end can switch to `VITE_API_MODE=http` and show the same screens.
- **Production**: a `ProductionSeeder` with only roles, permissions, the organiser row, default settings and one admin user (credentials from env).

---

## 13. Tests (Pest)

- **Feature tests** for every endpoint group: happy path, validation errors, authorisation failures.
- **Must-pass scenarios:**
  - verification: not found, inactive, IC mismatch, wrong OTP, lockout after 5, success
  - a non-member token cannot create a booking
  - price tampering in the request is ignored
  - quota is held and released on expiry
  - concurrent payments for the last shares of a cow don't over-allocate (parallel jobs with database locks)
  - webhook replay is processed once; an invalid signature is rejected
  - commission is created only on paid bookings, uses the special rate when set, and is reversed on refund
  - a suspended agent's code is not credited
  - **agent responses contain no personal data** (assert on the JSON keys)
  - implementer responses contain participant names but no membership or contact data
  - status links: a wrong token returns 404; unreviewed reports are hidden
  - member list import: upsert, errors, full-import deactivation
  - audit logs are written for each audited action
- At least 80% line coverage on `app/Actions` and `app/Services`. CI runs Pint, Larastan, and Pest via GitHub Actions on every push.

---

## 14. Build order

Commit after each step.

1. **Project setup:**
   - Laravel 11, packages, Pint/Larastan/Pest, CI
   - `.env.example`, enums, settings service, audit logging trait
2. **Migrations, models, factories, `DemoSeeder`.**
3. **Auth:** member verification + OTP + lockout, staff login + roles + TOTP for admin, Sanctum abilities, rate limits.
4. **Public and member API:** programmes, referrals, bookings with quota hold, `MockGateway`, webhook processing, allocation, commission creation, status endpoints, certificates.
5. **Admin API:** member list import (preview + queued import), verification log, agent applications and approvals, agents, commission settings, transactions, users, settings, audit logs.
6. **Penganjur API:** programmes, animals and status, lafaz sheet, bookings and refunds, members, agent performance, payouts and statements, implementers, report review.
7. **Agent API**, then the **Pelaksana API:** Spaces pre-signed and multipart uploads, idempotent reports.
8. **Emails, scheduled jobs, PDFs.**
9. **Docs and deployment:**
   - Scribe API docs, `docs/backend-notes.md`
   - `docs/deploy-digitalocean.md` (Droplet, Managed MySQL over VPC with SSL, Spaces + CDN + CORS, Supervisor, cron, backups, go-live checklist)
10. **Final check:**
    - The full test suite passes.
    - Run the front end against the API with `VITE_API_MODE=http` and walk through every demo script from the front-end prompt.
    - Fix any contract mismatch and list it in `docs/backend-notes.md`.

---

## 15. Out of scope for this phase

- real ToyyibPay/Billplz credentials and a live account (stubs only, chosen later)
- SMS OTP
- a live ANGKASA API (interface stub only)
- automated bank payouts for commission (recorded manually)
- instalments, domestic programmes, multiple organisers, non-member bookings

## 16. Definition of done

- `php artisan test` passes; Pint and Larastan are clean; CI is green.
- Every endpoint in the front end's `docs/api-contract.md` is implemented. Any difference is documented.
- With `DemoSeeder` and `MockGateway`, the front end in `http` mode completes every demo script end to end.
- No personal data leaks to agents or implementers (proven by tests).
- Money is integer sen everywhere. Payment confirmation happens only through verified webhooks or reconciliation.
- The deployment guide lets someone provision Droplet + Managed MySQL + Spaces in SGP1 from scratch and go live.
