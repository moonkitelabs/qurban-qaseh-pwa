# Progress

## 2026-12-21: Domain is korbankasih.my

The client chose `korbankasih.my` (requirements list, A3). It is the only domain for now; `korbankasih.com` is not used.

- **Code:** `frontend/src/brand.ts` (the domain shown in links), the default `FRONTEND_URL` in `backend/config/korban.php`, `server_name` in `backend/deploy/nginx-api.conf`, `MAIL_FROM_ADDRESS` in `backend/.env.example`, `frontend/.env.example`, and the email-sender label in Admin > Tetapan.
- **Seed v13:** the demo staff and pelaksana emails use `@korbankasih.my` (`admin@`, `operasi@`, `kewangan@`, `chad@pelaksana.`). Nothing else in the seed changed.
- **Docs:** `README.md`, `docs/api-contract.md`, `docs/backend-plan.md`, `docs/deploy-digitalocean.md` and `docs/agent-page-proposal.md`. The historical briefs in `docs/prompts/` are unchanged.
- **Checks:** backend 85 tests, Pint, Larastan, strict contract check; front end build and lint (no new warnings).

## 2026-12-21: Individuals can be ejen

The client decided (requirements list, A6) that individuals can be ejen as well as registered organisations, verified with personal documents.

- **Application (`/agen/daftar`):** "Individu" is a new ejen type.
  - Individuals give their full name as on the MyKad and their MyKad number. The number is checked: 12 digits starting with a valid date of birth.
  - They upload a copy of their MyKad, a photo of themselves holding it, and a bank statement in their own name. Name and position fields are not asked: the applicant is the contact.
  - The page editor asks for a profile photo instead of a logo.
  - Organisations are unchanged.
- **Privacy:** the full MyKad number is stored encrypted and never returned; every screen shows `••••••-••-1234`. One ejen account per MyKad, unless the earlier application was rejected.
- **Follow-up decisions from the user (same day):**
  - two photos for individuals: the selfie with MyKad is private (verification only); the profile photo is public and shows round, as a portrait, on the ejen page, the poster and in admin review;
  - organisations must also upload the MyKad of the person in charge;
  - individuals must be 18 or over, from the date of birth in the MyKad number;
  - retention: a rejected application's documents, MyKad and bank account are deleted after 90 days (new daily job `agents:prune-rejected`). The privacy notice (PDPA) now covers ejen applicants and states the periods, including 12 months after an ejen account ends (that action is not built yet).
- **Admin review:** an identity checklist for individuals (MyKad, selfie, bank statement) and a person icon. "Jenis organisasi" is now "Jenis ejen" in lists and filters.
- **Wording:** Home, the ejen terms (Kelayakan), the application intro, the ejen profile and the commission-paid email no longer say individuals cannot apply.
- **Data:** a new migration adds `agents.id_number` (encrypted), `id_number_hash`, `rejected_at` and `documents_purged_at`. Seed v12 adds a pending individual applicant, NHA08 (Nurul Huda binti Abdullah, Kedah), and a MyKad copy to each seeded organisation's documents; the rest of the seed is unchanged.
- **Docs:** `docs/api-contract.md`, `docs/backend-plan.md`, `docs/backend-notes.md`, `README.md` and `CLAUDE.md`.
- **Checks:**
  - backend: 85 tests (6 new: individuals, age, organisation MyKad, retention), Pint, Larastan, strict contract check;
  - end-to-end: 64 checks (2 new: an individual applies through the HTTP client and is listed with a masked MyKad);
  - front end: build, lint (no new warnings);
  - browser checks in mock mode: the individual application, admin review, profile photo preview, the age rule, the organisation MyKad and the privacy notice.

## 2026-12-19: Staging database in Docker

