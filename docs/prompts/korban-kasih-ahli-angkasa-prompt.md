# Build: Korban Kasih, a clickable UI prototype (overseas qurban for ANGKASA members, agent referrals)

You are building a **front-end-only, clickable prototype** of **Korban Kasih**. It's a web platform where **ANGKASA members** book and pay for **overseas qurban** (Eid al-Adha sacrifice). It will be shown to a client as a working demo, and it is the starting point for the real build.

There is **no backend**: all data is sample data held in the browser. It must look like a finished product and run reliably on a laptop and a phone, and every main flow must work end to end without dead ends.

Work autonomously. Do not stop to ask questions. Where something is undecided, use the placeholder or default given here and keep going. Build in the order in section 13, so the most important flows are finished and polished first.

---

## 1. The product

- **One organiser (Penganjur)** runs the platform. It offers **multiple qurban programmes, all overseas (luar negara) only**: no domestic programmes.
- **Only ANGKASA members can take part.** Anyone can browse the public website. To book, a customer must **register or verify with their ANGKASA membership number and IC number**. The number is checked against the ANGKASA member list, and an OTP is sent to the contact details on that record. Non-members cannot book.
- **Payment is in full only**, by **FPX** (online banking) or **DuitNow QR**, through the official payment page in the organiser's name. No instalments.
- **Members arrive in one of two ways:**
  - from a **search engine or directly**, or
  - through a **referral link or referral code** from an **Agent (Agen)**.
- **Agents are co-operatives (koperasi) registered under ANGKASA, and only those.** Individuals, yayasan, NGOs, associations and mosques cannot be agents. A co-operative applies with its ANGKASA registration number, which the Platform Admin checks before approving.
  - They must **apply and be approved by the Platform Admin** before their links work.
  - They earn a **commission as a percentage of each paid booking** that came through their link or code.
  - Agents **only share links and QR codes**. They do not book for members and never handle money.
- **Implementers (Pelaksana)** are the overseas field partners. They upload photos and videos by animal tag, update statuses and submit distribution reports.
- **Members can check the status of their qurban at any time** and see the photos, videos, distribution report and certificate. They can do this through a private link, or by signing in to "Akaun saya" with their membership number and an OTP.

### Roles and their portals

| Role | Who | Portal |
|---|---|---|
| **Ahli ANGKASA** (member, the customer) | Verified ANGKASA members | Public website, member verification, booking, "Akaun saya" (bookings, status, media, certificates) |
| **Platform Admin** | The platform owner or system administrator | `/admin`: ANGKASA member list and verification, agent approvals, commission, users and roles, payment settings, reports, audit |
| **Penganjur** (organiser) | The organiser's team | `/penganjur`: programmes, animals, bookings and payments, member participation, agent performance, commission payouts, implementers |
| **Agen** (agent co-operative) | Approved co-operatives under ANGKASA | `/agen`: referral links and QR, referred transactions, commission earned and paid |
| **Pelaksana** (implementer) | Overseas field partners | `/pelaksana`: phone app for animals, status updates, media upload, distribution reports (offline-capable) |

Platform Admin and Penganjur may turn out to be the same organisation. Build them as two separate portals with a persona switcher.

---

## 2. Tech stack and setup

- **Vite + React + TypeScript**
- **Tailwind CSS**, with the brand tokens in section 3
- **React Router**
- **Zustand with `persist` (localStorage)** as one shared demo store, so actions flow between portals. For example:
  - a member's paid booking appears in the Penganjur, Agen and Admin dashboards
  - an admin approving an agent makes that agent's link work
  - a status update by the Pelaksana appears in the member's account
  - a member list imported by the admin changes who can verify
- **TanStack Query** for all data fetching through the data access layer (see "Data access layer" in section 5), and **idb-keyval** for the offline upload queue
- **react-helmet-async** for page titles, meta descriptions and Open Graph tags, because members come from search engines
- **lucide-react** for icons; no emoji anywhere in the UI
- **Recharts** for charts
- **vite-plugin-pwa** for a manifest so the Pelaksana app can be added to a phone's home screen
- Must build to a static site (`npm run build`) for Vercel or Netlify, and run with `npm run dev`.

Folder outline:

```
src/
  app/            router, layouts, providers, route guards (member-verified, role)
  brand.ts        name, colours, contact constants
  data/           typed seed data (incl. ANGKASA member list)
  store/          zustand store, actions, selectors
  api/            data access layer: types.ts, mock/*, http/*, index.ts (switch)
  lib/            money, dates, ids and tokens, commission calculator,
                  referral attribution, member verification, validators
  components/     shared UI
  portals/
    public/       website, programme pages, member verification, booking,
                  payment, status, akaun saya
    admin/
    penganjur/
    agen/
    pelaksana/
  demo/           persona switcher, demo guide, reset
```

---

## 3. Brand, look and language

- **Name:** `Korban Kasih` (in `brand.ts`). Domain shown in links: `korbankasih.com`.
- **Tagline:** "Program qurban luar negara khas untuk ahli ANGKASA".
- **Theme:** inspired by Biro Angkasa's colour scheme, **without using the ANGKASA or Biro Angkasa logo**. The word "ANGKASA" appears only as plain text describing eligibility.
  - Colours sampled from the ANGKASA logo (logo blue `#0070B0`). The CSS token names stay `navy*` so code does not churn.
  - Primary blue `#0070B0`, dark blue `#004F7C` (footer and hover), muted blue `#2A84B8` (decorative only, never body text)
  - Accent amber `#F2A900` for main calls to action, with dark text `#0D2436` on it. *Pending client feedback: keep amber, or go blue-only.*
  - Background `#F5F8FB`, cards `#FFFFFF`, borders `#DCE6EF`, light blue tints `#E8F2F9` and `#C8DDEC`
  - Text `#0D2436`; secondary text `#435A6E` and `#566B7E`
  - Success `#E3F2EA` with text `#1E6B45`; warning `#FFF1D6` with text `#7A5410`; danger `#FDECEA`, border `#F2B8B5`, text `#8A1C14`
