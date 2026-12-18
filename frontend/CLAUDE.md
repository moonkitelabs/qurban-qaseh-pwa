# Frontend (React + Vite PWA)

Run every npm command from this folder: `npm run dev`, `npm run build` (tsc -b + vite build, must pass with zero TypeScript errors), `npm run lint` (oxlint).

- All data access goes through `src/api/` (`mock/` and `http/` share one TypeScript type; `VITE_API_MODE` picks one). Screens never touch `src/store/` directly.
- Endpoint changes must also update `../docs/api-contract.md` and the Laravel API in `../backend/` (see the root `CLAUDE.md`).
- Deploys to Vercel with Root Directory = `frontend`; `vercel.json` here rewrites all routes to `index.html` and sets cache headers, except `/e/*`, which goes to the Vercel function `api/e.ts` (share-card meta for ejen links; plain Node, it cannot import `src/`). Env vars: `VITE_API_MODE`, `VITE_API_BASE_URL`, `VITE_SITE_URL` (see `.env.example`).
- The brand name lives only in `src/brand.ts` (`brand.name`); use it instead of typing "Korban Kasih" in screens. The organisation behind it (Cahaya Care Global) comes from settings (`organiser`) and `api.content` (profile); never hard-code it in screens.
- Agents are shown as **Ejen**: use `brand.agentLabel` in visible text. Code, the `agen` role, routes (`/agen/...`) and ids keep `agen`.
- Colours and fonts are tokens in `src/index.css` (forest = primary, gold = accent, plum = secondary, cream surfaces; Fraunces headings, Plus Jakarta Sans body). Admin → Tetapan → Jenama overrides them at runtime (`app/theme.ts`, `lib/color.ts`), so use the Tailwind tokens or `var(--color-*)`, never literal hex in components.
- Images (logos, people, programme covers and galleries, Home proof) are uploaded through `api.uploads.uploadFile`; show them with `Photo` / `ImageField`. Seed only labelled placeholders, never illustrative photos presented as proof.
- Programme countries change by season: derive them from open programmes (`joinList`) instead of naming countries in copy.
- Customers are identified by lower-cased email (`src/api/mock/customers.ts`, `src/api/http/customers.ts`). Role `pelanggan` exists only for the "Tempahan saya" OTP session; booking itself needs no session (the payment result uses the booking token from `?t=`).
- Agents must never receive customer names, emails, phones or participant names. CSV exports carry customer contact details only with marketing consent.
- Demo: every OTP is `123456`; personas and the 10 demo scripts are on `/demo`. Bump `SEED_VERSION` in `src/data/seed.ts` when the seed shape changes.
- `grep -ri "angkasa\|keahlian\|membership" src` must return nothing.
