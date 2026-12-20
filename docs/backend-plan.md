# Backend implementation plan (Laravel API)

Status: **plan, not started.** `backend/` holds only a README. Date: 2026-12-19.

This plan is for people to review. It merges the two earlier briefs and brings them up to date with everything built in the front end since:

- `docs/prompts/korban-kasih-backend-prompt.md`: the original full specification, written for the ANGKASA membership edition;
- `docs/prompts/qurban-qaseh-public-backend-convert.md`: the changes for the Public edition.

**The target is `docs/api-contract.md`.** Where this plan, the briefs and the contract disagree, the contract wins. The reference behaviour for every endpoint is the mock in `frontend/src/api/mock/*.ts`: each function carries its `METHOD /api/path` comment and enforces the same rules. Any difference goes in `docs/backend-notes.md`.

An AI agent building from this plan should also read `docs/prompts/qurban-qaseh-backend-addendum.md`.

---

## 1. Scope

**In scope:** every endpoint in `docs/api-contract.md` (106 functions), the emails, PDFs, scheduled jobs, seeders and tests that support them, and deployment on DigitalOcean.

**Out of scope for this phase** (unchanged from the original brief):
- live ToyyibPay or Billplz credentials (the gateway stays behind an interface; `MockGateway` is complete);
- SMS OTP;
- automated bank payouts (recorded manually);
- instalments, domestic programmes and multiple organisers.

**Never build:** ANGKASA, membership numbers, member verification, IC numbers. `grep -ri "angkasa\|membership\|keahlian"` over `app database routes lang resources tests` must return nothing.

### What changed since the briefs

The briefs predate these features. Each one is in the contract, and this plan places it in a phase.

| Feature | Contract | Phase |
| --- | --- | --- |
| Organisation profile (CCG), closing kit, Home "Bukti" content | §3.3 `content.*`, §3.7, §3.8 | 8 |
| Branding settings with a WCAG contrast check | §3.9 `settings.updateSettings` | 8 |
| Programme content: cover, highlights, gallery, partner note | §3.8 `saveProgramme` | 2 |
| Packages offered (only priced packages; no dropping a package with bookings) | §3.3 note, §3.8 | 2 |
| Uploads for staff, ejen and unauthenticated applicants | §3.8 `uploads.*` | 8 |
| Ejen landing page `/e/{code}`: public page, editing, review queue, flags, take-down | §3.3, §3.6, §3.7, §3.9 | 5 |
| Application carries the page; approve publishes it, reject marks it | §3.6, §3.9 | 5 |
| Link previews: the Vercel function `frontend/api/e.ts` calls `GET /agents/{code}/page` | §3.3 | 5, 10 |
| Lowest free share number on allocation; retired tags | §3.4 rules, §3.8 | 3 |
| Agihan nama: move, swap, merge a booking, empty, delete; "Agihan dikemas kini" email | §3.8 | 6 |

---

## 2. Stack

| Part | Choice |
| --- | --- |
| Framework | Laravel, latest stable release at kick-off (the brief said 11), PHP 8.3+ |
| Database | MySQL 8 (DigitalOcean Managed MySQL) |
| Auth | Sanctum bearer tokens with abilities per role; TOTP 2FA required for `admin` and optional for `penganjur` |
| Roles | `spatie/laravel-permission` |
| Queues and scheduler | Database queue driver to start (Redis later); Laravel Scheduler; Supervisor on the Droplet |
| Mail | Laravel Mail over SMTP (Brevo, Mailgun or SES; chosen by env) |
| Files | DigitalOcean Spaces through `league/flysystem-aws-s3-v3`, with the CDN |
| PDFs | `barryvdh/laravel-dompdf` (certificates and payout statements) |
| CSV | Streamed responses (`maatwebsite/excel` only if needed; there are no imports) |
| Images | `intervention/image` for resizing; an SVG sanitiser (`enshrined/svg-sanitize`) for SVG logos |
| Video | `ffmpeg` on the Droplet for thumbnails and poster frames |
| Quality | Pest, Pint, Larastan level 6, Scribe for API docs, GitHub Actions CI |
| Errors | Sentry (DSN from env) |

