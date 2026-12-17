# Korban Kasih API contract

This is the contract between the React front end (`frontend/`) and the Laravel API (`backend/`). The backend implements it. If the backend prompt and this file disagree on a path or a field, this file wins, and the backend records the difference in `docs/backend-notes.md`.

Sources of truth in this repo:

- `src/api/http/index.ts`: every endpoint the front end calls (method, path, body).
- `src/api/types.ts`: every request and response shape, in camelCase.
- `src/api/mock/*.ts`: the reference behaviour. Each mock function has a `/** METHOD /api/path */` comment and implements the same rules the API must enforce (roles, validation, state transitions, error codes).

## 1. Conventions

| Topic | Rule |
| --- | --- |
| Base URL | `VITE_API_BASE_URL` is the API host, e.g. `https://api.korbankasih.com`. The client calls `{base}/api{path}`, so all paths below are relative to `/api`. |
| Case | JSON is **snake_case** on the wire. The front end converts to camelCase in one place (`src/api/http/client.ts`). Every field in `types.ts` maps mechanically: `membershipNo` ↔ `membership_no`, `amountSen` ↔ `amount_sen`. |
| Success | `{ "data": … }`. Lists add `"meta": { "page", "per_page", "total" }`. |
| Errors | `{ "error": { "code", "message", "fields"? } }` with a real HTTP status (table in §2). `message` is shown to users as is, so it is written in Bahasa Melayu (English for `/pelaksana/*`). |
| Money | Integer **sen** everywhere (`amount_sen: 76000` = RM 760.00). Rates are percent numbers (`5`, `6.5`). |
| Dates | ISO 8601 strings with offset. Date-only fields (`slaughter_start`, `date`) are `YYYY-MM-DD`. |
| Pagination | `page` (1-based), `per_page` (≤ 100), `sort` (`field` or `-field`), `search`, and filters as query params. Empty-string filters mean "no filter". |
| CSV | Every exported list accepts `?format=csv` with the same filters, ignores pagination, and streams `text/csv` (UTF-8, header row). Money columns are in RM with 2 decimals. |
| Auth | `Authorization: Bearer <token>` (Laravel Sanctum). Member tokens come from OTP confirmation and last 30 days. Staff tokens come from `/auth/login`. The token's role and subject decide access, not the URL. |
| Roles | `ahli` (verified member), `admin` (Platform Admin), `penganjur` (organiser), `agen` (agent co-operative, subject = agent code), `pelaksana` (implementer, subject = implementer id). |
| Privacy | Agents never receive member names, membership numbers, IC or contacts. Pelaksana receive participant names only. IC is never returned unmasked. |

## 2. Error codes

| Code | HTTP | When |
| --- | --- | --- |
| `VALIDATION_ERROR` | 422 | Bad input. `fields` maps snake_case field → message. |
| `MEMBER_NOT_FOUND` | 404 | Membership number not in the ANGKASA list. |
| `MEMBER_INACTIVE` | 404 | Member exists but status is `tidak_aktif`. |
| `IC_MISMATCH` | 422 | IC does not match. `fields.remaining` = attempts left before lockout. |
| `OTP_INVALID` / `OTP_EXPIRED` | 422 | Wrong or expired OTP (10 minutes). |
| `LOCKED_OUT` | 429 | 5 failed attempts in the window. `fields.until` = ISO time the lock lifts. |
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

### 3.1 Auth and member verification (public)

| Front-end function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `auth.verifyMember` | `POST /members/verify` | `VerifyMemberInput` `{ membership_no, ic, source? }` (`source` = agent code when the visitor came from a referral, logged with the attempt) | `VerifyMemberResult` `{ otp_sent_to: { email_masked, phone_masked } }` |
| `auth.resendOtp` | `POST /members/verify/resend` | `{ membership_no }` | `VerifyMemberResult` |
| `auth.confirmOtp` | `POST /members/verify/otp` | `ConfirmOtpInput` `{ membership_no, code }` | `ConfirmOtpResult` `{ token, member: MemberProfile, is_new_account }` |
| `auth.staffLogin` | `POST /auth/login` | `{ email, password }` (admin also `totp` in production) | `StaffLoginResult` `{ token, role, subject_id, name }` |
| `auth.logout` | `POST /auth/logout` | none | `204` |

Rules: membership number format from settings (`AGK-` + 6 digits for now); IC required; every attempt is logged to `verification_attempts` with its result and source; lockout after 5 failures in 15 minutes.

