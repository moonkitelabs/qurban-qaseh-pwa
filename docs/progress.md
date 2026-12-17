# Progress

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

- `backend/`: the Laravel API still has to implement the updated contract (customer OTP, guest bookings with payer, status lookup by email or phone, customer lists, organisation agents). `qurban-qaseh-public-backend-convert.md` at the repo root is the brief for that work.
- Organiser placeholders in `frontend/src/brand.ts` (name, registration and licence numbers, address, WhatsApp) await the client.
- Payment gateway (ToyyibPay or Billplz) not chosen; the prototype uses a simulated gateway.
- Policy pages are templates awaiting legal and shariah review.