**Code conventions:** API Resources for every response, Form Requests for every input, Policies for access, Actions for business logic (thin controllers), string-backed Enums for every status, and transactions with row locks wherever money, quota or allocation changes. Money is integer sen. Rates are accepted and returned as percent, and may be stored as basis points. The timezone is `Asia/Kuala_Lumpur`.

**Response shape:** `{ data, meta? }` and `{ error: { code, message, fields? } }`, with snake_case on the wire (contract §1–2). Error messages are in Bahasa Melayu, except English for `/pelaksana/*`.

---

## 3. Data model

Every table has `id`, `created_at` and `updated_at`, foreign keys and indexes. Money is unsigned integer sen.

### 3.1 People and access

| Table | Columns (main) | Notes |
| --- | --- | --- |
| `users` | name, email (unique), password, role, agent_id?, implementer_id?, is_active, totp_secret (encrypted)?, last_login_at | Staff, ejen and Pelaksana logins |
| `customers` | email (unique, lower-case), name, phone (`+60…`), marketing_consent, first_booking_at, last_booking_at | Upserted by `POST /bookings` |
| `customer_saved_names` | customer_id, name | From paid bookings ("Pilih daripada nama lama") |
| `otp_codes` | purpose (`customer_login`, `status_lookup`, `admin_confirm`), subject, code_hash, attempts, expires_at, consumed_at, ip, booking_ref? | 10 minutes, 5 tries, then a 15-minute lockout |
| `audit_logs` | actor_id, actor_role, action, subject_type, subject_id, before (json), after (json), ip | Every staff, ejen and Pelaksana write |

### 3.2 Organiser, settings and content

| Table | Columns (main) | Notes |
| --- | --- | --- |
| `settings` | key, value (json), group | Groups: `payment`, `commission`, `organiser`, `contact`, `platform`, `branding`. Cached. `branding` = preset, primary/accent/secondary colours, platform logo (light and dark), organisation logo |
| `organisation_profiles` | document (json), updated_by | One row. Shape is `OrganisationProfile` (`frontend/src/api/types.ts`). The public view is filtered on read (contract §3.3) |
| `closing_kits` | document (json), updated_by | One row. Shape is `ClosingKit` |
| `uploads` | disk, path, url, purpose, mime, size_bytes, owner_type, owner_id, visibility (`public`/`private`), application_id?, referenced_at? | Every uploaded image or document, so unused applicant files can be purged |

The profile and the kit are edited as whole documents, so JSON columns are simpler and safer than normalising about ten nested lists. Validate each nested item in the Form Request.

### 3.3 Programmes, animals and bookings

| Table | Columns (main) | Notes |
| --- | --- | --- |
| `implementers` | name, country, contact_name, contact_email, contact_phone | |
| `programme_implementer` | programme_id, implementer_id | |
| `programmes` | slug (unique), title, country, region, description, cover_url, cover_label, highlights (json), gallery (json), partner_note, implementer_id, season, slaughter_start, slaughter_end, opens_at, closes_at, cattle_quota, goat_quota, tag_prefix, local_cost_per_cow?, local_currency?, status, seo_title, seo_description | |
| `packages` | programme_id, type, price_sen, quota_units, sold_units, held_units | **Only offered packages exist.** Unique (programme_id, type) |
| `animals` | programme_id, tag, type, shares_filled, status, implementer_id, local_cost?, slaughter_day | Unique (programme_id, tag) |
| `retired_tags` | programme_id, tag | Tags of deleted animals; `next tag = highest of animals ∪ retired + 1` |
| `bookings` | ref (unique), status_token (unique), customer_id, programme_id, package_id, package_type, quantity, amount_sen, agent_id?, agent_code?, source, payment_method, status, payer_name, payer_email, payer_phone, marketing_consent, wakalah_accepted_at, expires_at, paid_at, refunded_at?, refund_reason? | `ref` = `KK{yy}-{seq4}` |
| `booking_participants` | booking_id, position, name, animal_id?, share_no? | **Unique (animal_id, share_no)**: the database refuses duplicate shares |
| `payments` | booking_id, gateway, gateway_bill_id, gateway_ref (unique)?, method, bank_name?, amount_sen, status, raw_payload (json), paid_at? | |
| `webhook_events` | gateway, event_id (unique), payload, signature_valid, processed_at?, error? | Idempotency |
| `status_events` | subject_type (`booking`/`animal`), subject_id, status, note?, actor (text), created_at | Includes `agihan_dikemas_kini` |
| `media_items` | animal_id, type, path, mime, size_bytes, duration_s?, label, uploaded_by, status, captured_at | |
| `distribution_reports` | programme_id, client_uuid (unique), location, report_date, est_families, meat_packs, submitted_by, queued_offline, reviewed_by?, reviewed_at? | Plus `distribution_report_animals` and `distribution_report_photos` |

