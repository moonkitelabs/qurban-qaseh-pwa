# Korban Kasih API contract

This is the contract between the React front end (`frontend/`) and the Laravel API (`backend/`). The backend implements it. If the backend prompt and this file disagree on a path or a field, this file wins, and the backend records the difference in `docs/backend-notes.md`.

Sources of truth in this repo:

- `frontend/src/api/http/*.ts`: every endpoint the front end calls (method, path, body).
- `frontend/src/api/types.ts`: every request and response shape, in camelCase.
- `frontend/src/api/mock/*.ts`: the reference behaviour. Each mock function has a `/** METHOD /api/path */` comment and implements the same rules the API must enforce (roles, validation, state transitions, error codes).

## 1. Conventions

| Topic | Rule |
| --- | --- |
| Base URL | `VITE_API_BASE_URL` is the API host, e.g. `https://api.korbankasih.com`. The client calls `{base}/api{path}`, so all paths below are relative to `/api`. |
| Case | JSON is **snake_case** on the wire. The front end converts to camelCase in one place (`frontend/src/api/http/client.ts`). Every field in `types.ts` maps mechanically: `registrationNo` ↔ `registration_no`, `amountSen` ↔ `amount_sen`. |
| Success | `{ "data": … }`. Lists add `"meta": { "page", "per_page", "total" }`. |
| Errors | `{ "error": { "code", "message", "fields"? } }` with a real HTTP status (table in §2). `message` is shown to users as is, so it is written in Bahasa Melayu (English for `/pelaksana/*`). |
| Money | Integer **sen** everywhere (`amount_sen: 76000` = RM 760.00). Rates are percent numbers (`5`, `6.5`). |
| Dates | ISO 8601 strings with offset. Date-only fields (`slaughter_start`, `date`) are `YYYY-MM-DD`. |
| Pagination | `page` (1-based), `per_page` (≤ 100), `sort` (`field` or `-field`), `search`, and filters as query params. Empty-string filters mean "no filter". |
| CSV | Every exported list accepts `?format=csv` with the same filters, ignores pagination, and streams `text/csv` (UTF-8, header row). Money columns are in RM with 2 decimals. |
| Auth | `Authorization: Bearer <token>` (Laravel Sanctum). Booking needs **no** token: customers book as guests. Customer tokens come from the "Tempahan saya" email OTP and last 30 days. Staff tokens come from `/auth/login`. The token's role and subject decide access, not the URL. |
| Roles | `pelanggan` (customer, subject = lower-cased email; only for Tempahan saya), `admin` (Platform Admin), `penganjur` (organiser), `agen` (agent organisation, subject = agent code), `pelaksana` (implementer, subject = implementer id). |
| Customers | A customer is identified by email (unique, stored lower-case). `POST /bookings` upserts the customer: name, phone (stored as `+60…`), marketing consent, saved participant names, first and last booking dates. |
| Privacy | Agents never receive customer names, emails, phones or participant names. Pelaksana receive participant names only. CSV exports include a customer's email and phone only when that customer gave marketing consent. |

## 2. Error codes

| Code | HTTP | When |
| --- | --- | --- |
| `VALIDATION_ERROR` | 422 | Bad input. `fields` maps snake_case field → message. |
| `OTP_INVALID` / `OTP_EXPIRED` | 422 | Wrong or expired OTP (10 minutes). |
| `LOCKED_OUT` | 429 | 5 failed OTP attempts in the window. `fields.until` = ISO time the lock lifts. |
| `UNAUTHENTICATED` | 401 | Missing or expired token. The front end clears the session. |
| `FORBIDDEN` | 403 | Wrong role, or not the owner of the resource. |
| `NOT_FOUND` | 404 | Unknown resource (or not visible to this role). |
| `QUOTA_EXCEEDED` | 409 | Package quota (sold + held) would be exceeded. |
| `PROGRAMME_CLOSED` | 409 | Programme not `dibuka` or past `closes_at`. |
| `REFERRAL_INVALID` | 422 | Typed referral code is unknown or the agent is not active. |
| `PAYMENT_EXPIRED` | 409 | Payment link or QR expired. |
| `CONFIRMATION_REQUIRED` | 403 | Sensitive settings change without a valid `confirm_code`. |
| `CONFLICT` | 409 | Illegal state change (e.g. refund after slaughter, status moving backwards). |
| `SERVER_ERROR` | 500 | Anything else. |

## 3. Endpoints

