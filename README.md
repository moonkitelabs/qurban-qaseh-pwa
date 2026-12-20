# Korban Kasih: clickable prototype

Overseas qurban programmes for everyone. Customers book as guests (name, email, phone), pay in full by FPX or DuitNow QR to the organiser, and follow their qurban through video, a distribution report and a digital certificate. Individuals (verified by MyKad) and registered organisations (yayasan, koperasi, NGO, persatuan, qariah masjid) can become referral agents and earn commission. This is a **front-end-only prototype** for confirming requirements with the client. It runs entirely in the browser on seeded sample data. A Laravel API will later replace the mock layer without screen changes (see `docs/api-contract.md`).

Portals:

| Portal | Path | Who |
| --- | --- | --- |
| Public site | `/`, `/program`, `/p/:slug`, `/tempah/:slug`, `/tempahan-saya`, `/semak-status`, `/s/:ref-:token` | Anyone; no account needed |
| Platform Admin | `/admin` | Platform operator |
| Penganjur | `/penganjur` | Organiser (collects payments, runs programmes) |
| Agen | `/agen` (apply at `/agen/daftar`) | Individuals and registered organisations acting as referral agents |
| Pelaksana field app | `/pelaksana` (mobile, offline-capable) | Implementing partners overseas |
| Demo guide | `/demo` | Walkthrough scripts, sample data, email previews |

## Repository layout

This is a monorepo:

- `frontend/`: the React + Vite PWA described below (deploys to Vercel)
- `backend/`: the Laravel API (to be built; deploys to DigitalOcean)
- `docs/api-contract.md`: the contract between the two
- `docs/prompts/`: original frontend and backend briefs

## Run it

Requires Node 22+. Run these from `frontend/`.

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check (tsc -b) + production build into dist/ (with PWA service worker)
npm run preview      # serve the build locally
npm run lint         # oxlint
```

Copy `frontend/.env.example` to `frontend/.env` to change settings:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_MODE` | `mock` | `mock` runs on in-browser demo data; `http` calls the Laravel API |
| `VITE_API_BASE_URL` | `https://api.korbankasih.com` | API host for `http` mode |
| `VITE_SITE_URL` | `https://korbankasih.com` | Public origin used in share links, status links and QR codes |

## Using the demo

- The **Mod demo** pill (bottom-left; an icon on phones) switches persona: Pelanggan (tetamu), Pelanggan (berulang: Siti Aminah), Platform Admin, Penganjur, Agen KGS01, Agen MAF03, Pelaksana. Opening a portal without the right persona also shows one-click persona buttons.
- **Reset data demo** in the same menu restores the seed. Data is stored in the browser (`localStorage` and IndexedDB), so each browser has its own copy.
- `/demo` lists the **10 demo scripts** with a "Mulakan" button each.

### Test data

| What | Value |
| --- | --- |
| OTP (Tempahan saya, status lookup) | `123456` |
| Payment-settings confirmation code | `123456` |
| Returning customer, bookings in 1447H and 1448H | `siti.aminah@gmail.com` (Siti Aminah binti Omar), phone `012-3456789`, ref `KK27-0158` |
| Active ejen (agents) | `KGS01` (Koperasi), `YIK02` (Yayasan), `MAF03` (Qariah Masjid, special rate 6%), `PPM04` (Persatuan) |
| Suspended ejen | `NGO05` (NGO) |
| Pending applications | Persatuan Bekas Polis Negeri Johor, Qariah Masjid Ar-Rahman Bangi |
| Payment | The simulated gateway page has **Berjaya** / **Gagal** buttons for FPX banks and DuitNow QR |
| Pelaksana login | Any password, or "Sign in as Chad partner (demo)" |

### The 10 demo scripts

1. **Search customer**: Home → Qurban Chad 2027 → 2 shares as a guest (one name with "(arwah)") → FPX (Maybank2u → Berjaya) → success page → status link.
2. **Referred customer**: `/e/MAF03/chad-2027` (ejen page; the old `/p/chad-2027?ref=MAF03` still works) → programme → whole cow (7 names) → DuitNow QR → Berjaya → Ejen MAF03 sees the commission at 6% and no personal data.
3. **Implementer to customer**: Pelaksana marks the animal slaughtered, records media, submits a report offline then goes online → Penganjur reviews → the status page shows video, photos, report and certificate.
4. **Returning customer**: Tempahan saya with `siti.aminah@gmail.com` + OTP → past bookings by season → "Tempah semula dengan nama yang sama".
5. **Status lookup**: `/semak-status` with ref `KK27-0158` + phone `012-3456789` → OTP → status page.
6. **Agent onboarding**: apply as "Persatuan Penduduk Taman Melati" (Persatuan, PTM06) with the "Halaman ejen" step (logo, tagline, message) → Platform Admin previews the page and approves at 5% → `/e/PTM06` shows the published page. Admin → Halaman ejen also has YIK02's pending edit with three review flags.
7. **Suspension**: Platform Admin suspends PPM04 → a PPM04 link shows the notice and the booking is recorded as search/direct.
8. **Organiser operations**: publish the draft "Qurban Chad 2027 · Wilayah Ouaddaï", update an animal status, open Haiwan → C-002 and "Satukan tempahan" for the split booking KK27-0046 (payers are emailed), print a lafaz sheet, view and export customers, record the KGS01 payout.
9. **Payment failure**: DuitNow QR → Gagal → retry with FPX → success.
10. **Ejen page, edit to commission**: Ejen KGS01 edits the tagline and a programme note in Halaman saya and submits → Platform Admin → Halaman ejen compares and approves → Bahan promosi shows the logo and new tagline on the poster → a guest opens `/e/KGS01/chad-2027` and books 1 share with FPX → Ejen KGS01 sees the booking and 5% commission without customer details.