### 3.4 Ejen, pages and commission

| Table | Columns (main) | Notes |
| --- | --- | --- |
| `agents` | code (unique), org_type, org_name, registration_no, id_number? (encrypted MyKad, individuals), id_number_hash? (HMAC, one account per MyKad), state, est_members, contact_name, contact_position, contact_phone, contact_email, bank_name, bank_account (encrypted), bank_account_holder, status, special_rate_bp?, approved_by?, approved_at?, rejection_reason?, suspended_reason? | `org_type`: individu, yayasan, koperasi, ngo, persatuan, qariah_masjid, lain_lain. For individuals `registration_no` holds the masked MyKad |
| `agent_documents` | agent_id, type (`registration_cert`/`bank_statement`/`authority_letter`; organisations also `ic_copy` of the person in charge; individuals `ic_copy`/`selfie_ic`/`bank_statement`), upload_id, status | |
| `agent_bank_change_requests` | agent_id, bank_name, bank_account (encrypted), status, reviewed_by? | |
| `agent_pages` | agent_id (unique), status, published (json)?, draft (json)?, review_note?, submitted_at?, published_at?, reviewed_by? | `AgentPage` and `AgentPageContent` shapes. Status: `draf`, `menunggu_semakan`, `diterbitkan`, `ditolak`, `diturunkan` |
| `referral_links` | agent_id, programme_id? | One "all programmes" link plus one per open programme |
| `referral_clicks` | agent_id, programme_id?, ip_hash, ua_hash, created_at | No personal data |
| `commissions` | booking_id (unique), agent_id, base_sen, rate_bp, amount_sen, status, payout_id?, earned_at | |
| `commission_payouts` | ref (`BK-{yyyy}-{seq3}`), agent_id, period_start, period_end, amount_sen, booking_count, status, paid_at?, bank_reference?, statement_path? | |

---

## 4. Rules the front end relies on

These are the behaviours most likely to break the prototype if they are implemented differently. Each one needs a test.

1. **Ejen never receive customer data.** Agent responses carry no customer name, email, phone or participant name (assert on the JSON keys). The Pelaksana gets participant names only.
2. **Prices and quota come from the database,** never from the request. Quota is held at booking and released on expiry or failure.
3. **Payment is confirmed only by a signed webhook or the reconciliation job.** Webhooks are idempotent by `event_id`.
4. **Allocation on payment** happens in one transaction with `SELECT … FOR UPDATE` on the programme's open cows:
   - bahagian names fill the oldest `mengisi` cow up to 7, each taking the **lowest free share number** on that cow;
   - a whole cow gets a new animal;
   - a new tag is the highest number issued, including retired tags, plus 1.
5. **Packages offered:** a programme lists only its priced packages. Booking a type that isn't offered gives 422. A package with `sold + held > 0` can't be dropped.
6. **Agihan nama** follows the rules in contract §3.8:
   - Penganjur only, lembu only, same programme, until the cow is `disembelih`;
   - the names of a whole-cow booking move together;
   - one transaction per change;
   - one email per affected payer.
7. **Ejen page review:**
   - the published version stays live while a draft is reviewed;
   - a page that has been taken down is read-only for the ejen, and its public page and referral link go inactive;
   - contact details are blank unless the ejen opted in;
   - an ejen without a published page gets a generated starter page (`frontend/src/data/agentPages.ts`).
