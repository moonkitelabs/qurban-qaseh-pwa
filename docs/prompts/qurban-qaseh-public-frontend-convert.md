# Convert this front end to the Public edition (standalone product)

This repository started as a **copy of the ANGKASA edition** of Korban Kasih. It is now a **separate product**: an overseas qurban platform open to **the general public**, deployed on its own to **Vercel**. It will grow independently from the ANGKASA product.

Convert it **permanently**:
- **Remove** everything ANGKASA-specific (code, routes, types, seed data, copy, tests). Don't hide it behind a flag.
- **Keep** everything that is shared: programmes, booking, FPX / DuitNow QR payment, status and proof, certificates, agents and commission, the Penganjur, Admin and Pelaksana portals, the data access layer, and the demo tools.

Work autonomously. Do not ask questions. Commit after each step in section 10.

---

## 1. What the product is now

- **One organiser (Penganjur)**, multiple **overseas (luar negara)** qurban programmes. No domestic programmes.
- **Participants are members of the public.** Anyone can book. There's no membership, verification or sign-up; customers book as **guests** with name, email and phone.
- **Full payment only**, by **FPX** or **DuitNow QR**, to the organiser's official account.
- **Agents are registered organisations of any of these types:** Yayasan, Koperasi, NGO, Persatuan, Qariah Masjid, Lain-lain. They're never individuals.
  - They apply, and the **Platform Admin** approves them.
  - They share referral links and QR codes only.
  - They earn **commission as a percentage of each paid booking** (default 5%; special rates allowed).
- **Implementers (Pelaksana)** upload media by animal tag, update statuses and submit distribution reports (offline-capable PWA).
- **Customers check their status** through the private link, by lookup (booking ref + email or phone + email OTP), or through **"Tempahan saya"** (email OTP).
- **Roles:** Pelanggan, Platform Admin, Penganjur, Agen, Pelaksana. All existing dashboards remain.

---

## 2. Brand and theme

- **Brand name:** keep it in `src/brand.ts` as a single constant. Use **`Korban Kasih`** for now; the client may rename this product, so no page may hard-code the name. Domain constant: `korbankasih.com` (placeholder).
- **Replace the navy theme with green and gold** in the Tailwind config and CSS variables. Remove the navy tokens entirely.
  - Primary deep green `#1F5135`, dark `#14361F` (footer and portal sidebar), hover `#123622`
  - Accent gold `#C9962E` with dark text `#1C2B22` on it; light gold on green `#E9C77B`
  - Background cream `#FBF8F1`, cards `#FFFFFF`, borders `#E6E0D2`, soft fills `#F1ECDF` and `#EEE8DA`, image placeholders `#DCD3BF`
  - Text `#1C2B22`; secondary text `#4A5A50` and `#5B6B60`
  - Success `#E3EFE6` with text `#1F5135`; warning `#F6EBD3` with text `#7A5410`; danger `#FBE9E7`, border `#F2B8B5`, text `#8A1C14`
- **Fonts:** headings in **Fraunces** (600/700); body in **Plus Jakarta Sans** (400–700).
- **Shapes:** fully rounded pill buttons (min height 44–48px) and 20px rounded cards. Use calm, warm whitespace and no gradients.
- **Logo:** a green circle with a gold heart (inline SVG), with the wordmark in Fraunces.
- Update the favicon and PWA manifest colours (`theme_color` `#1F5135`, `background_color` `#FBF8F1`).

---

## 3. Remove ANGKASA membership entirely

Delete, don't hide:
- the `/sahkan-ahli` route and screens, the member verification components (MembershipNoInput, IcInput, VerifiedMemberChip, EligibilityNotice), the route guard that requires a verified member, and `lib/member.ts`
- the `AngkasaMember`, `MemberAccount`, `VerificationAttempt` and `MemberListImport` types, store slices and seed data
- the `src/api/members.ts` mock and http functions, and their entries in `docs/api-contract.md`
- the admin **"Ahli ANGKASA"** (member list and import), **"Log pengesahan"** and membership settings; the verification KPIs and charts on the admin dashboard
- the Penganjur **"Ahli peserta"** and **"Penyertaan ikut koperasi"**
- **"Akaun saya"**, which "Tempahan saya" replaces (section 4)
- every ANGKASA wording: hero, eligibility strip, how-it-works step, FAQ entries, footer note, promo text, SEO, emails, certificate line ("Ditempah oleh ahli ANGKASA…"), demo guide notes, and the membership number test table
- ANGKASA demo scripts and personas

When this step is done, `grep -ri "angkasa\|keahlian\|membership" src docs` must return **nothing** except this conversion note in the git history.

---

## 4. Guest booking and customers

- **New `Customer` type:** created automatically from the first booking, keyed by email (no sign-up).
  - Fields: email (unique, lower-cased), name, phone (+60), marketing consent, saved participant names, first and last booking dates.