- Decision: production uses DigitalOcean Managed MySQL; staging runs MySQL 8.4 in Docker on the staging Droplet, because it holds only demo data that `DemoSeeder` rebuilds.
- New `backend/deploy/staging-mysql.compose.yaml`: bound to `127.0.0.1` only, passwords in a root-only `.env`, restarts on reboot, no backups.
- `docs/deploy-digitalocean.md`: new §2a; §2 is production only; the `.env` table and the restore drill (which now uses the restored cluster's public host from staging) match.

## 2026-12-19: Payments to other accounts

- New statement, *"Cahaya Care Global tidak bertanggungjawab ke atas sebarang bayaran yang dibuat ke akaun selain akaun rasmi penganjur"*, added to the default anti-scam text (`frontend/src/brand.ts`, `backend/config/korban.php`). It therefore shows on the final payment step (above "Bayar"), the programme page, ejen pages and every email footer. Admin can still edit it in Tetapan → Hubungan.
- Terma penggunaan: new clause "Bayaran ke akaun lain". FAQ: the payment answer says the same.
- Fixed: ejen pages showed no payment warning when the ejen published no contact (it sat inside the Hubungi section). It now always shows.
- Seed v10 (only the anti-scam text changed), so open demo browsers pick up the new text; `backend/database/seeders/demo/seed.json` re-exported. `DemoSeeder` now accepts any seed version.
- Checks: build, lint (no new warnings), backend tests; in a browser, the statement on the payment step, programme page, KGS01 page (no contacts), Terma and FAQ, and an old v9 demo store replaced.

## 2026-12-19: Backend built (phases 0–11)

The Laravel API in `backend/` implements every endpoint in `docs/api-contract.md` (113, checked in CI with `contract:status --strict`). Differences from the contract and the mock are listed phase by phase in `docs/backend-notes.md`.

- Phases 0–8: foundation, schema and auth, programmes and guest booking, payments with allocation and emails, status page and Tempahan saya, ejen and ejen pages, Penganjur operations with agihan nama, the Pelaksana field app, admin with settings, branding, content and uploads.
- Phase 9: `DemoSeeder` loads the prototype's own seed v9 (exported from `frontend/src/data/seed.ts`); `ProductionSeeder` creates the first admin and starting content, with every person in the profile private until consent.
- Phase 10: `docs/deploy-digitalocean.md` and `backend/deploy/` (Droplet, Managed MySQL, Spaces with CDN, Supervisor, cron, backups and the restore drill, Sentry, the Vercel switch).
- Phase 11: the 10 demo scripts pass end to end through the front end's HTTP client against the API (62 checks, in CI); 59 screens open in `http` mode without errors; mock and API agree on the dashboard figures.
- Fixed on the way:
  - client IPs can no longer be faked past rate limits (trusted proxies are opt-in);
  - SVG logos are sanitised;
  - applicant uploads stay private until approval;
  - report photo labels pass through unchanged.
- Checks: 79 tests (826 assertions), Pint, Larastan level 6, the ANGKASA search, the strict contract check, the end-to-end scripts.

Open (needs the client or staging):
- gateway choice and keys;
- mail provider and DNS;
- domain;
- the organiser's legal details;
- consent for profile names and photos;
- staging on DigitalOcean with the restore drill;
- `/e/*` previews on Vercel.

## 2026-12-19: Backend implementation plan

- `docs/backend-plan.md`: merges the two backend briefs with everything built since (profile and branding, uploads, packages offered, ejen pages, link previews, allocation fixes, agihan nama). It covers scope, stack, data model, 12 rules the front end relies on, Spaces public and private prefixes, emails, 12 build phases with rough estimates (about 54 working days for one developer), scheduled jobs, tests, definition of done and the decisions still needed.
- `docs/prompts/qurban-qaseh-backend-addendum.md`: the brief for an AI agent, read after the two earlier briefs; it corrects them where the product has moved on.
- `backend/README.md` and the root `CLAUDE.md` point to both.

## 2026-12-19: Agihan nama (Penganjur adjusts the allocation)

Client decisions: keep automatic placement on payment; the Penganjur adjusts it; the Pelaksana stays read-only; payers are emailed when their tag changes.

- Penganjur → Haiwan → click a tag (`/penganjur/haiwan/:tag`, `portals/penganjur/Allocation.tsx`): the 7 shares with names, booking refs, "Seekor lembu" and "Tempahan ini juga di …" markers. Actions until the cow is Disembelih: **Pindah** (to the lowest free share of another cow), **Tukar** (swap two bahagian names), **Satukan tempahan** / **Pindah seluruh tempahan** (free shares first, then one-name bookings on a full cow trade places, so no booking is split), **Kosongkan haiwan** (rejected or sick cow: names go to the oldest open cows or a new cow), **Padam haiwan** (empty, no media or report). Slaughtered cows are locked and never offered as targets.
- Every change: booking event `agihan_dikemas_kini` with old and new tag, audit log, shares recounted (Penuh at 7, else Mengisi), one email per affected payer (demo preview "Agihan dikemas kini"). Status page, certificate and lafaz list follow automatically.
- **Fixed:** after a refund, the next name took the cow's count as its share number and could duplicate an existing one. New names now take the lowest free share. Tags are the highest number issued + 1, and deleted tags are retired (`DB.retiredTags`, seed v9), so a tag is never reused.
- Mock API (`api/mock/animals.ts`), HTTP adapter and contract (§3.8 rows and the "Agihan nama" rules). Demo script 8 and README updated.
- Checks: 27 browser checks at 1440 and 375 px (merge with swap, move, swap, status page, lock after slaughter, add → delete → tag skipped, empty, no duplicate shares, Pelaksana without move actions); allocation unit tests (lowest free share, tag numbering); earlier suites rerun.

Note: the seed's past-season animal CM-004 shows 7/7 with 4 names (seed artefact, slaughtered in 1447H); not changed.

## 2026-12-19: Lembu only (packages follow the programme)

The client sells lembu only in 1448H. Kambing stays in the code; the organiser offers it again by giving the Kambing package a price.

- `frontend/src/lib/packages.ts`: `pickPackage`, `offeredTypes`, `packagesPhrase`, `animalsWord`. Screens use the programme's own `packages` and never assume a type.
- Public: the Lembu/Kambing filter (Home, /program) appears only when open programmes offer both; the quota line leaves out an animal not offered; the card's "Harga dari" caption follows the cheapest package; how-it-works (Home, ejen page) and the FAQ animal answer follow the offered packages.
- Fixed crashes: `/tempah/{slug}?pakej=kambing` (old link or rebook) and a programme without Bahagian lembu now fall back to the first offered package.
- Penganjur: Kambing price hint ("Kosongkan harga…"), "Kuota kambing" shown only when Kambing is priced (saved as 0 otherwise); "Tambah haiwan" offers Kambing only for a programme that sells it; the dashboard tile reads "Bahagian lembu dijual" when no goat is offered or sold. A package with bookings cannot be dropped (422; close it with quota = booked).
- Seed v8: Chad programmes (1447H, 1448H, Ouaddaï draft) without Kambing; former goat bookings become single shares (same PRNG sequence, so sample refs are unchanged).
- Contract: "Packages offered" note (§3.3) and the `saveProgramme` rule.
- Checks: 26 browser checks at 1440 and 375 px (lembu-only views, the fallback link, re-offering and removing Kambing, the drop guard); script 10, phase 1 and 2 suites rerun.

Note: the Chad programme highlight "Chad terkenal dengan penternakan lembu, kambing…" is editable programme content and still mentions kambing as a fact about the country.

## 2026-12-19: Halaman ejen, phase 3 (sharing and promotion)

- **Share card:** `/e/{CODE}` and `/e/{CODE}/{slug}` are rewritten (`frontend/vercel.json`) to the Vercel function `frontend/api/e.ts`. It serves `index.html` with the ejen's `<title>`, description, `og:title`, `og:description`, `og:url`, `og:image` and `twitter:card`, so WhatsApp and Facebook previews show the organisation. Data comes from the public `GET /api/agents/{code}/page` (2.5 s timeout); the CDN keeps the result for 5 minutes. In mock mode, for inactive ejen, or when the API fails, the plain `index.html` is served, so the link always works. The image is the first absolute raster URL of the cover, the featured programme cover and the logo (data: URLs and SVG are skipped, as WhatsApp ignores them).
- **Poster:** Ejen → Bahan promosi shows the logo and tagline from the **approved** page ("Dikongsi oleh"), adds a "Halaman ejen kami" WhatsApp text when there is a tagline, and "Cetak poster A4" now prints only the poster, with its colours. The page now waits for the code, links and page before showing texts (before, a text could be copied with a blank link while loading).
- **Demo script 10:** ejen edit → admin approval → poster → guest books via `/e/KGS01/chad-2027` → commission. README script 6 wording fixed.
- Checks: share-function tests (mock fallback, featured title, escaping, image choice, inactive, invalid code, API down); script 10 end to end in headless Chromium (16 checks, including print mode, the booking's +1 for KGS01 and no customer data in the ejen portal); phase 1 and 2 checks rerun; Bahan promosi at 375 px without overflow.

Open: the share card needs the real API (`VITE_API_MODE=http`) to show per-ejen data; a 1200×630 raster share image per ejen (generated from logo and cover) could follow if previews look too plain with square logos.

## 2026-12-19: Halaman ejen, phase 2 (editing and review)

- Shared rules in `frontend/src/lib/agentPage.ts`: limits, `validatePageContent` (logo and tagline required; lengths; ≤ 6 photos; social links on https with Facebook/Instagram/TikTok hosts checked; mobile number for WhatsApp), `pageFlags` (payment wording, `RM` prices, links and phone numbers in text, bank-account-like digits, outside websites), `changedKeys`, `resolveProgrammes`.
- Application: new step 3 "Halaman ejen" (`components/AgentPageEditor.tsx`) with live flags and a full preview. Images go to `POST /applications/uploads` (unauthenticated; `UploaderContext` in `components/editors.tsx`). The page is stored `menunggu_semakan`, published when the application is approved (also when Admin changes the code), and marked `ditolak` when it is rejected.
- Ejen portal → **Halaman saya** (`/agen/halaman`): edit, save draft, submit, withdraw, discard. The published version stays live during review. Taken-down pages are read-only. Starter-page ejen must upload a logo before the first submission.
- Admin → **Halaman ejen** (`/admin/halaman-ejen`), with a nav badge: tabs by status, flags, changed fields, a draft/published switch in the preview; approve, reject (note), take down (note), restore. Kelulusan ejen shows the applicant's page with a preview and flags.
- Uploads: purposes `agent_logo`, `agent_cover`, `agent_gallery`; role `agen` may upload those. `DELETE` helper added to the HTTP client.
- Seed (`SEED_VERSION` 7): monogram logos on the demo pages; YIK02 has a pending edit with three flags; PBPJ and MARB applications carry pages.
- Contract: `GET /agen/page`, `PUT`/`DELETE /agen/page/draft`, `POST /agen/page/submit` · `/withdraw`, `GET /admin/agent-pages`, `POST /admin/agent-pages/{code}/approve` · `/reject` · `/takedown` · `/restore`, `POST /applications/uploads`, `page` in `POST /agent-applications`, page effects of approve and reject.

Checks:
- Build passes with zero TypeScript errors; lint has no errors; the ANGKASA/keahlian/membership search finds nothing.
- Headless Chromium, 25 checks:
  - the ejen edits, saves and submits; the preview shows the draft and the live page is unchanged;
  - Admin sees the flags, a rejection needs a note, rejecting keeps the published version, and approving publishes;
  - takedown makes `/e/MAF03` inactive and restore brings it back;
  - the application requires a logo, the applicant page preview shows in Kelulusan ejen, and approving publishes `/e/PTM06`;
  - no overflow at 375 px and no console errors.
- The phase 1 checks still pass.

Next (phase 3): share-card meta for `/e/*` (Vercel function), promo poster with the ejen logo, demo script 10.

## 2026-12-19: Halaman ejen, phase 1 (public page and links)

Plan and decisions: `docs/agent-page-proposal.md` (client accepted every recommendation: `/e/{CODE}` links, review before publishing, opt-in WhatsApp, images and text on the platform theme, ejen choose programmes, logo and tagline required).

- New `AgentPage` / `AgentPageContent` / `AgentPublicPage` types; `DB.agentPages`; `SEED_VERSION` 6. Seed: KGS01, YIK02 and MAF03 have published pages (MAF03 shows WhatsApp); PPM04 uses the generated starter page; NGO05 is published but suspended; PBPJ and MARB have pages awaiting review.
- `/e/:code` and `/e/:code/:slug` (`portals/public/AgentPage.tsx`): hero with logo, cover, verified chip and tagline; message with signatory; the organiser trust card; programme cards with ejen notes (the linked programme first; an alert when it has closed); community photos; booking steps; opt-in contact with the anti-scam notice. An inactive code shows a notice and clears the referral.
- Attribution: opening the page calls `captureReferral` once per link (`GET /referrals/{code}` records the click); the page data itself (`GET /agents/{code}/page`) is cacheable and records nothing.
- The referral banner links back to the ejen page and is hidden on it. Pautan & QR, Bahan promosi and the QR codes now use `/e/...`; `/p/{slug}?ref=` and `/?ref=` still work.
- Demo scripts 2, 6 and 7 and the README use the new links. The booking steps moved to `portals/public/shared.tsx` (`howItWorks`) for reuse.

Checks: build passes with zero TypeScript errors; lint has no errors; the ANGKASA/keahlian/membership search finds nothing. Headless Chromium at 1440 and 375 px:
- `/e/MAF03/chad-2027` sets the referral, records exactly one click per open, and shows the note and the WhatsApp link;
- the programme page banner links back to the ejen page;
- the old `?ref=` link still replaces the referral;
- `/e/PPM04` shows the starter page;
- a closed slug shows the alert;
- `/e/ngo05` is inactive and clears the referral;
- Pautan & QR shows the `/e/` links;
- no console errors and no horizontal overflow.

Next (phase 2): "Halaman ejen" step in the application, "Halaman saya" editor with draft and published versions, Admin review queue with flags and takedown, uploads for ejen and applicants.

## 2026-12-18: Cahaya Care Global profile sync (frontend + contract)

Source: `docs/profiles/*.pdf` (company profile and Closing Kit Agent). Proposal and decisions: `docs/ccg-profile-sync-proposal.md`.

Decisions (client, 18 Dec 2026): the platform stays **Korban Kasih**, with Cahaya Care Global (CCG) as the organisation behind it; agents are labelled **Ejen** (code, roles and routes keep `agen`); 1448H has **one country, Chad**; branding and content are **admin-editable**; address is **No 11-1F**; real photos will be supplied, so every image slot is uploadable.

| Area | What changed |
| --- | --- |
| Theme | CCG preset (green `#085233`, gold `#C9A24A`, new plum `#5B2378` tokens) in `index.css`; runtime theming from `Settings.branding` (`app/theme.ts`, pre-paint script in `index.html`); WCAG 4.5:1 checks (`lib/color.ts`) in the UI and the mock API; charts, QR and logo mark read the live tokens |
| Logos | Admin → Tetapan → **Jenama**: presets, three colour pickers with contrast badges and live preview, uploads for platform logo, light logo and organisation logo. `OrgLogo` in the footer, organiser block, Home, profile and certificate. Interim CCG logo `public/org/ccg-logo.jpg` (389 px JPEG cut from the PDF) |
| Organisation profile | New `OrganisationProfile` resource; `/tentang-kami` rebuilt (visi/misi, nilai teras, kenapa kami, proses, kepimpinan, syariah, wakil, usahasama & dokumen, aktiviti, hubungi); Penganjur → **Profil organisasi** editor with consent flags (people `public`, representative `showName`, partner and document `public`) |
| Images | `Photo` component and gallery editors: Home proof section, programme cover and gallery, activities, people and representatives. Empty slots show labelled placeholders; nothing illustrative is seeded |
| Ejen | Display label `brand.agentLabel = 'Ejen'` across the UI; **Kit closing** at `/agen/kit` (10 objections with copy and WhatsApp, closing formula, partner formula, PDF); Penganjur → **Kit ejen** editor; ejen benefits on `/agen/daftar` and Home; promo texts and poster derive countries and closing date from open programmes |
| Programmes | Seed: `chad-2027` (open), `chad-2027-ouaddai` (draft, for demo script 8), `chad-2026` (1447H); one implementer `imp-td`; persona `pelaksana-kh` → `pelaksana-td`. New programme fields `coverUrl`, `highlights` ("Mengapa Chad"), `gallery`, `partnerNote`. `SEED_VERSION` 5; sample refs unchanged |
| Copy | FAQ: fatwa MKI ke-66 (2004) replaces the placeholder; 3 FAQ items from the Closing Kit; slaughter dates as 10–13 Zulhijjah. Closing Kit lines that conflicted with the app were reworded (no "akaun rasmi", no forms via ejen, no holding places) |
| Contract | `GET /organisation/profile`, `GET/PUT /penganjur/organisation/profile`, `GET /agen/closing-kit`, `PUT /penganjur/closing-kit`, `POST /uploads`, `branding` settings group, new programme fields, persona rename |

Checks: `npm run build` passes with zero TypeScript errors; `npm run lint` has no errors (warnings of the existing kinds only); `grep -ri "angkasa\|keahlian\|membership" src` is empty. Headless Chromium against the production build: Home, profile, programme and ejen application at 375 and 1440 px, plus the Penganjur profile, kit and programme editors, the Admin Jenama tab, and the ejen kit and promo pages. No console or page errors, no horizontal overflow, the theme round trip applies on save, and a low-contrast colour blocks saving.

Still open from this work:
- **Registered entity**: the Chad 2025 letter is addressed to "CC GLOBAL EMPIRE" (Sepang). Payment recipient, receipts and anti-scam text need one registered name and number.
- Registration no., collection licence no., e-mail, bank account and 1448H prices are placeholders (demo prices RM 320 / RM 2,240 / RM 650).
- Original logo files (SVG or transparent PNG); real photos; written consent for people, representatives, partners and letters (seeded private where relevant); shariah advisor review of the fatwa wording.
- Confirm 019-277 1779 is on WhatsApp.
- PWA icons and favicon still use the built-in mark (build-time; regenerate once the logo files arrive).
- `backend/` must implement the new endpoints and the `uploads` storage (DO Spaces).

## 2026-12-17: Public edition conversion (frontend)

The repo was converted from the ANGKASA membership edition into the standalone Public product described in `docs/prompts/qurban-qaseh-public-frontend-convert.md`. Frontend only; `backend/` is untouched.

| Step | Commit | Summary |
| --- | --- | --- |
| 1 Theme | `f8c27aa` | Green and gold palette, Fraunces + Plus Jakarta Sans, pill buttons (44–48 px), 20 px cards, new logo, manifest colours |
| 2 Remove ANGKASA | `6383e5e` | Member verification, accounts, member import, verification log and all membership copy removed; guest payer on bookings; Customer entity; agents become organisations |
| 3 Customers | `a1e80e7` | Tempahan saya (email OTP, by season, rebook, log out), saved names in booking, header link, `api/{mock,http}/customers.ts` |
| 4 Agents | `eb6ae88` | Organisation-type form, documents, approval card, Jenis organisasi column and filter, funnel clicks → started → paid, neutral promo |
| 5 Admin/Penganjur | `14478f5` | Pelanggan list (Penganjur with CSV; Admin read-only), Pelanggan baharu vs berulang, Pelanggan unik KPI, membership settings removed |
| 6 Copy | `d501fa2` | Tagline, hero, 4 steps, Jadi agen, 8 FAQ topics, SEO/OG, OTP email |
| 7 Demo | `0fe5b39` | Personas and 9 demo scripts on `/demo`; seed checked against the brief |
| 8 Contract & deploy | `e12e19d` | `docs/api-contract.md` updated, `vercel.json` cache headers, `VITE_SITE_URL`, README "Deploy to Vercel" |
| 9 Final check | this commit | See below |

### Final check results

- `npm run build`: zero TypeScript errors. `npm run lint`: no errors (2 `set-state-in-effect` warnings in `Booking.tsx`).
- `grep -ri "angkasa\|keahlian\|membership" frontend/src docs/api-contract.md docs/progress.md`: no matches. The historical briefs in `docs/prompts/` still match by nature.
- All 9 demo scripts pass end to end in headless Chromium against the production build (Playwright, run outside the repo).
- 49 routes checked at 375 px and 1440 px (all portals, with the matching persona): no console or page errors, no horizontal overflow, no membership wording.

### Seed (as built)

173 customers, 200 current-season bookings (56% direct, 60% FPX, failed, pending, expired, cancelled and one refund on MAF03 with its commission reversed) plus 13 bookings in 1447H. Siti Aminah binti Omar (`siti.aminah@gmail.com`, `012-3456789`) has KK26-0008 (1447H) and KK27-0158 (1448H). Agents: KGS01, YIK02, MAF03 (6%), PPM04 active; NGO05 suspended; Persatuan Bekas Polis Negeri Johor and Qariah Masjid Ar-Rahman Bangi pending.

## Open

- `backend/`: the Laravel API still has to be built; see `docs/backend-plan.md`. It must implement the updated contract (customer OTP, guest bookings with payer, status lookup by email or phone, customer lists, organisation agents). The briefs for an AI agent are `docs/prompts/qurban-qaseh-public-backend-convert.md` plus `docs/prompts/qurban-qaseh-backend-addendum.md`.
- Organiser placeholders in `frontend/src/brand.ts` (registration and licence numbers, e-mail, bank account) await the client; name, address and phone now come from the CCG profile.
- Payment gateway (ToyyibPay or Billplz) not chosen; the prototype uses a simulated gateway.
- Policy pages are templates awaiting legal and shariah review.