Request and response types are the names in `src/api/types.ts` (converted to snake_case). "→" is the `data` payload. `Paginated<T>` means `data: T[]` plus `meta`.

### 3.1 Staff auth

| Front-end function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `auth.staffLogin` | `POST /auth/login` | `{ email, password }` (admin also `totp` in production) | `StaffLoginResult` `{ token, role, subject_id, name }` |
| `auth.logout` | `POST /auth/logout` | none | `204` (staff and customers) |

### 3.2 Customers: Tempahan saya (public OTP, then role `pelanggan`)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `customers.requestCustomerOtp` | `POST /customers/otp` | `CustomerOtpInput` `{ email }` | `{ sent: true }`. Always 200, so it never reveals whether an email has bookings. Rate-limited. |
| `customers.verifyCustomerOtp` | `POST /customers/otp/verify` | `CustomerOtpVerifyInput` `{ email, code }` | `CustomerOtpVerifyResult` `{ token, email, name \| null }` (role `pelanggan`, 30 days) |
| `customers.listMyBookings` | `GET /me/bookings` | none | `BookingStatusView[]` (every booking with this email, all seasons, newest first) |
| `customers.getMyBooking` | `GET /me/bookings/{ref}` | none | `BookingStatusView` |
| `customers.getSavedNames` | `GET /me/saved-names` | none | `string[]` (participant names from earlier paid bookings; "Pilih daripada nama lama") |
| `customers.getRebookTemplate` | `GET /me/bookings/{ref}/rebook` | none | `{ programme_slug \| null, package_type, quantity, names[] }` (same country, current season; "Tempah semula dengan nama yang sama") |

The OTP email covers both Tempahan saya and status lookup. There is no customer password and no account page.

### 3.3 Programmes and referrals (public)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `programmes.listProgrammes` | `GET /programmes` | none | `ProgrammeCard[]` (status `dibuka` only) |
| `programmes.getProgramme` | `GET /programmes/{slug}` | none | `ProgrammeCard` (with package `sold` and `held`, `filling_animal`, `is_full`, `is_closed`) |
| `agents.checkReferral` | `GET /referrals/{code}?programme={slug}` | none | `ReferralCheck` `{ valid, code, org_name }`. Records a click. Rate-limited. |
| `agents.validateReferralCode` | `GET /referrals/{code}?validate_only=1` | none | `ReferralCheck` (no click recorded; used when a customer types a code) |
| `settings.getPublicSettings` | `GET /settings/public` | none | `PublicSettings` `{ organiser, whatsapp_number, anti_scam_text, …, branding }`. `branding` = `{ preset, colors: { primary, accent, secondary }, platform_logo_url, platform_logo_light_url, org_logo_url }`; the front end derives every shade and applies it at runtime. |
| `agentPages.getPublicAgentPage` | `GET /agents/{code}/page?programme={slug}` | none | `AgentPublicPage`. `{ active: false, code }` when the code is unknown, the agent is not `aktif`, or the page status is `diturunkan`. Otherwise `{ active: true, code, org_name, org_type, state, starter, content, programmes[{ programme: ProgrammeCard, note }], featured_slug, featured_closed }`. `content` is the **published** `AgentPageContent`; with none, a generated starter (`starter: true`, see `frontend/src/data/agentPages.ts`). Contact values are blank unless opted in (`show_whatsapp`, `show_email`); gallery items without a URL are dropped. `programmes` = chosen open programmes in order (all open ones when none chosen or all chosen have closed); an open `programme` slug is placed first and added if not chosen. Does **not** record a click: the page calls `GET /referrals/{code}?programme={slug}` once per open. Cacheable (60 s). Never returns bank, registration or contact-person data. Also called server-side by the share-card function `frontend/api/e.ts` (no auth, no CORS), so it must stay public and fast; uploaded `logo_url` and `cover_url` should be absolute HTTPS URLs so link previews can show them. |
| `content.getOrganisationProfile` | `GET /organisation/profile` | none | `OrganisationProfile`, **public view**: people with `public=false`, collaborations with `public=false` and documents with `public=false` are removed; representatives with `show_name=false` have `name` blanked and `photo_url` null. Adds `collaboration_totals: { partners, animals }` over **all** collaborations. Cacheable (60 s). |