- **Bookings** link to `customerId` and store payer name, email and phone. Remove the membership number field.
- **Booking stepper** (4 steps):
  1. **Pilih pakej:** 1/7 cow (qty 1–6), whole cow (7 names), goat
  2. **Nama peserta:**
     - one per share
     - "(arwah)" supported
     - spelling hint
     - "Pilih daripada nama lama" when the email is recognised after an OTP
  3. **Maklumat pembayar:**
     - name, phone, email, and email typed again (error if they differ)
     - referral code: locked from a link, or an optional field validated against active agents
     - optional consent to updates
  4. **Semak & bayar:**
     - FPX or DuitNow QR
     - "Bayaran penuh sahaja"
     - recipient = organiser
     - wakalah consent, anti-scam notice
     - "Bayar RM X"
  - Mock payment, success, failure and expired pages stay as they are.
- **Tempahan saya `/tempahan-saya`:**
  - email → OTP (123456)
  - the customer's bookings grouped by season, each opening the full status view (timeline, video and photos, distribution report, certificates, WhatsApp share)
  - "Tempah semula dengan nama yang sama"
  - log out
- **Status lookup `/semak-status`:**
  - booking ref + the **email or phone** used → OTP to the booking email → status page
  - "Hantar semula pautan status ke e-mel saya"
- **Private status link `/s/:ref-:token`:** unchanged. It shows no membership data.
- **Certificate:** "Ditempah oleh [payer first name]".
- **Header:** "Tempahan saya" link instead of the member sign-in; no verified-member chip.

---

## 5. Agents

- **Organisation types:** Yayasan, Koperasi, NGO, Persatuan, Qariah Masjid, Lain-lain.
- **Agent application form:**
  1. organisation type chips (replacing the ANGKASA eligibility question)
  2. organisation details: name, **registration no. (SSM, ROS, SKM or mosque appointment letter)**, state, estimated members or community size, suggested code. **No ANGKASA registration field.**
  3. contact person
  4. organisation bank account, which must be in the organisation's name
  5. documents: registration certificate, organisation bank statement, letter of authority or meeting resolution
  6. terms, including never collecting qurban payments from the public
- **Admin approval cards:** show the organisation type and registration no.; remove the "Sahkan dengan ANGKASA" tick.
- **Agent lists:** add a **"Jenis organisasi"** column and filter in Admin and Penganjur.
- **Agent dashboard funnel:** link clicks → bookings started → paid bookings.
- **Promo materials:** neutral wording, plus the agent's code.
- **Privacy:** agents never see customer names, emails, phones or participant names.

---

## 6. Admin and Penganjur changes

- **Add Pelanggan (customers)** in Penganjur, and a read-only copy in Admin:
  - name, email, phone, bookings, total paid, last season, source (search/direct or agent code)
  - search, filters, CSV export (contact columns only for customers with marketing consent)
- **Penganjur dashboard:**
  - replace the koperasi breakdown with **"Pelanggan baharu vs berulang"** (new vs returning this season)
  - keep "Kutipan ikut sumber"
- **Admin dashboard:**
  - KPI **"Pelanggan unik"** (unique customers) instead of verified members
  - remove the verification chart
  - keep collections by source and month
- **Admin settings:** remove the membership group; keep payment, commission, platform and audit.
- **Booking tables and drawers:** show the customer (name, email, phone) instead of the member and membership no.

---

## 7. Copy and SEO

- **Tagline:** "Program qurban luar negara untuk semua".
- **Hero:**
  - pill "Qurban luar negara · Aidiladha 1448H"
  - headline "Qurban anda sampai ke yang memerlukan."
  - supporting line about choosing a programme, paying with FPX or DuitNow QR, and receiving video, a distribution report and a digital certificate
  - buttons "Sertai program" and "Semak status qurban"
- **How it works (4 steps):** Pilih program → Isi nama peserta → Bayar (FPX / DuitNow QR) → Terima bukti.
- **"Jadi agen" section:** for registered organisations (yayasan, koperasi, NGO, persatuan, qariah masjid).
- **FAQ:**
  - ruling on overseas qurban (placeholder reference)
  - who can join (anyone)
  - whether you need an account (no)
  - how to find past bookings (Tempahan saya with email)
  - whether agent links change the price (no)
  - payment methods (full payment only)
  - how proof works
  - qurban for the deceased
- **Footer note:** "Bayaran penuh melalui FPX dan DuitNow QR atas nama penganjur sahaja."
- **SEO titles, descriptions and Open Graph:** aimed at the general public searching for overseas qurban in Malaysia (e.g. "Qurban luar negara 2027 · Kemboja, Bangladesh, Tanzania").
- **Emails** (previews): no membership wording; the OTP email is for "Tempahan saya" and status lookup.

---

## 8. Seed data, personas and demo scripts