### 3.2 Member (role `ahli`)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `members.getMe` | `GET /me` | none | `MemberProfile` |
| `members.updateMe` | `PATCH /me` | `UpdateMeInput` (receipt email, phone, marketing consent) | `MemberProfile` |
| `members.listMyBookings` | `GET /me/bookings` | none | `BookingStatusView[]` (all seasons, newest first) |
| `members.getMyBooking` | `GET /me/bookings/{ref}` | none | `BookingStatusView` |
| `members.getSavedNames` | `GET /me/saved-names` | none | `string[]` (participant names from earlier paid bookings) |
| `members.getRebookTemplate` | `GET /me/bookings/{ref}/rebook` | none | `{ programme_slug \| null, package_type, quantity, names[] }` (same country, current season) |

### 3.3 Programmes and referrals (public)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `programmes.listProgrammes` | `GET /programmes` | none | `ProgrammeCard[]` (status `dibuka` only) |
| `programmes.getProgramme` | `GET /programmes/{slug}` | none | `ProgrammeCard` (with package `sold` and `held`, `filling_animal`, `is_full`, `is_closed`) |
| `agents.checkReferral` | `GET /referrals/{code}?programme={slug}` | none | `ReferralCheck` `{ valid, code, org_name }`. Records a click. Rate-limited. |
| `agents.validateReferralCode` | `GET /referrals/{code}?validate_only=1` | none | `ReferralCheck` (no click recorded; used when a member types a code) |
| `settings.getPublicSettings` | `GET /settings/public` | none | `PublicSettings` `{ organiser, whatsapp_number, anti_scam_text, … }` |

### 3.4 Booking and payment

| Function | Method & path | Role | Request | Response |
| --- | --- | --- | --- | --- |
| `bookings.createBooking` | `POST /bookings` | ahli | `CreateBookingInput` `{ programme_slug, package_type, quantity, participants[], payment_method, referral_code \| null, wakalah_accepted: true }` | `CreateBookingResult` `{ ref, payment_url, expires_at }` |
| `payments.getPaymentResult` | `GET /bookings/{ref}/payment-result` | ahli (owner) | none | `PaymentResult` (status, amount, method, status path once paid) |
| `payments.retryPayment` | `POST /bookings/{ref}/retry-payment` | ahli (owner) | `{ payment_method }` | `CreateBookingResult` |
| `payments.getGatewayBill` | `GET /gateway/mock/bills/{ref}` | **MockGateway only** (local/staging) | none | `GatewayBooking` |
| `payments.simulateGateway` | `POST /gateway/mock/bills/{ref}/simulate` | **MockGateway only** | `SimulateGatewayInput` `{ ref, outcome: berjaya \| gagal, method, bank? }` | `{ return_url }`. The mock posts a signed webhook; the browser never confirms payment. |