- **Font:** Plus Jakarta Sans (400–800) for everything; headings at 800 weight with slight negative letter-spacing.
- **Logo:** a simple primary-blue rounded square with an amber heart (inline SVG); the wordmark "Korban Kasih" sits beside it. *Pending client confirmation on whether the ANGKASA logo (`public/angkasa-caps.png`) may be used; until then it is not shown.*
- **Style:** clean, institutional, trustworthy. Use 12px button radius, 16px cards, generous whitespace, and no gradients. Image areas are tinted placeholder boxes labelled with what goes in them, such as "Video sembelihan K-012".
- **Language:**
  - Bahasa Melayu for the public site, member screens, Admin, Penganjur and Agen.
  - English for the Pelaksana app, with an "EN · BM" switch (overseas partners).
- **Formats:** money as `RM 1,250.00` using `Intl.NumberFormat('ms-MY', {style:'currency', currency:'MYR'})`. Dates in Malay, e.g. `14 Dis 2026`. Season label: `Aidiladha 1448H`.
- **Accessibility:**
  - use real buttons, links and labels
  - make focus visible
  - meet 4.5:1 contrast
  - keep touch targets at least 44px
  - make everything work at 375px width
- **Trust elements:**
  - An anti-scam notice wherever payment happens: **"Korban Kasih tidak menerima bayaran ke akaun peribadi atau akaun agen. Bayar hanya melalui halaman bayaran rasmi atas nama [NAMA PENGANJUR]."**
  - The organiser's name, registration number and collection licence (placeholders) shown in the footer, on programme pages, on the payment page and on receipts.
  - An **"Ahli ANGKASA disahkan"** (verified member) chip in the header once a member is verified.
  - An "Agen disahkan" chip when the member arrived through an approved agent's link.
  - A WhatsApp contact button using a plain `https://wa.me/60XXXXXXXXX` link (no API).

---

## 4. Demo controls

- **Persona switcher:** a small collapsible pill at the bottom-left, styled as a demo tool ("Mod demo"). Personas:
  - Pelawat (guest, not verified)
  - Ahli ANGKASA: Siti Aminah binti Omar (verified, has past bookings)
  - Platform Admin
  - Penganjur
  - Agen: Koperasi Guru Selangor Berhad (KGS01)
  - Agen: Koperasi Jururawat Malaysia (KJM03)
  - Pelaksana: Kemboja partner
- **"Reset data demo"** button that restores the seed data.
- **`/demo` guide page** listing the scripts in section 12, each with a "Mulakan" button that sets the persona and opens the starting screen.
- **The guide page lists the sample membership numbers:**

| Membership no. | IC | Result |
|---|---|---|
| `AGK-100245` | `850312-10-5524` | Active member, Siti Aminah binti Omar |
| `AGK-100388` | `900101-14-5521` | Active member, Ahmad Fauzi bin Rahim |
| `AGK-100977` | `780220-08-6612` | **Membership inactive** |
| `AGK-999999` | any | **Not found** |
| `AGK-100245` | `000000-00-0000` | **IC does not match** |

- **Mock rules** stated on the guide page:
  - every OTP is **123456**
  - the FPX bank page and the DuitNow QR page each have **Berjaya / Gagal** buttons
  - the Pelaksana app has an **Online/Offline** toggle
  - the membership number format (`AGK-` plus 6 digits) is a placeholder until ANGKASA confirms the real format
  - all figures, countries and names are sample data

---

## 5. Data model and seed data

### Entities

- **`AngkasaMember`** (the ANGKASA member list, imported by Admin):
  - membership no. (placeholder format `AGK-######`, validated by a configurable regex in Settings)
  - IC no. (stored and shown masked, e.g. `850312-**-**24`), full name
  - koperasi / organisation name (optional), email, phone
  - membership status: `aktif` | `tidak_aktif`
  - date of last list update
- **`MemberAccount`** (a member who has verified on Korban Kasih):
  - membership no., linked `AngkasaMember`, verified time
  - preferred email and phone; the verified ones come from the ANGKASA record and the member can add a different email for receipts
  - marketing consent
  - saved participant names, for rebooking
- **`Organiser`** (exactly one): name `[NAMA PENGANJUR]`, registration no., collection licence no., address, bank account (masked), contact.
- **`Programme`:**
  - fields: id, slug (e.g. `kemboja-2027`), title, country, region/description, cover placeholder, implementer id
  - dates: slaughter dates, opening date, closing date
  - quota of cattle and goats
  - packages
  - status: `draf` | `dibuka` | `ditutup` | `selesai`
  - SEO title and description
- **`Package`:** type (`bahagian_lembu` = 1/7 cow, `seekor_lembu` = 7 shares, `kambing`), price (RM), quota, sold.
- **`Animal`:**
  - tag (e.g. `K-012`), type, programme id, shares filled (n/7 for cattle), cost in local currency (optional)
  - status: `mengisi` | `penuh` | `disembelih` | `diagihkan`
  - implementer id, media list
- **`Agent`:**
  - organisation fields: code (e.g. `KGS01`), organisation name, **ANGKASA registration no. (required)**, SKM / co-operative registration no., state, estimated members
  - contact person (name, position, phone, email), organisation bank account (masked)
  - documents, each with a status
  - status: `menunggu` | `aktif` | `ditolak` | `digantung`
  - commission rate (default or special), approval date and who approved