- **Seed:**
  - the same programmes, animals, implementers and settings
  - about 180 customers (generated Malaysian names, emails and phones), including **Siti Aminah binti Omar** (`siti.aminah@gmail.com`) with 2 past bookings, one in season 1447H
  - **Agents:**
    - Koperasi Guru Selangor Berhad (KGS01, Koperasi), Yayasan Ikhlas Kebajikan (YIK02, Yayasan), Qariah Masjid Al-Falah Shah Alam (MAF03, Qariah Masjid, 6%) and Persatuan Pesara Malaysia (PPM04, Persatuan), all active
    - Pertubuhan Insan Prihatin (NGO05, NGO), suspended
    - pending: Persatuan Bekas Polis Negeri Johor, and Qariah Masjid Ar-Rahman Bangi
  - about 200 bookings: 55% search/direct, about 60% FPX, some failed, pending, expired, and one refunded with its commission reversed
- **Personas:**
  - Pelanggan (guest)
  - Pelanggan (returning: Siti Aminah)
  - Platform Admin, Penganjur
  - Agen KGS01, Agen MAF03
  - Pelaksana
- **Demo scripts** (replace the ANGKASA ones):
  1. **Search customer:** Home → Qurban Kemboja → 2 shares as a guest (one name with "(arwah)") → FPX (Maybank2u → Berjaya) → success → status link.
  2. **Referred customer:** `/p/tanzania-2027?ref=MAF03` → banner → whole cow (7 names) → DuitNow QR → Berjaya → **Agen MAF03**: commission at 6%, no personal data.
  3. **Implementer to customer:** **Pelaksana** marks the animal Slaughtered, uploads media, submits a report offline then goes online → **Penganjur** reviews the report → the customer's status shows the video, photos, report and certificate.
  4. **Returning customer:** Tempahan saya with `siti.aminah@gmail.com` + OTP 123456 → past bookings → "Tempah semula".
  5. **Status lookup:** `/semak-status` with ref + phone → OTP → status page.
  6. **Agent onboarding:** apply as "Persatuan Penduduk Taman Melati" (Persatuan, PTM06) → **Platform Admin** approves at 5% → `?ref=PTM06` shows the banner.
  7. **Suspension:** **Platform Admin** suspends PPM04 → a PPM04 link shows the notice, and the booking is recorded as search/direct.
  8. **Organiser operations:** publish Qurban Somalia 2027, update an animal status, print a lafaz sheet, view customers, record the KGS01 payout.
  9. **Payment failure:** DuitNow QR → Gagal → retry with FPX → success.

---

## 9. API contract and Vercel deployment

- **Update `docs/api-contract.md`:**
  - **Remove:** `/members/verify*`, `/me` (member), `/admin/members*`, `/admin/verifications`.
  - **Add:**
    - `POST /api/customers/otp {email}` → always 200
    - `POST /api/customers/otp/verify {email, code}` → `{ token }`
    - `GET /api/me/bookings`, `GET /api/me/saved-names` (customer token)
    - `POST /api/status/lookup {ref, email_or_phone}` and `POST /api/status/lookup/otp`
    - `POST /api/status/resend-link {ref, email}`
    - `GET /api/penganjur/customers` and `GET /api/admin/customers`
  - **Change:** `POST /api/bookings` takes `payer: { name, email, email_confirmation, phone }` and needs **no auth**; agent application fields `org_type` and `registration_no` (no ANGKASA field).
  - Keep `src/api/` mock and http implementations in sync with the contract.
- **Vercel:**
  - `vercel.json` with a rewrite of all routes to `/index.html` (SPA), and cache headers for hashed assets
  - Environment variables documented in `.env.example`: `VITE_API_MODE=mock|http` (default mock), `VITE_API_BASE_URL`, `VITE_SITE_URL`
  - README section "Deploy to Vercel": import the repo, set Root Directory to `frontend` (if this is a monorepo), Framework **Vite**, Build `npm run build`, Output `dist`, add the env variables, and connect the domain

---

## 10. Steps

Commit after each.

1. Theme, fonts, logo and manifest switched to green and gold; navy removed.
2. Remove all ANGKASA membership code, routes, types, store slices, seed data, API functions and copy (section 3).
3. Customers, guest booking stepper, Tempahan saya, status lookup, certificate line; `src/api/customers.ts` (mock + http).
4. Agents: organisation types, form, documents, approval card, list columns and filters, funnel.
5. Admin and Penganjur changes: customer list, KPIs, settings.
6. Copy, FAQ, SEO, email previews.
7. Seed data, personas, demo scripts, `/demo` page.
8. API contract update; Vercel config; README.
9. **Final check:**
   - Run every demo script.
   - `npm run build` passes with zero TypeScript errors.
   - The `grep` in section 3 returns nothing.
   - Check every route at 375px and 1440px.
   - Update `CLAUDE.md` and `docs/progress.md` to describe this product (public participants, green theme) so future sessions don't reintroduce ANGKASA logic.

## 11. Definition of done

- No ANGKASA code, wording, data or routes remain.
- Guests can book and pay without any account. Customers can find past bookings and status with their email or phone and an OTP.
- Agents can be any registered organisation type. Commission, suspension and privacy rules work as before.
- The green and gold theme is applied everywhere, including the portals and the PWA manifest.
- All demo scripts pass, the build has zero TypeScript errors, and the app deploys to Vercel with SPA routing working on refresh.