Email previews (OTP, receipt, allocation, slaughter, report and certificate) are at `/demo/emel/otp` and the other links on `/demo`.

## Project structure

```
frontend/src/
  api/            the only data access layer
    index.ts      exports `api` = mockApi or httpApi (VITE_API_MODE)
    types.ts      all request/response types
    mock/         in-browser implementation (rules, roles, errors, 200–500 ms latency)
    http/         real API client (snake_case ↔ camelCase, bearer token, CSV)
                  customers.ts in both mock/ and http/: Tempahan saya and customer lists
    session.ts    auth session (token, role, subject)
  data/seed.ts    deterministic seed (173 customers, 213 bookings, 5 programmes, 7 agents, payouts…)
  store/db.ts     persisted demo database (Zustand)
  app/            router, guards, layouts, TanStack Query setup
  components/     UI kit, data table, charts, QR, domain components
  portals/        public, admin, penganjur, agen, pelaksana
  demo/           persona switcher, demo guide, email previews
  brand.ts        name, organiser placeholders, colours, WhatsApp
backend/               Laravel API (not built yet)
docs/api-contract.md   contract for the Laravel backend
docs/prompts/          original frontend and backend briefs
```

Screens never touch the store directly; they call `api.*`. Every mutation invalidates all queries, so a change in one portal shows everywhere at once.

## Switching to the real API

```bash
cd frontend
VITE_API_MODE=http VITE_API_BASE_URL=https://api.staging.korbankasih.com npm run dev
```

`httpApi` has the same TypeScript type as `mockApi`, so the compiler catches drift. Both modes build cleanly. The endpoint list is in `docs/api-contract.md`.

## Deploy to Vercel

The front end is a static SPA plus one small function for ejen link previews; the Laravel API deploys separately.

1. Import the repo in Vercel and set **Root Directory** to `frontend`. `frontend/vercel.json` sets the Vite preset, `npm run build` and output `dist`.
2. Add the environment variables `VITE_API_MODE` (`mock` for the demo, `http` for the API), `VITE_API_BASE_URL` and `VITE_SITE_URL` (the deployed origin, so share and status links point at it).
3. Deploy. `vercel.json` rewrites every route to `index.html`, so deep links such as `/tempahan-saya` or `/s/KK27-0158-…` work on refresh. Hashed files under `/assets/` are cached for a year (`immutable`); `index.html` and `sw.js` are always revalidated so new releases reach users. `/e/*` (ejen links) goes to the function `frontend/api/e.ts` instead, which adds the ejen's name, tagline and image to the link preview when `VITE_API_MODE=http`; otherwise it serves the plain `index.html`.
4. Point `korbankasih.com` at the project in Vercel → Domains.

For Netlify or Cloudflare Pages, `frontend/public/_redirects` does the same rewrite. The PWA manifest starts at `/pelaksana` so partners can install the field app to their home screen.

## Placeholders awaiting the client

All are in `frontend/src/brand.ts`. The organiser details, WhatsApp number and anti-scam text can also be changed in the demo at Admin → Tetapan → Platform.

- `[NAMA PENGANJUR]`, `[NO. PENDAFTARAN]`, `[NO. LESEN KUTIPAN]`, `[ALAMAT PENGANJUR]`
- WhatsApp number `60XXXXXXXXX`, phone `03-XXXX XXXX`
- Payment gateway (ToyyibPay or Billplz), not yet chosen
- Policy pages (privacy, terms, refunds, agent terms) are templates marked for legal review

## Notes and deviations

- Certificate links are `/sijil/:ref/:n?t=token` (spec: `/sijil/:ref/:n`). The token stops anyone opening certificates by guessing booking references.
- Photos and videos are labelled placeholders; nothing is uploaded. Upload progress and the offline queue are simulated, but the queue really lives in IndexedDB.
- `npm audit` reports moderate advisories in `glob`/`minimatch` pulled in by `workbox-build` (used by `vite-plugin-pwa` at build time only). They do not ship to the browser.
- The main bundle is ~510 KB (~160 KB gzip) because the demo database and seed are in the browser. This goes away in HTTP mode once the seed is not needed.
