# Korban Kasih: clickable prototype

Overseas qurban for ANGKASA members, with agent co-operative referrals. This is a **front-end-only prototype** for confirming requirements with the client. It runs entirely in the browser on seeded sample data. A Laravel API will later replace the mock layer without screen changes (see `docs/api-contract.md`).

Portals:

| Portal | Path | Who |
| --- | --- | --- |
| Public site & member area | `/`, `/program`, `/p/:slug`, `/sahkan-ahli`, `/tempah/:slug`, `/akaun`, `/s/:ref-:token` | Visitors and verified ANGKASA members |
| Platform Admin | `/admin` | Platform operator |
| Penganjur | `/penganjur` | Organiser (collects payments, runs programmes) |
| Agen | `/agen` (apply at `/agen/daftar`) | Agent co-operatives registered under ANGKASA |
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

Copy `frontend/.env.example` to `frontend/.env` to change settings. The default `VITE_API_MODE=mock` needs no backend.

## Using the demo

- The **Mod demo** pill (bottom-left; an icon on phones) switches persona: Pelawat (guest), Ahli ANGKASA (Siti Aminah), Platform Admin, Penganjur, Agen KGS01, Agen KJM03, Pelaksana. Opening a portal without the right persona also shows one-click persona buttons.
- **Reset data demo** in the same menu restores the seed. Data is stored in the browser (`localStorage` and IndexedDB), so each browser has its own copy.
- `/demo` lists the **10 demo scripts** with a "Mulakan" button each.

### Test data

| What | Value |
| --- | --- |
| OTP (members, status lookup) | `123456` |
| Payment-settings confirmation code | `123456` |
| Member, active, with past bookings incl. 1447H | `AGK-100245` / IC `850312-10-5524` (Siti Aminah binti Omar) |
| Member, active, no bookings | `AGK-100388` / IC `900101-14-5521` (Ahmad Fauzi bin Rahim) |
| Member, inactive | `AGK-100977` (Rosli bin Hassan) |
| Not found | `AGK-999999` |
| Added only by the sample import (script 5) | `AGK-100500` / IC `920815-10-5678` (Nur Hidayah binti Kassim) |
| Active agent codes | `KGS01`, `KKS02`, `KJM03` (special rate 6%), `KPK04` |
| Suspended agent | `KPF05` |
| Pending applications | `KKKJ`, `KPDRM` |
| Payment | The simulated gateway page has **Berjaya** / **Gagal** buttons for FPX banks and DuitNow QR |
| Pelaksana login | Any password, or "Sign in as Kemboja partner (demo)" |

### The 10 demo scripts (all verified end to end)

1. **Member from search**: verify AGK-100388, book 2 cow shares (one name "(arwah)"), pay by FPX, open the status page.
2. **Referred member**: `/p/tanzania-2027?ref=KGS01`, verify Siti, book a whole cow (7 names), pay by DuitNow QR; the referral and commission are recorded.
3. **Failed verification**: not found, inactive, IC mismatch (with remaining attempts and lockout after 5).
4. **Pelaksana to member**: mark the animal from script 1 slaughtered, record video and photo, go offline, submit a distribution report, go online (queue drains); Penganjur reviews; the member's status page shows the video, report and "Diagihkan".
5. **Member list import**: Admin imports the sample CSV (adds AGK-100500), previews, confirms; the new member can then verify.
6. **Agent sign-up**: apply as "Koperasi Peneroka Pahang Berhad" (code KPP06); Admin checks documents and approves; the link works at once.
7. **Suspension**: Admin suspends KJM03; its links show a notice and bookings are recorded as direct.
8. **Organiser operations**: edit and publish "Qurban Somalia 2027" (appears on the home page), update an animal status, print a lafaz sheet, refund a booking, view members by co-operative.
9. **Returning member**: sign in as AGK-100245; "Akaun saya" shows past bookings including 1447H, with "Tempah semula".
10. **Failed payment**: pay by DuitNow QR → Gagal → failure page with retry.

Email previews (OTP, receipt, allocation, slaughter, report and certificate) are at `/demo/emel/otp` and the other links on `/demo`.

## Project structure

```
frontend/src/
  api/            the only data access layer
    index.ts      exports `api` = mockApi or httpApi (VITE_API_MODE)
    types.ts      all request/response types
    mock/         in-browser implementation (rules, roles, errors, 200–500 ms latency)
    http/         real API client (snake_case ↔ camelCase, bearer token, CSV)
    session.ts    auth session (token, role, subject)
  data/seed.ts    deterministic seed (503 members, ~214 bookings, 5 programmes, agents, payouts…)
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

## Deploy (Vercel)

The app is a static SPA.

1. Import the repo in Vercel and set **Root Directory** to `frontend` (framework preset: Vite). Build command `npm run build`, output `dist`.
2. Set `VITE_API_MODE=mock` (or `http` plus `VITE_API_BASE_URL`).
3. `frontend/vercel.json` rewrites all routes to `index.html`. For Netlify or Cloudflare Pages, `frontend/public/_redirects` does the same.

The PWA manifest starts at `/pelaksana` so partners can install the field app to their home screen.

## Placeholders awaiting the client

All are in `frontend/src/brand.ts`. The organiser details, WhatsApp number and anti-scam text can also be changed in the demo at Admin → Tetapan → Platform.

- `[NAMA PENGANJUR]`, `[NO. PENDAFTARAN]`, `[NO. LESEN KUTIPAN]`, `[ALAMAT PENGANJUR]`
- WhatsApp number `60XXXXXXXXX`, phone `03-XXXX XXXX`
- Membership number format (`AGK-` + 6 digits) until ANGKASA confirms the real format
- Payment gateway (ToyyibPay or Billplz), not yet chosen
- Policy pages (privacy, terms, refunds, agent terms) are templates marked for legal review

## Notes and deviations

- Certificate links are `/sijil/:ref/:n?t=token` (spec: `/sijil/:ref/:n`). The token stops anyone opening certificates by guessing booking references.
- Photos and videos are labelled placeholders; nothing is uploaded. Upload progress and the offline queue are simulated, but the queue really lives in IndexedDB.
- `npm audit` reports moderate advisories in `glob`/`minimatch` pulled in by `workbox-build` (used by `vite-plugin-pwa` at build time only). They do not ship to the browser.
- The main bundle is ~510 KB (~160 KB gzip) because the demo database and seed are in the browser. This goes away in HTTP mode once the seed is not needed.