8. **Review flags** must match `pageFlags()` in `frontend/src/lib/agentPage.ts` exactly: payment wording, `RM` prices, links, phone numbers, bank-like digit runs, outside websites. Flags warn; they never block. The validation rules (`PAGE_LIMITS`, social hosts) come from the same file.
9. **Referrals:**
   - the code is locked when the booking is created;
   - a suspended agent's code is recorded as `carian_terus`;
   - `GET /agents/{code}/page` does not record a click; `GET /referrals/{code}` does.
10. **Status links and certificates** need the booking token. Distribution reports are shown only after the Penganjur reviews them.
11. **Branding** is refused unless the three colours reach WCAG 4.5:1 contrast (`frontend/src/lib/color.ts`).
12. **CSV exports** include customer email and phone only for customers with marketing consent.

**Keeping the ported rules in step.** Rules 8 and 11 are ported from TypeScript. Add `docs/fixtures/agent-page-flags.json` and `docs/fixtures/brand-contrast.json` (input → expected output), generated by a small script from the front-end functions. Then test both implementations against them, so the two can't drift apart.

---

## 5. Files and URLs (Spaces)

The original brief made every object private. The product now needs public images as well, so use two prefixes in one bucket:

| Prefix | Visibility | Contents |
| --- | --- | --- |
| `public/` | Public-read through the CDN | Logos, theme images, programme covers and galleries, profile photos, ejen logo, cover and gallery **once approved** |
| `private/` | Pre-signed GET (15 minutes) | Slaughter videos and photos, distribution report photos, agent documents, applicant uploads before approval, generated PDFs |

- **Applicant uploads** (`POST /applications/uploads`, unauthenticated):
  - rate-limited per IP, images only, 5 MB;
  - stored under `private/applications/{uuid}/`;
  - copied to `public/` when the application is approved;
  - deleted by a daily job when no application references them after 30 days.
- **Link previews:** `logo_url` and `cover_url` in the public page must be **absolute HTTPS URLs**, and JPEG, PNG or WebP for the preview image. WhatsApp ignores SVG.
- **Pelaksana media:** pre-signed PUT, multipart above 100 MB, `complete` checks the object exists with a HEAD request, then a queued thumbnail job (as in the original brief §7).
- **Spaces CORS:** the Vercel origins (PUT, GET, HEAD; expose `ETag`).

---

## 6. Emails

Queued mailables, all in Malay, with the organiser footer and the anti-scam line. Visual references are in `frontend/src/demo/EmailPreview.tsx` (`/demo/emel/*`).

| Mailable | Trigger |
| --- | --- |
| `OtpMail` | Customer login, status lookup and admin confirmation |
| `BookingReceiptMail` | Payment confirmed (receipt and private status link) |
| `AllocatedMail` | Allocation on payment (tag and share numbers) |
| `AllocationChangedMail` | **Agihan nama:** one per affected booking, old → new tag and share |
| `SlaughteredMail` | Animal → `disembelih` (video ready) |
| `DistributionReadyMail` | Report reviewed (report and certificate links) |
| `AgentApplicationReceivedMail`, `AgentApprovedMail`, `AgentRejectedMail`, `AgentSuspendedMail` | Application lifecycle |
| `AgentPageReviewedMail` | Page approved, rejected or taken down (with the note) |
| `PayoutPaidMail` | Payout recorded (statement link) |
| `StaffInviteMail`, `StaffResetMail` | User management |

Log each send attempt, without the message body.

---

## 7. Build phases

Each phase ends with its tests green, Pint and Larastan clean, a commit, and a short entry in `docs/progress.md`. Estimates are rough working days for one experienced Laravel developer. They are a guide for planning, not a quote.