**Packages offered.** A programme's `packages` lists **only the packages it offers**: those saved with a price. There is no fixed set. For example, in 1448H the client offers lembu only, so programmes carry `bahagian_lembu` and `seekor_lembu` and no `kambing`. Clients never assume a package type exists: the booking options, the animal filter, the quota line, the how-it-works and FAQ wording and the Penganjur "Tambah haiwan" type all follow `packages`. `goat_quota` is `0` when `kambing` is not offered. Booking a type the programme does not offer → 422 `VALIDATION_ERROR` (`package_type`). `price_from_sen` = the lowest price among the offered packages.

### 3.4 Booking and payment

| Function | Method & path | Role | Request | Response |
| --- | --- | --- | --- | --- |
| `bookings.createBooking` | `POST /bookings` | **none (guest)** | `CreateBookingInput` `{ programme_slug, package_type, quantity, participants[], payer: { name, email, email_confirmation, phone }, marketing_consent, payment_method, referral_code \| null, wakalah_accepted: true }` | `CreateBookingResult` `{ ref, token, payment_url, expires_at }` |
| `payments.getPaymentResult` | `GET /bookings/{ref}/payment-result?t={token}` | none (booking token) | none | `PaymentResult` (status, amount, method, receipt email, status path once paid) |
| `payments.retryPayment` | `POST /bookings/{ref}/retry-payment` | none (booking token) | `{ token, payment_method }` | `CreateBookingResult` |
| `payments.getGatewayBill` | `GET /gateway/mock/bills/{ref}` | **MockGateway only** (local/staging) | none | `GatewayBooking` |
| `payments.simulateGateway` | `POST /gateway/mock/bills/{ref}/simulate` | **MockGateway only** | `SimulateGatewayInput` `{ ref, outcome: berjaya \| gagal, method, bank? }` | `{ return_url }`. The mock posts a signed webhook; the browser never confirms payment. |