Rules: quota is held when the booking is created and released on expiry or failure; the referral is locked at creation (link referral wins over a typed code; a suspended agent's code is recorded as `carian_terus`); price never changes with a referral. Payment confirmation comes only from `POST /webhooks/payments/{gateway}` (signed, idempotent) or the reconciliation job. On payment: allocate shares to animals (fill the oldest `mengisi` cow to 7; a whole cow gets a new animal; each goat is its own animal), create the commission if referred, save participant names, send the receipt email.

### 3.5 Status page, lookup and certificates (public, token-protected)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `status.getStatus` | `GET /status/{ref}-{token}` | none | `BookingStatusView` (timeline, participants with animal and share, media with signed URLs, reviewed reports that cover the booking's animals, certificate links) |
| `status.lookupStatus` | `POST /status/lookup` | `StatusLookupInput` `{ ref, membership_no }` | `{ email_masked }` (OTP sent) |
| `status.confirmLookupOtp` | `POST /status/lookup/otp` | `{ ref, code }` | `{ status_path }` |
| `status.resendStatusLink` | `POST /status/resend-link` | `StatusLookupInput` | `{ email_masked }` |
| `status.getCertificate` | `GET /certificates/{ref}/{n}?t={token}` | none | `CertificateView` (JSON, rendered and printed by the front end) |

**Difference from the backend prompt:** certificates are addressed as `/certificates/{ref}/{n}?t={token}` (front-end route `/sijil/{ref}/{n}?t={token}`) so a certificate cannot be opened by guessing the booking ref. The API may also offer `?format=pdf` for a stored PDF.

### 3.6 Agent application (public)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `agents.applyAsAgent` | `POST /agent-applications` | `AgentApplicationInput` (multipart in production: documents as files; the prototype sends `{ type, file_name }`) | `{ id, code }` |

Only co-operatives registered under ANGKASA are eligible. `suggested_code` must match `^[A-Z0-9]{4,8}$` and be unique. Status is `menunggu` until approved.

### 3.7 Agent portal (role `agen`; subject = agent code)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `agents.getAgentSummary` | `GET /agen/summary` | none | `AgentSummary` |
| `agents.listAgentLinks` | `GET /agen/links` | none | `AgentLinkView[]` (all-programmes link + one per open programme) |
| `agents.listReferredTransactions` | `GET /agen/transactions` | `AgentTransactionFilters` (`status`, `programme_id`, paging) | `Paginated<AgentTransaction>`; CSV via `?format=csv`. **No personal data.** |
| `agents.listAgentPayouts` | `GET /agen/payouts` | none | `CommissionPayout[]` |
| `commissions.getPayoutStatement` | `GET /penganjur/payouts/{id}/statement` | none | `PayoutStatement`. Also allowed for the owning agent. |
| `agents.getAgentProfile` | `GET /agen/profile` | none | `Agent` (bank account masked) |
| `agents.updateAgentProfile` | `PATCH /agen/profile` | `{ contact?, bank_change_request?: { bank_name, bank_account } }` | `Agent`. A bank change creates a request for admin approval; it does not change the account. |

Suspended agents can still sign in and see history; their links stop crediting. Pending or rejected agents see only their application status.

### 3.8 Penganjur (role `penganjur`; read endpoints also allow `admin` where noted)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `penganjur.getPenganjurSummary` | `GET /penganjur/summary` | none | `PenganjurSummary` (also admin) |
| `programmes.listAllProgrammes` | `GET /penganjur/programmes` | none | `ProgrammeCard[]` (all statuses and seasons) |
| `programmes.getProgrammeById` | `GET /penganjur/programmes/{id}` | none | `Programme` |
| `programmes.saveProgramme` | `POST /penganjur/programmes` (create) / `PUT /penganjur/programmes/{id}` | `ProgrammeInput` | `Programme` |
| `programmes.setProgrammeStatus` | `POST /penganjur/programmes/{id}/publish` · `/close` · `/status` | `{ status }` | `Programme` |
| `animals.listAnimals` | `GET /penganjur/animals` | `programme_id`, `status`, `search`, paging | `Paginated<AnimalRow>` |
| `animals.createAnimal` | `POST /penganjur/animals` | `{ programme_id, type, local_cost \| null }` | `Animal` (tag generated from the programme prefix) |
| `animals.updateAnimalStatus` | `PATCH /penganjur/animals/{tag}/status` | `{ status }` | `AnimalRow`. Forward only: `mengisi → penuh → disembelih → diagihkan`. Members are emailed. |
| `animals.getLafaz` | `GET /penganjur/animals/{tag}/lafaz` | none | `LafazSheet` (names only) |
| `bookings.listBookings` | `GET /penganjur/bookings` | `BookingFilters` | `Paginated<BookingRow>`; CSV. Also admin. |
| `bookings.getBooking` | `GET /penganjur/bookings/{ref}` | none | `BookingDetail` (events, payments, commission) |
| `bookings.refundBooking` | `POST /penganjur/bookings/{ref}/refund` | `{ reason }` | `BookingDetail`. Only `dibayar` and only before the animal is slaughtered. Releases shares and quota, sets the commission to `ditarik_balik`. |
| `bookings.resendBookingEmail` | `POST /penganjur/bookings/{ref}/resend-email` | none | `{ sent_to }` |
| `bookings.listParticipatingMembers` | `GET /penganjur/members` | `search`, `koperasi`, paging | `Paginated<ParticipatingMember>`; CSV (respects marketing consent) |
| `agents.listAgentPerformance` | `GET /penganjur/agents/performance` | none | `AgentPerformance[]` |
| `commissions.listPayouts` | `GET /penganjur/payouts` | none | `PayoutView[]` (also admin) |
| `commissions.generatePayouts` | `POST /penganjur/payouts/generate` | none | `{ created, rolled_over[] }` (last month's `terkumpul` commissions; below the minimum rolls over) |
| `commissions.recordPayout` | `POST /penganjur/payouts/{id}/record-payment` | `{ paid_at, bank_ref }` | `PayoutView` |
| `commissions.markAllPaid` | `POST /penganjur/payouts/mark-all-paid` | `{ paid_at, bank_ref_prefix }` | `{ updated }` |
| `penganjur.listImplementers` | `GET /penganjur/implementers` | none | `ImplementerView[]` |
| `penganjur.inviteImplementer` | `POST /penganjur/implementers` | `{ name, country, contact_name, contact_email, contact_phone, programme_ids[] }` | `Implementer` |
| `penganjur.assignImplementer` | `PUT /penganjur/implementers/{id}/programmes` | `{ programme_ids[] }` | `Implementer` |
| `reports.listReports` | `GET /penganjur/reports` | none | `ReportView[]` (also admin) |
| `reports.reviewReport` | `POST /penganjur/reports/{id}/review` | none | `ReportView`. Only reviewed reports are shown to members. |

### 3.9 Platform Admin (role `admin`)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `admin.getAdminSummary` | `GET /admin/summary` | none | `AdminSummary` (incl. verification results and system health) |
| `admin.getMemberListSummary` | `GET /admin/members/summary` | none | `MemberListSummary` |
| `admin.searchMembers` | `GET /admin/members` | `search` (membership no, name, or full IC matched by hash), `status`, paging | `Paginated<MemberRecord>` (IC masked); CSV |
| `admin.previewImport` | `POST /admin/members/imports/preview` | multipart `file` (CSV/XLSX), `full_import` `0\|1` | `ImportPreview` (column mapping, first 10 rows, counts, errors) |
| `admin.confirmImport` | `POST /admin/members/imports` | same as preview | `MemberListImport`. Upsert by membership number; `full_import=1` deactivates members missing from the file. |
| `admin.listImports` | `GET /admin/members/imports` | none | `MemberListImport[]` |
| `admin.listVerifications` | `GET /admin/verifications` | `VerificationFilters` (`result`, `source`, `search`), paging | `Paginated<VerificationAttempt>` + `counts` by result + `lockouts`; CSV |
| `agents.listApplications` | `GET /admin/agent-applications` | none | `Agent[]` (status `menunggu`) |
| `agents.approveAgent` | `POST /admin/agent-applications/{id}/approve` | `ApproveAgentInput` `{ code, special_rate \| null, angkasa_checked: true }` | `Agent` (links active immediately, approval email sent) |
| `agents.rejectAgent` | `POST /admin/agent-applications/{id}/reject` | `{ reason }` | `Agent` |
| `agents.listAgents` | `GET /admin/agents` | none | `AgentPerformance[]` |
| `agents.getAgentDetail` | `GET /admin/agents/{code}` | none | `AgentDetail` (agent, performance, links, transactions, payouts) |
| `agents.suspendAgent` | `POST /admin/agents/{code}/suspend` | `{ reason }` | `Agent` (takes effect at once) |
| `agents.reactivateAgent` | `POST /admin/agents/{code}/reactivate` | none | `Agent` |
| `agents.setAgentRate` | `PATCH /admin/agents/{code}/rate` | `{ special_rate \| null }` | `Agent` (future commissions only) |
| `commissions.getCommissionSettings` | `GET /admin/commission-settings` | none | `{ default_rate, payout_schedule: "bulanan", minimum_payout_sen, special_rates[] }` (also penganjur) |
| `commissions.updateCommissionSettings` | `PUT /admin/commission-settings` | `{ default_rate?, minimum_payout_sen? }` | settings |
| `payments.listTransactions` | `GET /admin/transactions` | `TransactionFilters` (`programme_id`, `method`, `source`, `agent_code`, `status`, `from`, `to`, `membership_no`) | `Paginated<TransactionRow>` + `totals: { paid_sen, count }`; CSV |
| `admin.listUsers` | `GET /admin/users` | none | `User[]` |
| `admin.inviteUser` | `POST /admin/users` | `{ name, email, role, linked_id \| null }` | `User` |
| `admin.setUserActive` | `POST /admin/users/{id}/activate` · `/deactivate` | none | `User` |
| `admin.resetUserAccess` | `POST /admin/users/{id}/reset` | none | `{ sent_to }` |
| `settings.getSettings` | `GET /admin/settings` | none | `Settings` (groups: `membership`, `payment`, `commission`, `organiser`, `contact`, `platform`) |
| `settings.updateSettings` | `PUT /admin/settings/{group}` | `{ values, confirm_code? }` | `Settings`. The `payment` group needs `confirm_code` (emailed to the admin; demo `123456`), else `CONFIRMATION_REQUIRED`. |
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
| `verifications` | `GET /admin/verifications?format=csv` |
| `transactions` | `GET /admin/transactions?format=csv` |
| `members` | `GET /admin/members?format=csv` |
| `bookings` | `GET /penganjur/bookings?format=csv` |
| `participating-members` | `GET /penganjur/members?format=csv` |
| `agent-transactions` | `GET /agen/transactions?format=csv` |

### 3.12 Demo (staging only; disabled in production)

| Function | Method & path | Request | Response |
| --- | --- | --- | --- |
| `demo.demoLogin` | `POST /demo/login` | `{ persona }` (`ahli`, `admin`, `penganjur`, `agen-kgs01`, `agen-kjm03`, `pelaksana-kh`; `pelawat` just clears the session) | `StaffLoginResult` |
| `demo.resetDemo` | `POST /demo/reset` | none | `204` (re-seed) |

### 3.13 Webhooks (gateway → API, not called by the front end)

`POST /webhooks/payments/{gateway}`: signature verified, stored in `webhook_events` (unique `event_id`), processed once on the queue.

## 4. Running the front end against the API

```bash
VITE_API_MODE=http VITE_API_BASE_URL=https://api.staging.korbankasih.com npm run dev
```

Screens do not change between modes: `src/api/index.ts` picks `mockApi` or `httpApi`, and both have the same type (`type Api = typeof mockApi`), so the compiler flags any drift.
