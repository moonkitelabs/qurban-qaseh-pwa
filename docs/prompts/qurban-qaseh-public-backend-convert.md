# Public edition backend (standalone product)

This product is an **overseas qurban platform open to the general public**, separate from the ANGKASA edition. Its backend is a **Laravel API with MySQL on DigitalOcean**, built from the ANGKASA backend specification with the changes below.

- **If `backend/` is empty:** build it from `docs/prompts/korban-kasih-backend-prompt.md`, **applying every change in this document from the start**. Wherever the two disagree, this document wins.
- **If `backend/` already contains a copy of the ANGKASA backend:** convert it permanently. **Remove** the ANGKASA-specific code, migrations, tests and copy; don't hide them behind a flag.

The front-end contract is `../docs/api-contract.md` (public product). Follow it; record any difference in `docs/backend-notes.md`.

Work autonomously. Do not ask questions. Commit after each step in section 9.

---

## 1. Differences from the ANGKASA backend specification

| Area | ANGKASA spec | This product |
|---|---|---|
| Participants | Verified ANGKASA members only (membership no. + IC + OTP) | **Anyone. Guest booking** with name, email, phone; no verification |
| Customer identity | `member_accounts` linked to `angkasa_members` | **`customers`** table keyed by email |
| Past bookings | Member token | **Customer OTP by email** → customer token |
| Status lookup | Ref + membership no. | **Ref + email or phone** → OTP to the booking email |
| Agents | ANGKASA co-operatives only; ANGKASA registration no. required | **Any registered organisation:** yayasan, koperasi, NGO, persatuan, qariah masjid, lain-lain; general registration no. |
| Agent documents | SKM cert, ANGKASA proof, bank statement, board resolution | Registration cert, bank statement, letter of authority / meeting resolution |
| Admin | Member list import, verification log, membership settings | **None of these.** Customer list instead |
| Payment, quota, allocation, webhooks, commission, payouts, media uploads, reports, audit, PDFs, DigitalOcean hosting | — | **Unchanged** |

---

## 2. Remove or never build