- **`ReferralLink`:** agent code, target (all programmes or one programme), URL, clicks, verifications started, bookings paid, sales.
- **`Booking`:**
  - reference `KK27-0142` and **random tracking token** (e.g. `k7f3x9`), giving the status URL `/s/KK27-0142-k7f3x9`
  - **membership no. of the booking member** (required)
  - programme, package, quantity, participant names (one per share; `(arwah)` supported; participants can be family members and don't need to be ANGKASA members themselves)
  - payer = the verified member: name, phone, email
  - **source:** `carian_terus` (search or direct) or `rujukan_agen`, plus agent code
  - payment method (`FPX` | `DuitNow QR`), FPX bank name
  - status: `menunggu_bayaran` | `dibayar` | `gagal` | `tamat_tempoh` | `dibatalkan` | `dipulangkan`
  - animal allocation (tag and share number), created time, payment expiry (48 hours)
- **`Payment`:** booking ref, amount, method, bank, gateway reference, time, status. **Full payment only.**
- **`Commission`:** booking ref, agent code, base amount, rate, amount, status (`terkumpul` | `dalam_bayaran` | `dibayar` | `ditarik_balik`), payout id.
- **`CommissionPayout`:** id (`BK-2026-014`), agent, period, amount, booking count, status (`dijadualkan` | `dibayar`), paid date, statement.
- **`Implementer`:** organisation name, country, contact, login email, assigned programmes.
- **`MediaItem`:** animal tag, type (video/photo), placeholder label, uploaded by, time, upload state (`dimuat_naik` | `menunggu_internet` | `memuat_naik`).
- **`DistributionReport`:** programme, village or location, date, estimated families, meat packs, animals involved, 3–5 photos, submitted by, queued-offline flag, reviewed flag.
- **`StatusEvent`:** booking or animal, status, time, by whom.
- **`VerificationAttempt`:** membership no., time, result (`berjaya` | `tidak_dijumpai` | `tidak_aktif` | `ic_tidak_padan` | `otp_gagal`), source (direct or agent code). Used for admin reports and rate limiting.
- **`MemberListImport`:** file name, time, rows, added, updated, deactivated, errors, by whom.
- **`User`:** name, email, role (`admin` | `penganjur` | `agen` | `pelaksana`), linked entity.
- **`AuditLog`:** time, user, action (e.g. "Import senarai ahli ANGKASA: 48,210 rekod", "Luluskan agen KGS01", "Tukar kadar komisen 5% → 6%"), detail.
- **`Settings`:**
  - **membership:** number format regex (`^AGK-\d{6}$`), IC also required (on), OTP channel (email; SMS later), verification mode (`senarai_diimport` now; `API ANGKASA`, shown as "akan datang"), maximum failed attempts before a 15-minute lockout (5)
  - **commission:** default rate (5%), payout schedule (monthly), minimum payout (RM 100)
  - **payment:** link validity (48 hours), methods enabled (FPX, DuitNow QR), gateway settings, recipient name
  - **contact:** WhatsApp number, anti-scam text

### Seed data

All of it is sample data and must look realistic.

- **ANGKASA member list:** generate about **500 members** programmatically, plus the 5 fixed test records in section 4. Include a koperasi name on about 70% of them (e.g. Koperasi Guru Selangor Berhad, Koperasi Kakitangan Kerajaan Johor, Koperasi Jururawat Malaysia, Koperasi Peneroka Pahang). The admin dashboard shows the count as if it were the full list ("48,210 ahli") with a "sampel demo" note.
- **Member accounts:** about 150 verified members, including Siti Aminah with 2 past bookings (one in season 1447H).
- **Programmes:**
  - Qurban Kemboja 2027, Qurban Bangladesh 2027 and Qurban Tanzania 2027, all `dibuka`
  - Qurban Somalia 2027, `draf`
  - Sample prices: 1/7 cow RM 350–450, a whole cow at 7× the share price, goat RM 650–850.
- **Animals:** 40–60 across programmes, in mixed statuses.
- **Agents:**
  - Koperasi Guru Selangor Berhad (KGS01), Koperasi Kakitangan Kerajaan Selangor (KKS02), Koperasi Jururawat Malaysia (KJM03, special rate 6%) and Koperasi Pesara Kerajaan Malaysia (KPK04), all active, each with an ANGKASA registration no. (placeholder)
  - Koperasi Peneroka Felda Berhad (KPF05), suspended
  - Two applications pending: Koperasi Kakitangan Kerajaan Johor Berhad, and Koperasi Polis Diraja Malaysia Berhad
- **Bookings:** about 200, generated with roughly 55% search/direct and 45% referral. Mix FPX (~60%) and DuitNow QR. Include some failed, pending, expired and one refunded (with its commission reversed). Every booking has a membership number.
- **Verification attempts:** about 300, mostly successful, with some not found, inactive and IC mismatch.
- **Commissions and payouts:** derived from the bookings. One past payout is paid; the current month's are scheduled.
- **Implementers:** one per country.
- **Distribution reports:** 3.
- **Users:** one per persona.

### Member verification (`lib/member.ts`)

1. Validate the format: the number must match the regex, and the IC must be 12 digits (`######-##-####`).
2. Look up the member list by membership number.
   - Not found → "Nombor keahlian tidak dijumpai. Semak semula atau hubungi koperasi / ANGKASA anda."
   - Found but `tidak_aktif` → "Keahlian anda tidak aktif. Sila hubungi ANGKASA untuk mengemas kini keahlian."
   - IC doesn't match → "No. kad pengenalan tidak sepadan dengan rekod keahlian." This counts towards the lockout.
3. Send an OTP to the email (and the masked phone) on the ANGKASA record, e.g. "Kod dihantar ke s***a@gmail.com". In the demo the code is 123456.
4. Correct OTP → create or update the `MemberAccount`, mark the session verified, and remember it for 30 days on this device.
5. Five failed attempts → 15-minute lockout message.
6. Every attempt is written to `VerificationAttempt`.

### Commission calculator (`lib/commission.ts`)

- `commission = paid booking amount × agent rate`, where the rate is the agent's special rate or else the default.
- Commission is earned only when the booking is **paid**.
- If a booking is refunded, its commission becomes `ditarik_balik` (reversed).
- A payout sums the commission earned in a period. A balance under the minimum rolls over to the next month.

Every screen uses this calculator, so the figures match across portals.

### Referral attribution (`lib/referral.ts`)

- `?ref=CODE` on any public URL is stored for **30 days** (localStorage).
- A code can also be typed at checkout if there was no link.
- Only **active** agents are credited.
  - A suspended or unknown code shows a notice ("Kod rujukan tidak sah atau tidak aktif"), and the booking is recorded as search/direct.
- One booking credits one agent.
- The last valid link clicked wins.
- The agent is credited on paid bookings only. A member's verification does not lock them to an agent.

### Data access layer (ready for the real backend)

The real system will be a **Laravel REST API with a MySQL database**. Build the prototype so that switching from mock data to the real API changes **only one folder**, not the screens.

- **Screens never touch the store directly for data.** All reads and writes go through async functions in `src/api/`, one file per area:
  - `auth.ts`, `members.ts`, `programmes.ts`, `bookings.ts`, `payments.ts`, `status.ts`
  - `agents.ts`, `commissions.ts`, `animals.ts`, `media.ts`, `reports.ts`, `admin.ts`, `settings.ts`
- **Every function returns a `Promise`** and has the shape the real endpoint will have. Examples:
  - `verifyMember({ membershipNo, ic }) → { otpSentTo }`
  - `confirmOtp({ membershipNo, code }) → { token, member }`
  - `createBooking(input) → { ref, paymentUrl, expiresAt }`
  - `getStatus(refToken) → BookingStatus`
  - `listReferredTransactions(filters) → Paginated<AgentTransaction>`
- **Shared types:** request and response types live in `src/api/types.ts`. They follow the REST resource naming in the table below, use snake_case JSON field names mapped to camelCase in one adapter, and use one shape for all list endpoints (`Paginated<T> = { data: T[]; meta: { page, perPage, total } }`).
- **Two implementations behind one switch:**
  - `src/api/mock/*` reads and writes the Zustand store, with a 200–500 ms simulated delay. It returns the same error objects the API will return, e.g. `{ code: 'MEMBER_NOT_FOUND', message }` and `{ code: 'IC_MISMATCH' }`.
  - `src/api/http/*` uses a small `fetch` client against `import.meta.env.VITE_API_BASE_URL`, with a bearer token, JSON and error mapping. It's fully written but unused.
  - `VITE_API_MODE=mock|http` chooses which one is used. The default is `mock`.
- **Loading and errors:** use **TanStack Query** for all data fetching and mutations, so every screen already handles loading, error and retry states the way it will with the real API.
- **Auth:** keep the session token in one `auth` module. Demo personas simply set a mock token and role. Route guards read only from this module.
- **Payments:** model the gateway the way the real one works:
  - `createBooking` returns a `paymentUrl`; the mock FPX/DuitNow pages live at that URL.
  - On return, the app calls `getPaymentResult(ref)` rather than assuming success, because the real confirmation comes from the gateway's webhook to the backend.
- **Uploads (Pelaksana):** `requestUploadUrl(animalTag, fileMeta) → { uploadUrl, mediaId }`, then upload, then `completeUpload(mediaId)`. The mock just simulates progress. The offline queue stores pending uploads in **IndexedDB** (`idb-keyval`), not in the Zustand store, as the real app will.
- **Write `docs/api-contract.md`** listing every function in `src/api/` with its planned HTTP method and path, request type and response type. This is the contract the backend will implement. The planned endpoints:

| Area | Planned endpoint |
|---|---|
| Member verification | `POST /api/members/verify`, `POST /api/members/verify/otp` |
| Member account | `GET /api/me`, `PATCH /api/me`, `GET /api/me/bookings` |
| Programmes | `GET /api/programmes`, `GET /api/programmes/{slug}` |
| Referral | `GET /api/referrals/{code}` (validate code) |
| Booking & payment | `POST /api/bookings`, `GET /api/bookings/{ref}/payment-result`, `POST /api/bookings/{ref}/retry-payment` |
| Status | `GET /api/status/{ref}-{token}`, `POST /api/status/lookup` |
| Agent application | `POST /api/agent-applications` |
| Agent portal | `GET /api/agen/summary`, `/links`, `/transactions`, `/payouts`, `/profile` |
| Penganjur portal | `/api/penganjur/summary`, `/programmes`, `/animals`, `/bookings`, `/members`, `/agents/performance`, `/payouts`, `/implementers`, `/reports` |
| Admin portal | `/api/admin/summary`, `/members`, `/members/imports`, `/verifications`, `/agent-applications`, `/agents`, `/commission-settings`, `/transactions`, `/users`, `/settings`, `/audit-logs` |
| Pelaksana | `GET /api/pelaksana/animals`, `PATCH /api/pelaksana/animals/{tag}/status`, `POST /api/pelaksana/media/upload-url`, `POST /api/pelaksana/media/{id}/complete`, `POST /api/pelaksana/reports` |

---

## 6. Public website and member screens

All pages are responsive and SEO-ready: unique `<title>`, meta description and Open Graph tags per page, plus readable URLs. Browsing is open to everyone. **Booking requires a verified ANGKASA member.**

### 6.1 Home `/`
- **Header:**
  - logo, nav (Program, Cara ia berfungsi, Bukti, Jadi agen, Soalan lazim)
  - before verification: "Log masuk ahli" (member sign-in)
  - after verification: the member's first name with an "Ahli ANGKASA disahkan" chip and a menu (Akaun saya, Tempahan saya, Log keluar)
  - "Sertai program" (amber)
- **Hero** on primary blue:
  - an eligibility pill: "Khas untuk ahli ANGKASA"
  - headline "Qurban anda sampai ke yang memerlukan."
  - a supporting line: "Program qurban luar negara untuk ahli ANGKASA. Sahkan keahlian, bayar penuh dengan FPX atau DuitNow QR, dan terima video, laporan agihan serta sijil digital."
  - two buttons: "Sahkan keahlian & sertai" and "Lihat program"
  - three ticks: verified with your ANGKASA membership no., FPX & DuitNow QR, a video for every animal
  - a sample status card on the right
- **Eligibility strip:**
  - "Siapa boleh menyertai?": active ANGKASA members, with their membership number and IC number. Participant names can be family members or the deceased.
  - Link: "Tidak pasti nombor keahlian anda? Hubungi koperasi anda atau ANGKASA."
- **Programmes:** one card per open programme showing photo placeholder, country, closing date, price from and quota fill bar ("Lembu K-014 · 4/7 bahagian terisi"), with filter chips for all, cattle and goats.
- **How it works (5 steps):** Sahkan keahlian ANGKASA → Pilih program → Isi nama peserta → Bayar penuh (FPX / DuitNow QR) → Terima bukti.
- **"Qurban kami tahun lepas":** stat counters (animals, countries, families) and media placeholders.
- **"Jadi agen Korban Kasih"** for **co-operatives under ANGKASA only**: what they get (referral link, QR, commission on paid bookings) and a "Mohon jadi agen" button. State clearly that only co-operatives registered under ANGKASA can apply.
- **FAQ:**
  - ruling on overseas qurban (placeholder fatwa reference)
  - who can join (ANGKASA members only)
  - where to find your membership number
  - whether you can book for family members (yes, as participant names)
  - whether agent links change the price (they don't)
  - payment methods (full payment only)
  - how proof works
  - qurban for the deceased
- **Footer:** organiser details, links, WhatsApp button, and the note "Program ini khas untuk ahli ANGKASA. Bayaran penuh melalui FPX dan DuitNow QR atas nama penganjur sahaja."
- If a `?ref=` code is active, show a slim banner: "Anda menyertai melalui pautan rujukan [Agent name] · kod [CODE]" with an "Agen disahkan" chip.

### 6.2 Member verification `/sahkan-ahli`

Used both as the sign-in screen and as the first step of booking.

- **Step 1, Maklumat keahlian:**
  - Fields: **No. keahlian ANGKASA** (format hint "Contoh: AGK-100245", uppercased automatically) and **No. kad pengenalan** (auto-formatted as ######-##-####).
  - Short privacy note: "Maklumat ini digunakan untuk mengesahkan keahlian anda dengan rekod ANGKASA sahaja (PDPA)."
  - Link: "Di mana saya boleh dapatkan nombor keahlian?" (opens a help modal).
- **Step 2, OTP:**
  - "Kod 6 digit telah dihantar ke s***a@gmail.com dan 01*-***6789."
  - 6-box OTP input, resend countdown (60s), "Tukar nombor keahlian".
- **Step 3, Disahkan:**
  - Card: "Ahli ANGKASA disahkan: Siti Aminah binti Omar · AGK-100245 · Koperasi Guru Selangor Berhad".
  - Ask for a preferred email for receipts (prefilled from the record, editable, typed twice) and a phone number.
  - Optional consent to updates.
  - "Teruskan" goes back to the booking or programme the member came from.
- **Error states**, each with its own message and help: not found, inactive membership, IC mismatch, wrong OTP, locked out.
- The referral banner stays visible through verification if a code is active.

### 6.3 Programme page `/p/:slug`
- Referral banner if applicable, breadcrumb, country and season, title, description, media placeholder.
- Fact tiles: slaughter dates, closing date, quota.
- "Perjalanan qurban anda": 4 steps.
- Organiser block with registration and licence.
- **Sticky booking card:**
  - "Khas untuk ahli ANGKASA" chip
  - package options with prices, quota bar, what's included
  - **Button:** not verified → "Sahkan keahlian untuk menempah"; verified → "Tempah sekarang"
  - "Kod rujukan [CODE] akan direkodkan pada tempahan anda" when referred
- Anti-scam notice.
- When closed: "Tempahan ditutup" state. Full quota: "Kuota penuh".

### 6.4 Booking `/tempah/:slug`

Guarded by a route guard: an unverified visitor is sent to `/sahkan-ahli` and returned here afterwards. Phone-first; on desktop, keep a summary panel visible. The stepper shows "Keahlian disahkan" as a completed step 0, then 4 steps:

1. **Pilih pakej:** 1/7 cow (quantity 1–6), whole cow (7 names), or goat.
2. **Nama peserta:**
   - one field per share
   - format help ("Nama bin/binti Nama Bapa; tambah (arwah) jika telah meninggal dunia")
   - a "Guna nama saya" button for the first field
   - a gentle spelling hint, e.g. "bnti" → "binti"
   - "Pilih daripada nama lama" (saved names from past bookings)
3. **Semak & bayar:**
   - **Member block** (read-only): name, membership no., koperasi, receipt email, phone, with "Tukar e-mel".
   - **Referral code:** prefilled and locked if it came from a link, showing the agent's name; otherwise an optional field validated against active agents.
   - Summary with **full amount**, and the recipient (organiser name).
   - Choose **FPX** or **DuitNow QR**. Show the line "Bayaran penuh sahaja. Tiada ansuran."
   - Wakalah consent ("Saya mewakilkan penganjur untuk melaksanakan qurban ini bagi pihak nama-nama di atas").
   - Anti-scam notice; "Bayar RM X".
4. **Payment** (mock gateway):
   - **FPX:**
     - bank list (Maybank2u, CIMB Clicks, Bank Islam, RHB, Public Bank, Bank Rakyat, and others)
     - then a mock bank approval page with Berjaya or Gagal
   - **DuitNow QR:**
     - a QR code (draw an SVG pattern), amount, recipient name
     - countdown timer
     - "Simpan kod QR"
     - Berjaya or Gagal buttons for the demo
   - **Berjaya** → success page with the booking ref, the private status link (copy button and "Kongsi ke WhatsApp"), "Lihat di Akaun saya", and a note that the receipt was sent by email. In the store, this creates the booking and payment linked to the membership number, allocates shares to an animal (filling cattle up to 7 before opening the next tag), creates the agent commission if referred, and saves the participant names to the member's account.
   - **Gagal** → failure page: no money taken, try again or change method.
   - **Expired payment link** page (48 hours).

### 6.5 Status and proof

Members can check their status three ways:

- **Private link `/s/:ref-:token`** (no sign-in needed, for sharing with family):
  - booking ref, programme, country, participant names, overall status chip
  - **Timeline:** Bayaran diterima (method and date) → Diagih ke haiwan ("Lembu K-012 · 7/7 penuh") → Disembelih → Diagihkan
  - **Media gallery:**
    - the slaughter video and photos for *their* animal tag
    - shows "Belum dimuat naik" until the Pelaksana uploads
    - tap to open a lightbox
  - **Distribution report:** village, date, estimated families, meat packs, report photos
  - **Certificates:** one per participant name, each with "Muat turun"
  - **"Kongsi sijil & video ke WhatsApp"** (wa.me link)
  - Contact button
  - The membership number is masked here (`AGK-1***45`).
- **Akaun saya `/akaun`** (signed in with membership number, IC and OTP):
  - Profile: name, membership no., koperasi, emails, phone, consent.
  - **Tempahan saya:** all bookings grouped by season with status chips. Each opens the full status view with media, report and certificates.
  - "Tempah semula dengan nama yang sama" pre-fills the booking form.
  - Log keluar.
- **Lookup `/semak-status`:**
  - enter the booking ref plus the membership number
  - an OTP to the member's email opens the status page
  - also "Hantar semula pautan status ke e-mel saya"

### 6.6 Certificate `/sijil/:ref/:n`

A4 landscape and printable (`window.print()`), showing:
- logo and bismillah, title "Sijil Qurban"
- participant name, animal tag and share number, programme and country
- slaughter date, booking ref
- "Ditempah oleh ahli ANGKASA AGK-1***45"
- an SVG mock QR code linking to the status page
- two signature lines: the organiser's representative and the implementer

### 6.7 Email previews `/demo/emel/:type`

Rendered sample emails:
- verification OTP
- receipt and status link
- allocated to an animal
- slaughtered (video ready)
- distribution report ready, with the certificate

### 6.8 Agent application `/agen/daftar`

- Explain the programme: **only co-operatives registered under ANGKASA** can apply. Commission is a percentage of paid bookings, and the platform approves each application. Members who come through a co-operative's link still verify their own ANGKASA membership.
- **Form:**
  1. eligibility check: "Koperasi berdaftar di bawah ANGKASA?" Answering no shows "Program agen hanya untuk koperasi di bawah ANGKASA" and stops the form.
  2. co-operative details: name, **ANGKASA registration no. (required)**, SKM registration no., state, number of members, suggested code (4–8 letters and numbers)
  3. contact person
  4. organisation bank account, which must be in the organisation's name
  5. document uploads (mock): SKM registration certificate, **proof of ANGKASA registration (certificate or letter)**, bank statement, board resolution appointing the co-operative as an agent
  6. agreement to the agent terms, including never collecting qurban payments from members
- **Submit** → "Permohonan diterima" page, plus a pending record in the admin queue.

### 6.9 Other pages

- **Static pages:** Soalan lazim, Polisi (privacy under PDPA, terms, refunds, agent terms) as template text marked "templat, perlu semakan peguam", and Tentang kami.
- **Not found and invalid link** pages.

---

## 7. Platform Admin dashboard `/admin`

Desktop layout with a primary-blue sidebar. The menu:

- **Papan pemuka (dashboard):**
  - KPIs: total collected (paid), bookings, **verified members** (and % of the member list), verification success rate, % of collections from agents, pending agent applications, commission outstanding
  - Charts: collections by month; collections by source; **verification results** (success / not found / inactive / IC mismatch)
  - Recent activity (from the audit log)
  - System health placeholders: payment gateway, email service, storage and member list (last updated), each showing "Beroperasi"
- **Ahli ANGKASA (member list):**
  - Summary: total records, active, inactive, last import date.
  - **Import senarai ahli** (mock):
    - upload a CSV/XLSX
    - preview the first 10 rows and the column mapping (membership no., IC, name, koperasi, email, phone, status)
    - validation summary (added / updated / deactivated / errors with row numbers)
    - confirm
    - The import is recorded in the import history and the audit log.
  - Search members by membership no., IC (masked) or name. Each record shows its status and whether it has verified on Korban Kasih.
  - Verification mode setting: "Senarai diimport" (active) or "API ANGKASA" (disabled, "akan datang").
- **Log pengesahan (verification log):** every verification attempt with result, time, source (direct or agent code) and lockouts, with filters and CSV export.
- **Kelulusan agen (agent approvals):**
  - Queue of applications as cards: organisation, type, registration no., ANGKASA registration no. (with a "Disemak" tick once checked), members, contact person, document checklist
  - Document viewer modal (placeholder documents)
  - **Approve:** confirm the ANGKASA registration no. is valid (a "Sahkan dengan ANGKASA" tick; manual for now), set the code and commission rate (default or special), and send the approval email (mock)
  - **Reject:** with a reason
  - Approving activates the agent's links immediately across the demo.
- **Agen (agents):**
  - All agents, with status, type, verified members referred, paid sales, rate, commission outstanding and paid
  - Agent detail page: profile, documents, links, transactions, payouts
  - **"Gantung serta-merta" / "Aktifkan semula"** (suspend now / reactivate)
- **Komisen (commission):**
  - Default rate, special rates per agent, payout schedule, minimum payout.
  - A worked example (RM 1,000 → RM 50 at 5%).
  - Changes are written to the audit log and apply to *future* commissions only.
- **Transaksi (transactions):** all payments, with filters (programme, method, source, agent, status, date, membership no.), totals and CSV export.
- **Pengguna & peranan (users and roles):**
  - Users for Penganjur, Agen and Pelaksana: invite, deactivate, reset access (mock).
  - A permissions matrix (read-only table).
- **Tetapan:**
  - **membership:** number format, IC required, OTP channel, lockout rule
  - **payment:** recipient name, gateway (placeholder), FPX and DuitNow QR toggles, link validity 48 hours, a note "Bayaran penuh sahaja", sandbox/live switch (mock); saving requires a confirmation code (123456)
  - **platform:** organiser details shown publicly, WhatsApp number, anti-scam text, email sender status (SPF, DKIM, DMARC chips), season dates
- **Log audit:** a searchable list of every Admin, Penganjur and Pelaksana action.

---

## 8. Penganjur dashboard `/penganjur`

Desktop sidebar layout, focused on operations. The menu:

- **Papan pemuka (dashboard):**
  - KPIs: collected (paid) and shares, participating members, share from agents (% and RM), commission accrued (and unpaid), animals ready to slaughter
  - **Kutipan ikut sumber:** horizontal bars for search/direct vs each agent
  - **Penyertaan ikut koperasi:** top co-operatives by number of members who booked, taken from the member list's koperasi field
  - "Perlu tindakan" list: animals full and ready, failed payments, reports to review
  - Programmes table with sold/quota and status
- **Program:**
  - Programme cards (status, sold) with Edit, Links and Publish/Close actions.
  - **Create/edit programme form:**
    - country, title, slug, description, dates, quota
    - packages and prices
    - local cost per animal (optional)
    - implementer
    - media placeholders, SEO fields
    - publish toggle
  - Draft → Published makes it appear on the public site.
- **Haiwan (animals):**
  - Table by tag: programme, shares filled, implementer, **status dropdown (manual update; each row shows its own current status)**, media count, and "Senarai lafaz".
  - "Tambah haiwan" button.
  - Automatic allocation of 7 per cow happens on payment.
- **Senarai lafaz:** pick an animal for a printable sheet: tag, programme and country, numbered list of 1–7 names, date and signature lines.
- **Tempahan & bayaran:**
  - KPIs by method (FPX vs DuitNow QR); bookings awaiting payment.
  - Table: date, ref, member (name and membership no.), programme, amount, method, status, source, commission.
  - Booking detail drawer: member details, participant names, payment, status history, resend email, refund (mock, which reverses commission).
- **Ahli peserta (participating members):** verified members who booked this season: membership no., name, koperasi, bookings, total paid. Search and CSV export, respecting consent.
- **Prestasi agen (agent performance)** (read-only):
  - Each agent's clicks, verifications started, paid bookings, sales, and conversion.
  - Approval and suspension are done by the Platform Admin; show a note saying so.
- **Bayaran komisen (commission payouts):**
  - This month's payout per agent: bookings, commission, status
  - "Rekod bayaran" (record payment: date, bank reference) and "Tandakan semua sebagai dibayar"
  - Downloadable statement per agent (print view)
- **Pelaksana:** implementers by country, with invite, assigned programmes and animals, and last activity.
- **Laporan agihan:** distribution reports received, with photos; mark as reviewed, which publishes the report to members' status pages.

---

## 9. Agent dashboard `/agen`

Desktop sidebar layout that collapses to a top menu on phones. The menu:

- **Papan pemuka (dashboard):**
  - KPIs: sales from referrals (paid), commission rate, commission earned, unpaid balance with next payout date.
  - **Funnel:** link clicks → membership verifications → paid bookings.
  - Sales by programme.
- **Pautan & kod QR:**
  - The agent's links, each with Copy and **"Kongsi di WhatsApp"** (wa.me with ready-made text that mentions it is for ANGKASA members): one for all programmes, and one per open programme.
  - A QR code for each link (SVG), with PNG download (mock).
- **Bahan promosi:** downloadable poster, banner and ready-made WhatsApp text (placeholders), each with the agent's code and the line "Khas untuk ahli ANGKASA".
- **Transaksi rujukan:** referred bookings with date, ref, programme, amount, status, and commission (only when paid).
  - **Hidden from agents:** participant names, member names, membership numbers and contact details.
  - Filter and CSV export.
- **Bayaran komisen:** payout history and statements.
- **Profil organisasi:** organisation details, contact person, bank account (masked; changes need admin approval), documents.
- **Pending state:** an agent whose application is still `menunggu` sees "Permohonan sedang disemak" instead of the dashboard.
- **Suspended state:** a suspended agent sees a notice that their links are inactive.

---

## 10. Pelaksana dashboard `/pelaksana`

Phone-first PWA layout with a bottom tab bar (Animals, Upload, Report, Profile). English UI with an "EN · BM" switch.

- **Sign in:** email and password (any value works), and a "Add to Home screen" tip.
- **Dashboard / Animals:**
  - Today's summary chips (ready, slaughtered, filling).
  - Search, or **scan a tag** (mock camera modal).
  - Animal cards by tag with status chips, grouped by day.
- **Animal detail:**
  - Tag, programme, names count.
  - **"View names for lafaz"** (the 7 participant names, large type; no membership numbers).
  - **Status buttons:** Ready → Slaughtered → Distributed.
  - **Record video / Take photo** (mock), which adds files to the queue.
  - **Upload queue** with progress per file.
  - Note: "Read all 7 names clearly in the video."
- **Online/Offline toggle:**
  - Offline shows a banner "Offline · saved on phone, uploads automatically", and queued items show "Waiting for internet".
  - Switching back online animates the uploads and updates the store, so members' status pages show the media.
- **Distribution report:**
  - Fields: village or location, date, estimated families, meat packs, animals involved (chips), and 3–5 photos with a counter.
  - Photo guide: "show the distribution scene from a distance; avoid close-up faces, especially children".
  - Submit, which is queued when offline.
- **History:** submitted reports and uploads.

---

## 11. Rules the demo must respect

- **Only verified, active ANGKASA members can book.** Every booking carries a membership number. Unverified visitors can browse but are sent to verification before booking.
- Verification needs a matching membership number **and** IC **and** a correct OTP. Inactive members and IC mismatches are refused with the right message. Five failures trigger a 15-minute lockout.
- **Full payment only** (FPX or DuitNow QR). No instalment option appears anywhere.
- Participant names can be anyone (family members, the deceased). Only the booking member must be an ANGKASA member.
- Only `dibuka` programmes appear publicly. Closed or full programmes can't be booked.
- A referral is credited only to an **active** agent, and only on **paid** bookings. A refund reverses the commission.
- **Agents never see** participant names, member names, membership numbers or contact details. Implementers see participant names only (for lafaz).
- Cattle shares fill an animal up to 7 before the next tag opens. A whole-cow booking takes a fresh animal.
- Status page URLs use the random token, and mask the membership number. A wrong token shows "Pautan tidak sah".
- Members only see media and reports for their own animal and programme. Distribution reports become visible after the Penganjur marks them reviewed.
- Every money figure comes from the same calculators, so the Admin, Penganjur and Agen totals agree.
- Every member list import, approval, suspension, rate change and settings change writes an audit log entry.

---

## 12. Demo scripts

Put these on `/demo`. Each must work end to end.

1. **Member from search:**
   1. As a guest, open Qurban Kemboja and click "Sahkan keahlian untuk menempah".
   2. Enter `AGK-100388` / `900101-14-5521`, OTP 123456, and confirm the receipt email.
   3. Book 2 shares (one name with "(arwah)") and pay by **FPX** (Maybank2u → Berjaya).
   4. See the success page, then open the status link.
2. **Referred member:**
   1. Open `/p/tanzania-2027?ref=KGS01` and see the referral banner.
   2. Verify as `AGK-100245` and book a whole cow (7 names).
   3. Pay by **DuitNow QR** → Berjaya.
   4. Switch to **Agen KGS01**: the booking and its commission appear, with no names or membership numbers.
3. **Verification failures:** try `AGK-999999` (not found), `AGK-100977` (inactive), then `AGK-100245` with a wrong IC (mismatch). Then switch to **Platform Admin** and see all three in the verification log.
4. **Implementer to member:**
   1. As **Pelaksana**, open the animal from script 1 and mark it Slaughtered.
   2. Record a video and photos, go Offline, submit a distribution report, then go Online.
   3. As **Penganjur**, mark the report reviewed.
   4. As the member, open Akaun saya → the booking: the video, photos, report and certificate are there. Print the certificate.
5. **Member list import:**
   1. As **Platform Admin**, import a mock CSV that adds `AGK-100500` (Nur Hidayah binti Kassim).
   2. Review the preview and confirm.
   3. As a guest, verify with `AGK-100500`: it now works.
6. **Agent onboarding:**
   1. As a guest, apply as an agent ("Koperasi Peneroka Pahang Berhad", code KPP06).
   2. Switch to **Platform Admin**, review the documents and approve it at 5%.
   3. Open a link with `?ref=KPP06` and the banner shows the new agent.
7. **Suspension:**
   1. As **Platform Admin**, suspend KJM03.
   2. Open a KJM03 link: the notice shows, and the booking is recorded as search/direct.
8. **Organiser operations:**
   1. As **Penganjur**, create and publish "Qurban Somalia 2027"; it appears on Home.
   2. Update an animal status from the dropdown.
   3. Print a lafaz sheet.
   4. View participating members by koperasi.
   5. Record this month's commission payout for KGS01.
9. **Returning member:**
   1. Sign in as `AGK-100245` with OTP: Akaun saya shows past bookings, including season 1447H.
   2. "Tempah semula" pre-fills the names.
10. **Payment failure:** pay by DuitNow QR → Gagal → failure page → retry with FPX → success.

---

## 13. Build order

Commit after each step.

1. **Foundation:**
   - setup, brand tokens, font, layouts (Public, Portal sidebar, Phone app), shared components
   - store, seed data (incl. member list), the member, commission and referral libraries
   - **the data access layer (`src/api/` with mock and http implementations, types, `docs/api-contract.md`)**
   - route guards, persona switcher, reset, `/demo` skeleton
2. **Member core:**
   - Home, programme page, **member verification** (all states), booking stepper
   - FPX and DuitNow QR mock payment, success and failure
   - status page with media gallery and certificates, Akaun saya, `/semak-status`
3. **Role dashboards:**
   - Platform Admin (dashboard, **member list and import**, verification log, agent approvals, agents, commission, transactions)
   - Penganjur (dashboard, programmes, animals, bookings, participating members, commission payouts)
   - Agen (dashboard, links and QR, referred transactions, payouts)
   - Pelaksana (animals, detail, status, uploads, offline toggle, distribution report)
4. **Remaining features:**
   - agent application form
   - Admin users and roles, settings, audit log
   - Penganjur programme form, lafaz sheet and report review
   - email previews and promo materials
5. **Polish:**
   - SEO tags, empty states and loading skeletons
   - 375px and 1440px checks, copy review, PWA manifest
6. **Final check:**
   - Run every script in section 12 yourself and fix anything that breaks.
   - `npm run build` must pass with zero TypeScript errors.
   - Write `README.md` covering how to run it, deploy to Vercel, the demo scripts, and the test membership numbers.

---

## 14. Shared components

- **Layouts:** PublicLayout, PortalLayout (primary-blue sidebar with role label, collapsing on mobile), PhoneAppLayout (top bar and bottom tabs).
- **Controls:**
  - Button (primary blue, accent amber, outline, ghost, danger)
  - StatusChip (one central map from status to label and colour)
  - Card, StatTile, DataTable (sort, filter, search, pagination, row → drawer), Drawer, Modal, Toast
  - Stepper, Timeline, Tabs, EmptyState, Skeleton, OtpInput, FileUploadMock
  - **MembershipNoInput** (uppercase, format hint) and **IcInput** (auto-format, masked display)
- **Domain:**
  - MoneyText, DateText
  - ReferralBanner, VerifiedMemberChip, VerifiedAgentChip, EligibilityNotice, AntiScamNotice
  - ShareLinkCard (copy, QR, WhatsApp), QrCode (SVG)
  - MediaGallery (with lightbox), CertificateView, EmailPreviewFrame
  - ImportPreviewTable (column mapping and validation summary)
- **Charts:** bar and funnel in brand colours.

---

## 15. Out of scope

- a real backend, database, authentication or ANGKASA API integration
- a real payment gateway, email/SMS OTP, WhatsApp API or file storage
- real PDF generation (use print views)
- real offline sync (simulate it)
- instalments, domestic programmes, non-member bookings, multiple organisers, and agents booking for members
- third-party scripts other than Google Fonts

## 16. Definition of done

- `npm run dev` and `npm run build` work with zero TypeScript errors.
- All 10 demo scripts in section 12 run end to end without dead links or console errors.
- **No booking can be made without a verified, active ANGKASA membership.**
- No screen reads or writes the demo store directly; all data goes through `src/api/`. Setting `VITE_API_MODE=http` compiles, and `docs/api-contract.md` lists every endpoint.
- All five roles have complete, working dashboards: Platform Admin, Penganjur, Agen, Pelaksana, and the member area (Akaun saya and status).
- Every route works at 375px and 1440px.
- Actions in one portal show up in the others, persist across reloads, and "Reset data demo" restores the seed.
- No lorem ipsum. Copy is natural Malay (English in the Pelaksana app). Every undecided business value is shown as a placeholder or labelled sample data.