Rules: `payer.email` must equal `payer.email_confirmation` (case-insensitive) and is stored lower-case; `payer.phone` must be a Malaysian mobile number and is stored as `+60…`; participant names may end with `(arwah)`. Payment is full only, FPX or DuitNow QR, to the organiser. The gateway return URL is `/bayar/{ref}/keputusan?t={token}`, so a guest can see the result without a session. Quota is held when the booking is created and released on expiry or failure; the referral is locked at creation (link referral wins over a typed code; on the device, the latest agent link opened replaces any earlier one, and an invalid or suspended link clears it; a suspended agent's code is recorded as `carian_terus`); price never changes with a referral. Payment confirmation comes only from `POST /webhooks/payments/{gateway}` (signed, idempotent) or the reconciliation job. On payment: allocate shares to animals (fill the oldest `mengisi` cow to 7, each name taking the **lowest free share number** on that cow, so a gap left by a refund or move is reused; a whole cow gets a new animal; each goat is its own animal), create the commission if referred, save participant names to the customer, update the customer's last booking date, send the receipt email.

### 3.5 Status page, lookup and certificates (public, token-protected)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `status.getStatus` | `GET /status/{ref}-{token}` | none | `BookingStatusView` (`booked_by_first_name`, timeline, participants with animal and share, media with signed URLs, reviewed reports that cover the booking's animals, certificate links) |
| `status.lookupStatus` | `POST /status/lookup` | `StatusLookupInput` `{ ref, email_or_phone }` (the email or phone used for the booking; phone is normalised to `+60…`) | `{ email_masked }` (OTP sent to the booking email) |
| `status.confirmLookupOtp` | `POST /status/lookup/otp` | `{ ref, code }` | `{ status_path }` |
| `status.resendStatusLink` | `POST /status/resend-link` | `ResendStatusLinkInput` `{ ref, email }` | `{ email_masked }` (only when the email matches the booking) |
| `status.getCertificate` | `GET /certificates/{ref}/{n}?t={token}` | none | `CertificateView` (JSON with `booked_by_first_name`, rendered and printed by the front end as "Ditempah oleh …") |

**Difference from the backend prompt:** certificates are addressed as `/certificates/{ref}/{n}?t={token}` (front-end route `/sijil/{ref}/{n}?t={token}`) so a certificate cannot be opened by guessing the booking ref. The API may also offer `?format=pdf` for a stored PDF.

### 3.6 Agent application (public)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `agents.applyAsAgent` | `POST /agent-applications` | `AgentApplicationInput` `{ org_type, org_name, registration_no, state, est_members, suggested_code, contact, bank_name, bank_account, bank_account_holder, documents[], terms_accepted, page: AgentPageContent }` (multipart in production: documents as files; the prototype sends `{ type, file_name }`; page images are URLs from `POST /applications/uploads`) | `{ id, code }`. `page` is validated like `PUT /agen/page/draft` (field errors share its keys) and stored as an `AgentPage` with `status = menunggu_semakan`. |

Agents are individuals or registered organisations. `org_type` is `individu` or one of `yayasan`, `koperasi`, `ngo`, `persatuan`, `qariah_masjid`, `lain_lain`.

- **Organisations:** `registration_no` is the SSM, ROS or SKM number, or the mosque appointment letter number. `bank_account_holder` must be the organisation. Document types: `registration_cert` and `ic_copy` (the MyKad of the person in charge) are required (`Sijil pendaftaran organisasi dan salinan MyKad orang yang bertanggungjawab wajib dimuat naik`); `bank_statement` and `authority_letter` (letter of authority or meeting resolution) are optional.
- **Individuals (`individu`):** `org_name` is the full name as on the MyKad and `registration_no` is the MyKad number: 12 digits, dashes and spaces ignored, starting with a valid YYMMDD date (`No. MyKad tidak sah`). The applicant must be 18 or over by that date of birth (`Pemohon mesti berumur 18 tahun ke atas`); a two-digit year after the current one means the 1900s. The server keeps the number encrypted and returns only `••••••-••-1234` in `registration_no`, in every response. One ejen account per MyKad: a second application is refused (`No. MyKad ini sudah didaftarkan sebagai ejen`) unless the earlier one was rejected. The applicant is their own contact: `contact.name` is set to `org_name` and `contact.position` is empty (neither is required). `bank_account_holder` must be the applicant. Required documents: `ic_copy` (MyKad, front and back), `selfie_ic` (a photo of the applicant holding the MyKad) and `bank_statement`. On `PATCH /agen/profile` an individual can change phone and email only; the name stays the verified one.
- **Retention (PDPA):** 90 days after an application is rejected, the daily job `agents:prune-rejected` deletes its documents, the encrypted MyKad number, the bank account number and the unpublished page. The masked MyKad, name and rejection reason stay.

 Terms include never collecting qurban payments from the public. `suggested_code` must match `^[A-Z0-9]{4,8}$` and be unique. Status is `menunggu` until approved.

### 3.7 Agent portal (role `agen`; subject = agent code)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `agents.getAgentSummary` | `GET /agen/summary` | none | `AgentSummary` (funnel: `clicks` → `bookings_started` → `paid_bookings`) |
| `agents.listAgentLinks` | `GET /agen/links` | none | `AgentLinkView[]` (all-programmes link + one per open programme; clicks, bookings started, paid). `path` is the ejen page: `/e/{code}` and `/e/{code}/{slug}`. The older `/p/{slug}?ref={code}` and `/?ref={code}` forms stay valid for printed links. |
| `agents.listReferredTransactions` | `GET /agen/transactions` | `AgentTransactionFilters` (`status`, `programme_id`, paging) | `Paginated<AgentTransaction>`; CSV via `?format=csv`. **No personal data.** |
| `agents.listAgentPayouts` | `GET /agen/payouts` | none | `CommissionPayout[]` |
| `commissions.getPayoutStatement` | `GET /penganjur/payouts/{id}/statement` | none | `PayoutStatement`. Also allowed for the owning agent. |
| `agents.getAgentProfile` | `GET /agen/profile` | none | `Agent` (bank account masked) |
| `content.getClosingKit` | `GET /agen/closing-kit` | none | `ClosingKit` `{ intro, formula[], objections[{ id, objection, quote, answer }], partner_formula[], pdf_url, updated_at }`. Also allowed for `penganjur` (editor). |
| `agentPages.getMyAgentPage` | `GET /agen/page` | none | `MyAgentPage` `{ code, org_name, org_type, state, page: AgentPage \| null, starter: AgentPageContent }` |
| `agentPages.saveAgentPageDraft` | `PUT /agen/page/draft` | `AgentPageContent` | `MyAgentPage`. Validated (422 with `fields`: `logo_url`, `tagline`, `message`, `signatory`, `programmes`, `gallery`, `whatsapp`, `email`, `socials`; rules in `frontend/src/lib/agentPage.ts`: logo and tagline required, tagline ≤ 120, message ≤ 600, note ≤ 140, caption ≤ 80, ≤ 6 photos, ≤ 4 socials on `https://` with Facebook/Instagram/TikTok hosts checked, mobile number when WhatsApp shown). Sets `status = draf`; saving while `menunggu_semakan` takes it out of review. 403 when `diturunkan`. |
| `agentPages.submitAgentPage` | `POST /agen/page/submit` | none | `MyAgentPage`. Needs a draft; validates again; `status = menunggu_semakan`, `submitted_at`. Audited. The published version stays live. |
| `agentPages.withdrawAgentPage` | `POST /agen/page/withdraw` | none | `MyAgentPage`. `menunggu_semakan` → `draf`. |
| `agentPages.discardAgentPageDraft` | `DELETE /agen/page/draft` | none | `MyAgentPage`. Drops the draft; status back to `diterbitkan` (or `draf` when nothing is published). |
| `agents.updateAgentProfile` | `PATCH /agen/profile` | `{ contact?, bank_change_request?: { bank_name, bank_account } }` | `Agent`. A bank change creates a request for admin approval; it does not change the account. |

Suspended agents can still sign in and see history; their links stop crediting. Pending or rejected agents see only their application status.

### 3.8 Penganjur (role `penganjur`; read endpoints also allow `admin` where noted)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `penganjur.getPenganjurSummary` | `GET /penganjur/summary` | none | `PenganjurSummary` (unique customers, `new_vs_returning`, collections by source; also admin) |
| `programmes.listAllProgrammes` | `GET /penganjur/programmes` | none | `ProgrammeCard[]` (all statuses and seasons) |
| `programmes.getProgrammeById` | `GET /penganjur/programmes/{id}` | none | `Programme` |
| `programmes.saveProgramme` | `POST /penganjur/programmes` (create) / `PUT /penganjur/programmes/{id}` | `ProgrammeInput` (now also `cover_url`, `highlights[{ icon, title, text }]`, `gallery[{ id, url, caption, link_url? }]`, `partner_note`). `packages` = the offered packages only (at least one; the form drops a package with no price). A package that has bookings (`sold + held > 0`) cannot be dropped → 422 `{ packages }`; close it by setting its quota to the number booked | `Programme` (same four fields; also returned by the public programme endpoints) |
| `content.getOrganisationProfileForEdit` | `GET /penganjur/organisation/profile` | none | `OrganisationProfile` (full, including private items) |
| `content.updateOrganisationProfile` | `PUT /penganjur/organisation/profile` | `OrganisationProfile` (whole document; `collaboration_totals` ignored) | `OrganisationProfile`. 422 with `fields` (`name`, `intro`, `people`, `representatives`, `documents`). Audited. |
| `content.updateClosingKit` | `PUT /penganjur/closing-kit` | `ClosingKit` | `ClosingKit`. 422 if an objection lacks `objection` or `answer`. Audited. |
| `uploads.uploadFile` | `POST /uploads` (multipart: `file`, `purpose` = `logo` \| `profile` \| `programme` \| `proof` \| `document` \| `agent_logo` \| `agent_cover` \| `agent_gallery`) | form data | `{ url, name, size_bytes, mime }`. Roles `admin` and `penganjur`; role `agen` only for the three `agent_*` purposes. SVG also for `agent_logo`. JPEG/PNG/WebP for every purpose; SVG only for `logo` (sanitise server-side); PDF only for `document`; max 10 MB. Stored on DO Spaces; the URL is public. |
| `uploads.uploadApplicationFile` | `POST /applications/uploads` (multipart: `file`, `purpose` = `agent_logo` \| `agent_cover` \| `agent_gallery`) | form data | `{ url, name, size_bytes, mime }`. **Unauthenticated** (ejen applicants). Rate-limited per IP, images only, max 5 MB. Files stay private (signed URLs) until the application is approved; files no application references are deleted after 30 days. |
| `programmes.setProgrammeStatus` | `POST /penganjur/programmes/{id}/publish` · `/close` · `/status` | `{ status }` | `Programme` |
| `animals.listAnimals` | `GET /penganjur/animals` | `programme_id`, `status`, `search`, paging | `Paginated<AnimalRow>` |
| `animals.createAnimal` | `POST /penganjur/animals` | `{ programme_id, type, local_cost \| null }` | `Animal` (tag = programme prefix + highest number ever issued + 1; a deleted animal's tag is never reused) |
| `animals.updateAnimalStatus` | `PATCH /penganjur/animals/{tag}/status` | `{ status }` | `AnimalRow`. Forward only: `mengisi → penuh → disembelih → diagihkan`. Customers are emailed. |
| `animals.getLafaz` | `GET /penganjur/animals/{tag}/lafaz` | none | `LafazSheet` (names only) |
| `animals.getAnimalAllocation` | `GET /penganjur/animals/{tag}/allocation` | none | `AnimalAllocation` `{ animal, slots[{ booking_ref, index, share_no, name, package_type, other_tags, booking_size }], locked, targets[{ tag, status, shares_filled, free, swappable }], deletable }`. `locked` once `disembelih`/`diagihkan`. `targets` = other lembu of the same programme not yet slaughtered, oldest first; `swappable` = names from one-name bahagian bookings |
| `animals.moveParticipant` | `POST /penganjur/allocations/move` | `{ booking_ref, index, to_tag }` | `AllocationChange` `{ changed_bookings, emails_sent }`. Bahagian only (a whole-cow name → 422); takes the lowest free share on `to_tag` (full → 409) |
| `animals.swapParticipants` | `POST /penganjur/allocations/swap` | `{ a: { booking_ref, index }, b: { booking_ref, index } }` | `AllocationChange`. Two bahagian names on different cows of the same programme trade tag and share number |
| `animals.moveBookingToAnimal` | `POST /penganjur/allocations/move-booking` | `{ booking_ref, to_tag }` | `AllocationChange`. All names of the booking onto `to_tag`: free shares first, then one-name bahagian bookings on it trade places (never splits another booking). A whole cow needs an empty cow. Not enough room → 409 |
| `animals.emptyAnimal` | `POST /penganjur/animals/{tag}/empty` | none | `AllocationChange`. Every name leaves: bahagian to the oldest open cows (lowest free share), a whole-cow booking to a new cow; new cows are created when needed |
| `animals.deleteAnimal` | `DELETE /penganjur/animals/{tag}` | none | 204. Only with no names, no media and no report, and not slaughtered (409 otherwise); its tag is retired |
| `bookings.listBookings` | `GET /penganjur/bookings` | `BookingFilters` (`status`, `method`, `source`, `agent_code`, `programme_id`, `customer_id`, `search` over ref, customer name, email and phone) | `Paginated<BookingRow>` (with customer name, email, phone); CSV. Also admin. |
| `bookings.getBooking` | `GET /penganjur/bookings/{ref}` | none | `BookingDetail` (customer, events, payments, commission) |
| `bookings.refundBooking` | `POST /penganjur/bookings/{ref}/refund` | `{ reason }` | `BookingDetail`. Only `dibayar` and only before the animal is slaughtered. Releases shares and quota, sets the commission to `ditarik_balik`. |
| `bookings.resendBookingEmail` | `POST /penganjur/bookings/{ref}/resend-email` | none | `{ sent_to }` |
| `customers.listCustomers` | `GET /penganjur/customers` | `CustomerFilters` (`search` over name, email, phone; `source` = `carian_terus`, `agen` or an agent code; `consent` = `ya`/`tidak`; `season`), paging | `Paginated<CustomerRow>` `{ id, name, email, phone, marketing_consent, bookings, total_paid_sen, last_season, source, first_booking_at, last_booking_at }`; CSV (email and phone only for customers with marketing consent) |
| `agents.listAgentPerformance` | `GET /penganjur/agents/performance` | none | `AgentPerformance[]` (with `org_type`, clicks, bookings started, paid, customers) |
| `commissions.listPayouts` | `GET /penganjur/payouts` | none | `PayoutView[]` (also admin) |
| `commissions.generatePayouts` | `POST /penganjur/payouts/generate` | none | `{ created, rolled_over[] }` (last month's `terkumpul` commissions; below the minimum rolls over) |
| `commissions.recordPayout` | `POST /penganjur/payouts/{id}/record-payment` | `{ paid_at, bank_ref }` | `PayoutView` |
| `commissions.markAllPaid` | `POST /penganjur/payouts/mark-all-paid` | `{ paid_at, bank_ref_prefix }` | `{ updated }` |
| `penganjur.listImplementers` | `GET /penganjur/implementers` | none | `ImplementerView[]` |
| `penganjur.inviteImplementer` | `POST /penganjur/implementers` | `{ name, country, contact_name, contact_email, contact_phone, programme_ids[] }` | `Implementer` |
| `penganjur.assignImplementer` | `PUT /penganjur/implementers/{id}/programmes` | `{ programme_ids[] }` | `Implementer` |
| `reports.listReports` | `GET /penganjur/reports` | none | `ReportView[]` (also admin) |
| `reports.reviewReport` | `POST /penganjur/reports/{id}/review` | none | `ReportView`. Only reviewed reports are shown to customers. |

**Agihan nama (allocation changes).** Payment places names automatically; only the Penganjur can change it, and only until the cow is `disembelih` (the lafaz has been read; 409 after). Lembu only; both cows in the same programme. Names of a whole-cow (`seekor_lembu`) booking move together. Every change, in one transaction: updates `participants[].animal_tag/share_no`, recounts `shares_filled` (an unslaughtered cow is `penuh` at 7, else `mengisi`), adds a booking event `agihan_dikemas_kini` (note: "name: C-013 bhg 7 → C-012 bhg 3"), writes the audit log, and emails each affected payer once ("Agihan dikemas kini": old and new tag; template in `frontend/src/demo/EmailPreview.tsx`). The status page, certificates and the Pelaksana's lafaz list read the current allocation. The Pelaksana cannot move names.

### 3.9 Platform Admin (role `admin`)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `admin.getAdminSummary` | `GET /admin/summary` | none | `AdminSummary` (incl. `unique_customers`, `returning_customers`, collections by source and month, system health) |
| `customers.listCustomersAdmin` | `GET /admin/customers` | same as `/penganjur/customers` | `Paginated<CustomerRow>` (read-only copy) |
| `agents.listApplications` | `GET /admin/agent-applications` | none | `Agent[]` (status `menunggu`; with `org_type` and `registration_no`) |
| `agents.approveAgent` | `POST /admin/agent-applications/{id}/approve` | `ApproveAgentInput` `{ code, special_rate \| null }` | `Agent` (links active immediately, approval email sent). The application's page draft is published (`diterbitkan`) and moves to the approved code. |
| `agents.rejectAgent` | `POST /admin/agent-applications/{id}/reject` | `{ reason }` | `Agent`. The page becomes `ditolak` with the reason as its note. |
| `agents.listAgents` | `GET /admin/agents` | none | `AgentPerformance[]` (with `org_type`; the front end filters by "Jenis ejen") |
| `agents.getAgentDetail` | `GET /admin/agents/{code}` | none | `AgentDetail` (agent, performance, links, transactions, payouts) |
| `agents.suspendAgent` | `POST /admin/agents/{code}/suspend` | `{ reason }` | `Agent` (takes effect at once) |
| `agents.reactivateAgent` | `POST /admin/agents/{code}/reactivate` | none | `Agent` |
| `agents.setAgentRate` | `PATCH /admin/agents/{code}/rate` | `{ special_rate \| null }` | `Agent` (future commissions only) |
| `commissions.getCommissionSettings` | `GET /admin/commission-settings` | none | `{ default_rate, payout_schedule: "bulanan", minimum_payout_sen, special_rates[] }` (also penganjur) |
| `commissions.updateCommissionSettings` | `PUT /admin/commission-settings` | `{ default_rate?, minimum_payout_sen? }` | settings |
| `payments.listTransactions` | `GET /admin/transactions` | `TransactionFilters` (`programme_id`, `method`, `source`, `agent_code`, `status`, `from`, `to`, `search` over ref, customer name, email and gateway ref) | `Paginated<TransactionRow>` (with customer name and email) + `totals: { paid_sen, count }`; CSV |
| `admin.listUsers` | `GET /admin/users` | none | `User[]` |
| `admin.inviteUser` | `POST /admin/users` | `{ name, email, role, linked_id \| null }` | `User` |
| `admin.setUserActive` | `POST /admin/users/{id}/activate` · `/deactivate` | none | `User` |
| `admin.resetUserAccess` | `POST /admin/users/{id}/reset` | none | `{ sent_to }` |
| `agentPages.listAgentPagesForReview` | `GET /admin/agent-pages?status=` | none | `AgentPageReview[]` `{ page, org_name, org_type, state, agent_status, flags[{ field, label, reason, excerpt }], changed[] }`, newest submission first. Includes pages of pending applications (`agent_status = menunggu`); those are approved with the application. `flags` are computed on the draft (else the published version) with `pageFlags()` in `frontend/src/lib/agentPage.ts`: payment wording, prices (`RM…`), links and phone numbers in text, bank-account-like digit runs, outside websites. Flags never block. |
| `agentPages.reviewAgentPage` | `POST /admin/agent-pages/{code}/approve` · `/reject` · `/takedown` · `/restore` | `{ note }` (required for reject and takedown; shown to the ejen) | `AgentPageReview`. approve: draft → published, `diterbitkan` (422 for a pending application). reject: `ditolak`, draft kept. takedown: `diturunkan`, the public page and referral link go inactive. restore: back to `diterbitkan` (or `draf` when a draft exists). All audited. |
| `settings.getSettings` | `GET /admin/settings` | none | `Settings` (groups: `payment`, `commission`, `organiser`, `contact`, `platform`, `branding`) |
| `settings.updateSettings` | `PUT /admin/settings/{group}` | `{ values, confirm_code? }` | `Settings`. The `payment` group needs `confirm_code` (emailed to the admin; demo `123456`), else `CONFIRMATION_REQUIRED`. The `branding` group is refused with 422 unless white on `primary`, `#1C2B22` on `accent` and white on `secondary` all reach a WCAG contrast of 4.5:1 (`fields` keyed by colour); see `frontend/src/lib/color.ts`. |
| `admin.listAuditLogs` | `GET /admin/audit-logs` | `search`, `role`, paging | `Paginated<AuditLog>` |

The approval rate is sent as a percent (`special_rate: 6`). **Difference from the backend prompt** (`rate_bp`): the API may store basis points internally but accepts and returns percent.

### 3.10 Pelaksana field app (role `pelaksana`; subject = implementer id)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `animals.listFieldAnimals` | `GET /pelaksana/animals` | none | `FieldAnimal[]` (assigned programmes, current season) |
| `animals.getFieldAnimal` | `GET /pelaksana/animals/{tag}` | none | `FieldAnimalDetail` (participant **names only**, media) |
| `animals.updateFieldAnimalStatus` | `PATCH /pelaksana/animals/{tag}/status` | `{ status: disembelih \| diagihkan }` | `FieldAnimalDetail`. Forward only. |
| `media.requestUploadUrl` | `POST /pelaksana/media/upload-url` | `UploadUrlInput` `{ animal_tag, type, mime, size_bytes, captured_at, label }` | `UploadUrlResult` `{ upload_url, media_id }` (pre-signed PUT to Spaces; multipart for large video). Video ≤ 500 MB, photo ≤ 15 MB. |
| `media.completeUpload` | `POST /pelaksana/media/{id}/complete` | none | `MediaItem` |
| `media.listMyUploads` | `GET /pelaksana/media` | none | `MediaItem[]` |
| `reports.submitReport` | `POST /pelaksana/reports` | `SubmitReportInput` `{ client_uuid, programme_id, location, date, est_families, meat_packs, animal_tags[], photos[3..5], queued_offline }` | `DistributionReport`. **Idempotent by `client_uuid`** (offline retries). Moves the covered animals from `disembelih` to `diagihkan`. |
| `reports.listMyReports` | `GET /pelaksana/reports` | none | `ReportView[]` |

The field app queues media and reports in IndexedDB while offline and sends them in order when back online.

### 3.11 Exports

`exports.exportCsv(resource, filters)` calls the list endpoint with `?format=csv`:

| Resource | Path |
| --- | --- |
| `transactions` | `GET /admin/transactions?format=csv` |
| `bookings` | `GET /penganjur/bookings?format=csv` |
| `customers` | `GET /penganjur/customers?format=csv` (contact columns only with marketing consent) |
| `agent-transactions` | `GET /agen/transactions?format=csv` |

### 3.12 Demo (staging only; disabled in production)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `demo.demoLogin` | `POST /demo/login` | `{ persona }` (`pelanggan-siti`, `admin`, `penganjur`, `agen-kgs01`, `agen-maf03`, `pelaksana-td`; `pelanggan-tetamu` just clears the session) | `StaffLoginResult` |
| `demo.resetDemo` | `POST /demo/reset` | none | `204` (re-seed) |

### 3.13 Webhooks (gateway → API, not called by the front end)

`POST /webhooks/payments/{gateway}`: signature verified, stored in `webhook_events` (unique `event_id`), processed once on the queue.

## 4. Running the front end against the API

```bash
VITE_API_MODE=http VITE_API_BASE_URL=https://api.staging.korbankasih.com npm run dev
```

Screens do not change between modes: `src/api/index.ts` picks `mockApi` or `httpApi`, and both have the same type (`type Api = typeof mockApi`), so the compiler flags any drift.