- Tables: `angkasa_members`, `member_list_imports`, `member_accounts`, `member_saved_names`, `verification_attempts`
- `MemberDirectory`, `ImportedListDirectory`, `AngkasaApiDirectory`, `ImportAngkasaMembers` and member verification actions
- Routes: `/members/verify*`, the member `/me`, `/admin/members*`, `/admin/verifications`, membership settings
- The maatwebsite/excel **import** usage (keep the package if it's used for CSV exports)
- Membership settings keys: `member_no_regex`, `ic_required`, lockout keys for membership
- All ANGKASA wording in emails, PDFs, translations, seeders and docs
- Tests for the removed features

When done, `grep -ri "angkasa\|membership\|keahlian" app database routes lang resources tests docs` returns nothing.

---

## 3. Data model changes

Compared with the ANGKASA schema:

- **`customers`:**
  - id, email (unique, lower-cased), name, phone (normalised +60), marketing_consent
  - first_booking_at, last_booking_at, timestamps
- **`customer_saved_names`:** id, customer_id, name.
- **`bookings`:**
  - `customer_id` (FK, required)
  - payer_name, payer_email, payer_phone
  - no member or membership columns
- **`agents`:**
  - `org_type` enum (`yayasan`, `koperasi`, `ngo`, `persatuan`, `qariah_masjid`, `lain_lain`)
  - `org_name`, `registration_no` (required)
  - **no `angkasa_registration_no`**
  - `community_size`, plus the existing contact, bank, status, rate and approval fields
- **`agent_documents.type`:** `registration_cert`, `bank_statement`, `authority_letter`.
- **`otp_codes.purpose`:** `customer_login`, `status_lookup`, `admin_confirm`.
- IC numbers are no longer collected anywhere. Remove IC encryption and hashing code.

---

## 4. Guest booking

- `POST /api/bookings` (**no auth**):

```
{ programme_slug, package_type, quantity, participants[],
  payer: { name, email, email_confirmation, phone },
  payment_method: "fpx" | "duitnow_qr",
  referral_code?, wakalah_accepted: true, marketing_consent?, website?: "" }
```

- Validate that the email matches `email_confirmation`, a Malaysian phone format, and participants (one per share, max 120 characters).
- **Abuse protection, since there's no login:**
  - rate limit of 10 per hour per IP and per email
  - honeypot field `website` must be empty
  - minimum form-fill time (signed `form_started_at` token issued by `GET /api/bookings/form-token`, at least 8 seconds)
  - optional **Cloudflare Turnstile** verification when `TURNSTILE_SECRET` is set
- **Upsert the `Customer` by email** (update name, phone and consent; set first/last booking dates), then create the booking with `customer_id`.
- Everything after this is unchanged from the ANGKASA spec: quota hold, gateway bill, 48-hour expiry, webhook-only confirmation, allocation with row locks, commission, status events, queued emails.

---

## 5. Customers and status

- **Customer login (for "Tempahan saya"):**
  - `POST /api/customers/otp {email}` always returns 200, and sends a 6-digit OTP only if the email has bookings
  - `POST /api/customers/otp/verify {email, code}` → Sanctum token with the `customer` ability (7 days)
  - OTP is hashed, valid 10 minutes, with 5 tries, then a 15-minute lockout per email and per IP
- `GET /api/me/bookings` and `GET /api/me/saved-names` (customer token).
- **Status lookup:**
  - `POST /api/status/lookup {ref, email_or_phone}`: if it matches the booking's payer email or phone, send an OTP to the payer email (always respond 200)
  - `POST /api/status/lookup/otp {ref, code}` → `{ status_url }`
  - `POST /api/status/resend-link {ref, email}` (always 200)
- `GET /api/status/{ref}-{token}`: unchanged, with no membership fields.
- **Certificates:** "Ditempah oleh [payer first name]".
- **Emails:** neutral public wording. The OTP mail serves both "Tempahan saya" and status lookup.

---

## 6. Agents

- `POST /api/agent-applications` with `org_type`, `org_name`, `registration_no`, state, community_size, contact person, bank details and the three documents (multipart to Spaces).
- **Admin approval:** set the code and rate. There's no ANGKASA check.
- Agent lists and filters by `org_type` in Admin and Penganjur.
- **Agent funnel:** clicks → bookings started (bookings created with their code) → paid.
- **Privacy (tested):** agent responses never include customer names, emails, phones or participant names.

---

## 7. Admin and Penganjur

- `GET /api/penganjur/customers` and `GET /api/admin/customers` (read-only in Admin):
  - name, email, phone, bookings count, total paid, last season, source
  - search, filters and `?format=csv`
  - CSV contact columns only for customers with marketing consent, unless an admin passes `include_all=1` (audited)
- **`/penganjur/summary`:** `customers_new`, `customers_returning` for the season; collections by source. No koperasi breakdown.
- **`/admin/summary`:** `unique_customers` instead of verification KPIs.
- Remove the membership settings group. Payment, commission, platform and audit settings stay.

---

## 8. Seeders and tests

- **`DemoSeeder`** matches the public front-end seed:
  - the same programmes, animals and implementers
  - about 180 customers including `siti.aminah@gmail.com` (2 past bookings, one in 1447H)
  - agents KGS01 (koperasi), YIK02 (yayasan), MAF03 (qariah masjid, 6%), PPM04 (persatuan) and NGO05 (NGO, suspended), plus two pending applications
  - about 200 bookings with the same mix
- **`ProductionSeeder`:** roles, organiser row, default settings, one admin from env.
- **Tests (Pest):**
  - keep every shared test: payments, webhooks and idempotency, allocation under concurrency, commission and refunds, suspension, media uploads, reports, audit, the agent privacy assertions
  - **add:**
    - guest booking happy path; email mismatch; honeypot or too-fast rejection; rate limit; Turnstile when enabled
    - customer upsert (two bookings → one customer)
    - customer OTP always 200 and lockout
    - `/me/bookings` with a customer token
    - status lookup by phone and by email, and a wrong contact rejected
    - agent application with `org_type=qariah_masjid`
    - customer CSV consent rules
    - **removed member routes return 404**

---

## 9. Steps

Commit after each.

1. **Set up or clean up:** remove the ANGKASA code, migrations (squash into fresh migrations if the project has never been deployed) and tests, or skip ANGKASA parts if building fresh.
2. Customers, the bookings model change, guest booking with abuse protection.
3. Customer OTP, `/me/*`, status lookup and resend, certificate and email wording.
4. Agents by organisation type, documents, approval, filters, funnel.
5. Admin and Penganjur customer endpoints and summary changes; settings cleanup.
6. Seeders and the full test suite; Pint and Larastan clean; CI green.
7. **Deployment (`docs/deploy-digitalocean.md`), as its own product:**
   - its own Droplet (or its own Nginx site and queue worker if sharing), **its own Managed MySQL database**, **its own Spaces bucket**, all in SGP1
   - domain `api.<public-domain>`
   - CORS allowing the Vercel front-end domain(s), including Vercel preview URLs if wanted (`*.vercel.app` from env)
   - `.env.example` updated (no membership keys; Turnstile keys added)
8. **Final check:**
   - point the Vercel front end at the API (`VITE_API_MODE=http`) and run every public demo script
   - the `grep` in section 2 returns nothing
   - record any contract differences in `docs/backend-notes.md`
   - update `CLAUDE.md` and `docs/progress.md` to describe this product only

## 10. Definition of done

- No ANGKASA code, tables, routes or wording remain.
- Guests can book and pay with no account. Customers retrieve bookings and status by email or phone with an OTP.
- Agents can be any registered organisation type. Commission, payouts, suspension and privacy work and are tested.
- Tests, Pint and Larastan pass. The API is deployable on DigitalOcean as a standalone product serving the Vercel front end.