| # | Phase | Main contents | Contract | Est. |
| --- | --- | --- | --- | --- |
| 0 | **Foundation** | Project, packages, CI (Pint, Larastan, Pest), `.env.example`, enums, settings service, audit trait, error renderer (`{ error }` shape, Malay messages), snake_case Resources, pagination and CSV helpers, CORS | §1–2 | 3 |
| 1 | **Auth and roles** | Staff login, TOTP for admin, Sanctum abilities, rate limits, logout; customer OTP and lockout; `/demo/login` and `/demo/reset` (staging only) | §3.1, §3.2, §3.12 | 3 |
| 2 | **Programmes and booking** | Public programmes (offered packages only, `price_from_sen`), Penganjur programme CRUD with content fields and the package-drop guard, guest booking with abuse protection (rate limits, honeypot, form-time token, optional Turnstile), customer upsert, quota hold, expiry job | §3.3, §3.4, §3.8 | 5 |
| 3 | **Payments and allocation** | `PaymentGateway` interface, `MockGateway` with its bill page and signed webhook, webhook storage and idempotent processing, reconciliation job, allocation (row locks, lowest free share, retired tags), commission creation, status events, receipt and allocation emails, payment result and retry | §3.4, §3.13 | 6 |
| 4 | **Status, customers and certificates** | Status page view (media signed URLs, reviewed reports), lookup by email or phone with OTP, resend link, Tempahan saya (`/me/*`, rebook template, saved names), certificates (JSON and optional PDF) | §3.2, §3.5 | 4 |
| 5 | **Ejen and ejen pages** | Application (multipart documents and page), applicant uploads, admin approve or reject (publishes the page, moves files to `public/`), suspension, rates, referral links and clicks, funnel, ejen portal (summary, links, transactions without personal data, payouts, profile, bank change request), `agent_pages` (public page with starter, draft, submit, withdraw, discard, review queue with flags and changed fields, take-down, restore, emails), parity fixtures for flags | §3.3, §3.6, §3.7, §3.9 | 8 |
| 6 | **Penganjur operations** | Summary, bookings (list, detail, refund, resend), customers with CSV consent rules, animals (list, create, status, lafaz), **agihan nama** (allocation view, move, swap, move-booking with swaps, empty, delete, `AllocationChangedMail`), agent performance, payouts (generate, record, mark all paid, statements PDF), implementers, report review | §3.8, §3.11 | 7 |
| 7 | **Pelaksana field app** | Assigned animals, names for lafaz, forward-only status, pre-signed and multipart media uploads, `complete` and thumbnails, idempotent reports (`client_uuid`) moving animals to `diagihkan` | §3.10 | 4 |
| 8 | **Admin, content and branding** | Admin summary and health, users, transactions with totals and CSV, commission settings, settings groups (payment confirmation code, branding contrast check), audit log search, organisation profile (public filter, totals), closing kit, uploads endpoint (purposes, SVG sanitising, size and type limits), brand-contrast parity fixtures | §3.3, §3.8, §3.9 | 5 |
| 9 | **Seeders** | `DemoSeeder` mirroring `frontend/src/data/seed.ts` (seed v9: Chad programmes without Kambing, ~180 customers, Siti, ~200 bookings, KGS01–NGO05 with their pages, two pending applications with pages, YIK02's flagged draft, profile and kit content); `ProductionSeeder` (roles, organiser, default settings, one admin from env) | — | 3 |
| 10 | **Deployment** | `docs/deploy-digitalocean.md`: Droplet (SGP1), Managed MySQL over VPC with SSL, Spaces and CDN with CORS, Supervisor, cron, backups and a restore drill, Sentry, `api.korbankasih.com`; Vercel env switch (`VITE_API_MODE=http`, `VITE_API_BASE_URL`, `VITE_SITE_URL`) | §4 | 3 |
| 11 | **End-to-end acceptance** | The front end in `http` mode against staging: all 10 demo scripts, the browser checks used for the prototype, link previews for `/e/*` (check the page source and Facebook's Sharing Debugger), contract differences recorded | all | 3 |

**Total: about 54 working days (roughly 11 weeks)** for one developer, plus review. Phases 5–8 can run in parallel with two developers once phase 3 is done.

**Order and dependencies:** 0 → 1 → 2 → 3 → (4, 5, 6, 7, 8 in any order; 6 needs 3) → 9 → 10 → 11. Seed data (phase 9) can start early as factories and grow with each phase.

---

## 8. Scheduled jobs

| Job | Schedule |
| --- | --- |
| Expire unpaid bookings and release held quota | Every 5 minutes |
| Reconcile pending payments with the gateway | Every 10 minutes |
| Close programmes past `closes_at` | Hourly |
| Draft monthly commission payouts | 1st of the month, 01:00 MYT |
| Purge expired OTPs | Daily |
| Delete the documents, MyKad and bank account of ejen applications rejected more than 90 days ago (`agents:prune-rejected`) | Daily |
| Delete unreferenced applicant uploads older than 30 days | Daily |
| Backup check (last backup time via the DigitalOcean API; email the admin) | Daily |

---

## 9. Tests

The must-pass list from the original brief still applies, minus member verification:
- price tampering ignored;
- quota held and released;
- concurrent payments don't over-allocate;
- webhook replay processed once, and a bad signature rejected;
- commission rules and refunds;
- suspended codes not credited;
- **no personal data for ejen**, names only for the Pelaksana;
- status-token 404s and unreviewed reports hidden;
- audit logs written.

Plus the Public edition tests in the conversion brief §8 (guest booking, customer upsert, OTP, status lookup, CSV consent, removed member routes return 404).

**Add for the work since then:**

| Area | Tests |
| --- | --- |
| Packages | A type that isn't offered → 422; dropping a package with bookings → 422; `price_from_sen` is the lowest offered price; `goat_quota` is 0 without Kambing |
| Allocation | After a refund, the next name takes the freed share number; the unique (animal, share) constraint holds under parallel payments; a deleted tag is never reissued |
| Agihan nama | Move, swap, move-booking (free shares, then swaps with one-name bookings; never splits another booking), empty (bahagian to the oldest cows, a whole cow to a new cow), delete (refused with names, media or a report); every action refused after `disembelih`; events, audit and one email per affected booking |
| Ejen pages | Validation keys match the front end; the starter page; opt-in contact only; the published version stays live during review; take-down makes the page and link inactive; restore; approval publishes the application's page under the approved code; rejection marks it; flags equal the fixtures |
| Uploads | Purpose and role matrix; SVG only for logos and sanitised; size limits; applicant uploads private until approval and purged after 30 days |
| Content | The public profile hides private people, partners and documents and blanks hidden representative names; branding below 4.5:1 → 422 with the colour fields; the payment settings group needs the confirmation code |
| Contract | A route test that compares `routes/api.php` with the paths listed in `docs/api-contract.md`, so a missing endpoint fails CI |

Coverage: at least 80% of lines on `app/Actions` and `app/Services`.

---

## 10. Definition of done

- Every endpoint in `docs/api-contract.md` is implemented; any difference is in `docs/backend-notes.md`.
- With `DemoSeeder` and `MockGateway`, the front end in `http` mode completes all 10 demo scripts with no front-end change.
- `/e/{code}` link previews show the ejen's name, tagline and image on staging.
- Tests, Pint and Larastan pass in CI. No personal data reaches ejen; the Pelaksana gets names only.
- The deployment guide provisions the stack in SGP1 from scratch, and a restore drill has been done once.

---

## 11. Decisions and inputs still needed

| Item | Needed by | Default until decided |
| --- | --- | --- |
| Payment gateway (ToyyibPay or Billplz) and account | Phase 3 for real payments; `MockGateway` meanwhile | `PAYMENT_GATEWAY=mock` |
| Email provider and sending domain (SPF, DKIM, DMARC) | Phase 3 | SMTP to a test inbox (e.g. Mailpit) on staging |
| CCG legal entity name, registration and licence numbers, bank, email | Phase 9 (production seed), receipts | Placeholders from `frontend/src/brand.ts` |
| Consent for names and photos in the profile PDFs (`docs/profiles/`, not in git) | Before go-live | Seed labelled placeholders only |
| Domain and DNS (`korbankasih.com`, `api.` subdomain) | Phase 10 | Staging subdomain |
| Turnstile on bookings | Phase 2 | Off unless `TURNSTILE_SECRET` is set |
| Hosting budget (Droplet size, Managed MySQL standby) | Phase 10 | 2 vCPU / 4 GB Droplet; 1 GB MySQL with standby before go-live |
| Who reviews and merges backend pull requests | Phase 0 | — |
