# Proposal: syncing the Cahaya Care Global profile into the app

Status: **built** on 2026-12-18 (frontend, mock API and contract; `backend/` still to implement). See `docs/progress.md` for what changed.

**Client decisions (18 Dec 2026), replacing the options in §2:**
1. The platform keeps the name **Korban Kasih**; Cahaya Care Global is the organisation (NGO) behind it.
2. Agents are labelled **Ejen** (not "Rakan Kolaborasi").
3. 1448H has **one country: Chad**, Central Africa.
4. Branding and content are **admin-editable** (not a static setup).
5. Address: **No 11-1F** Pinggiran Mutiara Utama.
6. Real photos will be supplied, so every image section is uploadable and nothing illustrative is seeded.
7. Registration no., licence no., e-mail, bank details and prices will be set up later.

Still open: the registered entity name ("CC GLOBAL EMPIRE" vs Cahaya Care Global), and consent for people, representatives, partners and letters (seeded as private where relevant).

Sources reviewed (both are PowerPoint exports in which every page is a single flattened JPEG, so no text can be extracted):

- `docs/profiles/PROFIL SYARIKAT UMUM CCG.pdf`, 15 pages: the company profile.
- `docs/profiles/Closing Kit Agent.pdf`, 13 pages: the sales kit for agents ("Rakan Kolaborasi").

The PDFs show that the organiser is **Cahaya Care Global (CCG)** and that its flagship programme is **Korban in Chad**. The app today has placeholders for the organiser (`[NAMA PENGANJUR]` in `frontend/src/brand.ts`), a heart-in-circle SVG logo, a green and gold theme, and seed programmes in Kemboja, Bangladesh, Tanzania and Somalia.

---

## 1. Inventory: what the PDFs contain

### 1.1 Identity and brand

| Item | Value in the PDFs | Where in the app today |
| --- | --- | --- |
| Organisation name | Cahaya Care Global (CCG) | `brand.organiser.name` = placeholder |
| Logo | Gold hands holding a red, blue and white globe, with "CCG / CAHAYA CARE GLOBAL" below | `LogoMark` SVG in `components/domain.tsx` |
| Programme name | "Program Korban Cahaya Care Global" | `brand.name` = "Korban Kasih" |
| Main slogan | **Bersama Membina Ummah Lebih Baik** (on every page) | `brand.tagline` = "Program qurban luar negara untuk semua" |
| Other slogans | "Ibadah • Amanah • Manfaat Berterusan", "Satu Ibadah. Sejuta Manfaat.", "Dari Ummah, Untuk Ummah", "Satu Ummah, Seribu Harapan", "Ilmu · Amal · Ihsan, Untuk Kemanusiaan", "Bersama, kita sampai lebih jauh." | none |
| Areas of work | Kebajikan, Pendidikan, Dakwah, Khidmat Sosial, Institusi Agama | none |
| Telephone | 019-277 1779 | `brand.organiser.phone` = `03-XXXX XXXX`; WhatsApp = `60XXXXXXXXX` |
| Address | No 11-1F Pinggiran Mutiara Utama, Mutiara Gombak, KM 11 Jalan Gombak, 53100 Kuala Lumpur | `brand.organiser.address` = placeholder |
| Email, website, registration no., collection licence no., bank account | **Not in either PDF** | placeholders |

Palette sampled from the pages:

| Role | Hex (sampled) | Current token |
| --- | --- | --- |
| Primary green (bars, headings) | `#085233` | `--color-forest` `#1F5135` |
| Deep green (footer bands) | `#072D1E` | `--color-forest-dark` `#14361F` |
| Royal purple (second heading line, misi bars, number badges) | `#471859` (titles look about `#5B2378`) | **none** |
| Lavender surface (Visi and Misi boxes) | `#F0EAF6` | **none** |
| Gold (frames, icons, logo hands) | about `#C9A24A` | `--color-gold` `#C9962E` |
| Off-white page | `#F6F7F5` / `#FAFAF6` | `--color-bg` `#FBF8F1` |
| Logo red / blue | Logo only. Do not use in the UI. | n/a |

Type: headings use a heavy, high-contrast serif in all caps, and body text is serif. The app's Fraunces already fits this. No font change is needed.

### 1.2 Organisation profile content (from the company profile)

- **Objektif syarikat**: to reach and channel help to people facing financial hardship or left behind, in five areas: Pendidikan, Pembasmian Kemiskinan, Dakwah & Pemerkukuhan Akidah, Perkhidmatan Sosial, Institusi Agama.
- **Visi** (company): "Melahirkan ummah yang sejahtera dan lestari."
- **Misi** (company), 5 items: membasmi kemiskinan; program dakwah; bantuan pendidikan; bantuan kecemasan bencana; menaik taraf masjid dan musolla.
- **Organisasi**, 6 people, each with a photo, education, experience and a quote:
  - Penasihat Syariah: Datuk Prof. Dr. Mohamad Akram Laldin (INCEIF; formerly ISRA; Bank Negara Malaysia Shariah Advisory Council; Ph.D. Edinburgh)
  - Managing Director: Syamsul Amri bin Ismail, known as "Ustaz Syamsul Debat" in the Closing Kit
  - Chief Operation Officer: Mohamed Asri Jaafar
  - Social Service Manager: Azlan bin Abdul Jalil
  - Program Director: Jamaluddin Hussain
  - Legal Affairs: Abdul Rahman bin Ismail
- **Wakil kami**: 17 representatives. Africa (9): Ivory Coast, Burkina Faso, Taraba (Nigeria), **Chad (Mr. Sukhairone Adoum)**, Mombasa (Kenya), Dadaab & Garissa (Kenya), Comoros, Dar es Salaam (Tanzania), Zanzibar. Elsewhere (8): Uzbekistan, Kemboja, Filipina, Rwanda, Ghana, Medan, Sulawesi, Burundi.
- **Usahasama**, korban managed for other NGOs: Al-Madinah Universiti 10k, Pertubuhan Mahabbah Malaysia 3k, EZ Qurban 17k, AQ4U 1k, Pertubuhan Kakitangan Suruhanjaya Sekuriti 10k, Nadi Sehat 2k, Pertubuhan Kakitangan Islam Maybank 5k, ICQ Global 20k, for a total of about **68,000 animals**.
- **Partner letters**:
  - High Council of Islamic Affairs Chad (CSAI), dated 15/12/2025, for Korban 2026/1447H: 27–30 May 2026, 100+ locations in 4 provinces, 450,000 recipients (90,000 families), 1,000 volunteers, 6,000 cows, commitment fee USD 160,000 paid.
  - National Council for Islamic Affairs of Chad (NCIA), dated 13/09/2026: letter of agreement for Korban 2027.
  - As-Safa Educational Foundation, Nigeria, dated 01/02/2026: supply of 10,000–20,000 animals for Korban 2027/1448H, distributed to IDP camps.
- **Aktiviti**: meeting with the Mufti of Chad (Ahmat Mahamat Annour); Korban in Dar es Salaam (systematic slaughterhouse process).

### 1.3 Closing Kit content (for agents)

| Page | Content | Best home in the app |
| --- | --- | --- |
| 1. Objektif, Visi, Misi, Nilai Teras | Programme-level objective and vision (these differ from the company's), 4 misi, 5 core values: Amanah, Ihsan, Integriti, Profesional, Prihatin Ummah | Organisation Profile |
| 2. Siapa di sebalik CCG | Penasihat Syariah and MD cards with quotes | Organisation Profile → Kepimpinan |
| 3. Kenapa pilih CCG | 6 reasons: Patuh Syariah, Penyembelih Bertauliah, Pengurusan Amanah, Agihan Tersusun, Dokumentasi Program, Kerjasama Antarabangsa | Home "Kenapa kami" and the About page |
| 4. Mengapa Chad | 6 reasons, including the formal partnership with the High Council of Islamic Affairs Chad, a large Muslim community, competitive prices, livestock supply and transparent documentation | Chad programme page |
| 5. Hukum korban di luar negara | Quote from Dr. Zulkifli Mohamad Al-Bakri; 4 principles; **Muzakarah Jawatankuasa Fatwa MKI kali ke-66 (25 Nov 2004)**: wakalah dalam korban adalah harus, and agihan daging ke negara lain adalah diharuskan | Replaces the `[RUJUKAN FATWA …]` placeholder in `faq.ts`; new "Hukum" section |
| 6. Proses pelaksanaan (5 steps) and Cara menyertai (4 steps) | Pendaftaran → Pemilihan ternakan → Penyembelihan → Pengagihan → Laporan; Pilih pakej → Daftar → Bayar → Terima pengesahan | Home "Cara ia berfungsi" and a programme-page timeline |
| 7. Faedah Rakan Kolaborasi | 5 benefits: Jana Dana Organisasi, Bahan Promosi, Pendaftaran Mudah, Kerjasama Rasmi, Sokongan Kempen; "Formula Rakan CCG" (5 steps) | `/agen/daftar` and the Home "Jadi agen" section |
| 8. Impak and Suara Mereka | 5 impact points; 3 beneficiary testimonials | Home "Bukti" section (see the warning in §5) |
| 9. FAQ | 8 questions | Merge into `faq.ts` |
| 10. Mari Kita Mulakan | **10 customer objections with answers**; "Formula Closing" in 4 steps: Dengar → Yakinkan → Sentuh Hati → Ajak Bertindak | New agent-portal page "Kit closing" |
| 11. Perhubungan | Phone and address | `brand.organiser` / Settings |

---

## 2. Decisions needed before building

1. **Brand name.** Choose one:
   - A: keep "Korban Kasih" as the platform name, with CCG shown as the organiser.
   - B: rebrand the site to CCG, for example "Korban CCG" at `korban.cahayacareglobal.com`.

   The PDFs and agent materials all say "Program Korban Cahaya Care Global", so agents and customers would see two names under A. **Recommendation: B.** It is cheap because the name lives only in `brand.ts`, but the domain, e-mail sender (SPF/DKIM/DMARC) and SEO copy follow from it.
2. **Agent label.** CCG calls agents "Rakan Kolaborasi". The app says "Agen" throughout, including in routes and roles. Recommendation: keep the code and routes as they are and change only the display label to "Rakan Kolaborasi" through one constant.
3. **Programme countries.** Seed and copy currently say Kemboja, Bangladesh and Tanzania. CCG's flagship is **Chad**, with Nigeria (As-Safa) and Tanzania (Dar es Salaam) also evidenced. Confirm the 1448H programme list.
4. **Configuration depth.** Choose one:
   - Static: CCG values in `brand.ts` and the seed, changed by a deploy.
   - Admin-editable: branding and profile come from the API and are edited in the portals.

   The recommendation is to do both in phases (see §4). The API shape comes first, so the editor UI can be added later without moving data again.

---

## 3. Proposed changes

### 3.1 Organisation logo

**Assets.** The only standalone logo in the PDFs is a 389×389 JPEG on a dark textured background (page 2 of the company profile). It is not usable for the header, favicon, PWA icons or print. **Request originals from CCG**: an SVG or a 1024 px transparent PNG, in three versions:
- `logo-full`: mark plus wordmark, for the header, certificate, poster and e-mail.
- `logo-mark`: the globe and hands only, square, for the favicon, PWA icons and compact headers.
- `logo-light`: a version for dark green backgrounds (footer, agent poster).

**Code.**
- `components/domain.tsx`: `Logo` / `LogoMark` render `<img src={branding.logoUrl}>` (or `logoLightUrl` when `light`) once branding is available, and fall back to the current SVG. Keep the `alt` as the organiser name.
- `frontend/public/`: regenerate `favicon.svg`, `icon-192.png` and `icon-512.png` (maskable, with safe padding) from `logo-mark`. Update `index.html` meta tags (`apple-touch-icon`, `og:image`) and the manifest in `vite.config.ts`. These are build-time, so they come from the static brand config, not the API.
- Places where the logo appears today: `PublicLayout`, `PortalLayout`, `PhoneAppLayout`, `guards.tsx`, `Certificate.tsx`, `PayoutStatementView.tsx`, `penganjur/Animals.tsx` (tags), `agen/Promo.tsx` (poster), `agen/Pending.tsx`, `pelaksana/Login.tsx`. All go through `Logo`, so a single change covers them.
- **Admin upload (phase 2):** `POST /admin/settings/branding/logo` (multipart; `variant=full|mark|light`; PNG/SVG, at most 1 MB; SVG sanitised on the server) returns `{ url }`. The files are stored in DO Spaces. Add it to the contract and the backend together.

### 3.2 UI theme

**Token changes in `src/index.css`**, keeping the current token names so no screen changes:

```css
--color-forest:       #085233;  /* was #1F5135 */
--color-forest-dark:  #072D1E;
--color-forest-hover: #063F27;
--color-forest-muted: #4F7A60;  /* keep */
--color-gold:         #C9A24A;  /* check AA for ink text on gold */
/* new: CCG's second brand colour */
--color-plum:         #5B2378;
--color-plum-dark:    #471859;
--color-plum-soft:    #F0EAF6;  /* lavender surface */
```

Use plum the way the PDFs do: for the **second line of display headings**, number badges, eyebrows and secondary cards such as Visi and Misi. It must not replace the green primary buttons, and status colours (ok, warn, bad) stay as they are. Update `brand.colors` in `brand.ts` to match, because the SVG fallback and the manifest read it.

**Runtime theming (phase 2).** Tailwind v4 compiles every colour utility to `var(--color-*)`, so the theme can be changed at runtime with no rebuild:
- New `branding` group in `Settings`: `{ primary, primaryDark, accent, secondary, secondarySoft, logoUrl, logoMarkUrl, logoLightUrl }`.
- `app/ThemeProvider.tsx` reads `getPublicSettings().branding` and sets the variables on `document.documentElement`. Derive the hover and dark shades with `color-mix(in oklab, var(--color-forest) 80%, black)` so the admin picks only three colours.
- To avoid a flash of the old theme, cache the last branding in `localStorage` and apply it from a small inline script in `index.html` before React mounts.
- Validation on save (frontend and backend): white on primary and ink on accent must both reach **4.5:1** (WCAG AA), or the save is refused with a field error.
- Admin → Tetapan gets a new tab **"Jenama"**: three logo uploads with previews, three colour pickers with live contrast badges, a tagline field and a preview card showing a button, heading and chip.

### 3.3 New Organisation Profile section

Replace the thin `/tentang-kami` page (`StaticPages.tsx › AboutPage`) with a full profile on one page, with a sticky section nav and these anchors:

| Anchor | Section | Source |
| --- | --- | --- |
| `#profil` | Hero: logo, name, slogan, the 5 areas of work, short intro | Profile p.1, CK p.1 |
| `#visi-misi` | Objektif, Visi, Misi (cards), Nilai teras (5 icons) | CK p.1, Profile p.1–2 |
| `#kepimpinan` | 6 people cards (photo, role, 2–3 credentials, quote); click for the full bio in a modal | Profile p.3–6, CK p.2 |
| `#syariah` | Penasihat Syariah, fatwa citation, the 4 ulama principles | CK p.5 |
| `#wakil` | Representatives grid grouped by region (flag, country, name) | Profile p.7 |
| `#usahasama` | Track record (8 partners, about 68k animals) and partner documents (letter thumbnails that open a PDF or image) | Profile p.8–11 |
| `#aktiviti` | Activity cards with photos | Profile p.12 |
| `#hubungi` | Phone/WhatsApp, address with a map link, e-mail, plus `OrganiserBlock` | p.13 |

Also link the profile from the footer, from the Organiser block on programme pages and from the payment page, where trust matters most.

**Data model.** A new resource, not more fields in `brand.ts`:

```ts
// src/api/types.ts
export interface OrganisationProfile {
  intro: string
  slogans: { primary: string; secondary: string[] }
  focusAreas: { icon: string; title: string; text: string }[]
  objective: string
  vision: string
  mission: string[]
  coreValues: { icon: string; title: string; text: string }[]
  whyUs: { icon: string; title: string; text: string }[]           // CK p.3
  people: { id: string; name: string; knownAs?: string; role: string; photoUrl?: string;
            summary: string; education: string[]; experience: string[]; quote?: string; order: number }[]
  shariah: { advisorId: string; ruling: { body: string; meeting: string; date: string; points: string[] };
             principles: { title: string; text: string }[] }
  representatives: { name: string; country: string; countryCode: string; region?: string;
                     continent: 'afrika' | 'asia' | 'lain'; photoUrl?: string; public: boolean }[]
  collaborations: { partner: string; animals: number; public: boolean }[]
  documents: { id: string; title: string; issuer: string; date: string; fileUrl: string;
               programmeId?: string; public: boolean }[]
  activities: { title: string; text: string; photos: string[]; date?: string }[]
  process: { title: string; text: string }[]                       // CK p.6, 5 steps
  contact: { phone: string; whatsapp: string; email: string; address: string; mapUrl?: string;
             socials?: Record<string, string> }
}
```

- Contract: `GET /organisation/profile` (public, cached), `PUT /penganjur/organisation/profile` (penganjur, audited), `POST /penganjur/organisation/media` (uploads). Update `docs/api-contract.md`, `backend/`, `src/api/{mock,http}` and the seed together, as `CLAUDE.md` requires.
- Ownership: **Penganjur** edits the profile content, since it is the organiser's own story. **Platform Admin** keeps the legal identity (name, registration no., licence no., payment recipient) and branding, which are sensitive and already in Admin → Tetapan.
- Editor (phase 2): Penganjur → new "Profil organisasi" page with tabs (Umum, Kepimpinan, Wakil, Usahasama & dokumen, Aktiviti, Hubungi), repeatable list editors, a `public` toggle on each person, representative and document, and a "Lihat sebagai umum" preview.

### 3.4 Programme pages (Chad)

Add optional per-programme fields, edited in Penganjur → Programmes:

```ts
interface Programme {
  // existing fields…
  partner?: { name: string; documentIds: string[] }     // e.g. NCIA Chad, the 2027 letter
  whyCountry?: { icon: string; title: string; text: string }[]   // CK p.4, 6 reasons
  facts?: { label: string; value: string }[]            // e.g. "Lokasi: 100+ kampung, 4 wilayah"
  gallery?: string[]
}
```

- Seed: add **`prg-td27` Qurban Chad 2027** (implementer: the Chad representative or partner, tag prefix `C-`) as the featured programme. Decide whether to keep Kemboja, Bangladesh and Tanzania (decision 3). If Tanzania stays, move its region to Dar es Salaam to match the activity page. Bump `SEED_VERSION`.
- `ProgrammePage.tsx`: render the "Mengapa {country}" grid, a partner badge linking to its document, a fact strip, and the 5-step process timeline.
- Remove the hard-coded country lists that would go stale, and derive them from open programmes: Home `<Seo>` and the hero badge, `STEPS[0]`, the About paragraph, and the WhatsApp texts and poster in `agen/Promo.tsx`.

### 3.5 Home page

- Hero: keep the layout. Add the logo and the slogan "Bersama Membina Ummah Lebih Baik", and use the plum second line on the H1.
- New section **"Kenapa pilih {organiser}"**: the 6 reasons from CK p.3, placed after Programmes.
- "Cara ia berfungsi": align the 4 steps with CK "Cara menyertai" (Pilih pakej → Isi nama → Bayar → Terima pengesahan & bukti). Keep the app's wording on payment (see §5).
- "Bukti": replace the sample numbers (`1,240 / 4 / 18,500`, labelled "angka sampel untuk demo") with real figures from CCG. The candidates below must be confirmed as **delivered** results, because the letter gives **planned** figures:
  - 6,000 lembu and 450,000 penerima (90,000 keluarga) in Chad 1447H
  - about 68,000 ekor managed for 8 NGOs
- Add a strip "Rakan rasmi: High Council of Islamic Affairs Chad · NCIA Chad · As-Safa Educational Foundation" that links to `#usahasama`.

### 3.6 FAQ and shariah content (`portals/public/faq.ts`, `StaticPages.tsx`)

- Replace the placeholder in Q1 with: *Muzakarah Jawatankuasa Fatwa Majlis Kebangsaan Bagi Hal Ehwal Agama Islam Malaysia kali ke-66 (25 November 2004) memutuskan bahawa wakalah dalam ibadah korban adalah harus, dan pengagihan daging korban ke negara lain adalah diharuskan.* Add "Disemak oleh Penasihat Syariah: Datuk Prof. Dr. Mohamad Akram Laldin" **only after he has approved the wording**.
- Add from CK p.9: "Siapa yang menerima manfaat?", "Apakah jenis haiwan korban?", "Bagaimana dengan kos penyertaan?", "Apakah manfaat penyertaan ini?" The other four (location, report, shariah, date) overlap with existing items: merge them rather than duplicate.
- Date wording: CK says "hari Tasyrik (10 – 13 Zulhijjah)". Strictly, 10 Zulhijjah is Hari Nahr and the tasyrik days are 11–13. Use "10 hingga 13 Zulhijjah (Hari Raya Aidiladha dan hari-hari tasyrik)" and have the shariah advisor confirm it.

### 3.7 Agent portal: "Kit closing" and promotion

- New route **`/agen/kit`**, "Kit closing", in the agent sidebar:
  - "Formula Closing" in 4 steps (Dengar, Yakinkan, Sentuh Hati, Ajak Bertindak) as a header strip.
  - 10 objection cards (customer objection → answer or strategy), searchable, each with a "Salin jawapan" and a WhatsApp button that uses `waShare()`.
  - "Formula Rakan" in 5 steps.
  - "Muat turun kit (PDF)", linking to the file uploaded by the Penganjur.
  - Data: `GET /agent/closing-kit` returns `{ formula[], objections[{ objection, quote, answer }], partnerFormula[], pdfUrl }`, editable by the Penganjur. Static content in the mock is acceptable in phase 1.
- `agen/Promo.tsx`:
  - The poster uses the CCG logo (light version), the slogan "Satu Ibadah. Sejuta Manfaat.", and countries taken from open programmes.
  - Add a 4th text template, "Kenapa {organiser}", built from the 6 reasons.
- `/agen/daftar` (`AgentApply.tsx`) and the Home agent section: replace the 3 benefit tiles with CK p.7's 5 benefits. Keep the "Agen tidak menerima wang" notice.

### 3.8 Settings, certificate, e-mails

- `brand.ts` / `Settings.organiser`: fill in the name, address and phone now, and leave the email, registration no., licence no. and bank account marked `[KURUNGAN]` until CCG supplies them. WhatsApp: `60192771779`, once CCG confirms that this number is on WhatsApp.
- `Certificate.tsx`: CCG logo, organiser name and registration no. Optionally add "Disahkan patuh syariah oleh Penasihat Syariah {name}", subject to his consent.
- E-mail templates (`demo/EmailPreview.tsx` and the backend mailables): logo header, CCG colours and the slogan in the footer.

---

## 4. Suggested phasing

| Phase | Scope | Touches contract? |
| --- | --- | --- |
| **0. Client inputs** | The decisions in §2 and the confirmations in §5. Collect the logo originals, the people photos at full resolution with consent, real proof photos and videos, and the partner letters as PDFs. | no |
| **1. Static sync** (about 1–2 days) | Theme tokens and plum, logo assets and icons, `brand.ts` organiser fields, FAQ fatwa, Chad programme in the seed, Home "Kenapa pilih", de-hard-coded country lists, Promo poster. The profile page reads `OrganisationProfile` from the **mock** seed. | adds `GET /organisation/profile` (read only) |
| **2. Configurable** | Admin "Jenama" tab (logo upload, colours, contrast check, runtime `ThemeProvider`), Penganjur "Profil organisasi" editor, per-programme `whyCountry` / `partner` / `facts`, backend endpoints and storage. | yes: branding settings group, profile PUT, media uploads |
| **3. Agent kit** | `/agen/kit`, closing-kit endpoint and editor, new promo templates, updated AgentApply benefits. | yes: `GET /agent/closing-kit` |

Each phase ends with the usual checks: `npm run build` with zero TS errors, `npm run lint`, the 9 demo scripts, the 375/1440 px route sweep, the `grep -ri "angkasa\|keahlian\|membership" src` check, and an update to `docs/progress.md`.

---

## 5. Issues to resolve with CCG before publishing

Some content in the PDFs should not go live as it is.

1. **Legal entity.** The Chad 2025 letter is addressed to **"CC GLOBAL EMPIRE", Lot 6049 Jalan Nilai, Sepang**, not to Cahaya Care Global in Gombak. The payment recipient name, the anti-scam text ("bayar hanya … atas nama {organiser}") and the receipts must all carry **one** registered entity name and number. Confirm which entity collects the money, and its SSM or ROS number and collection licence.
2. **Address mismatch.** The contact page says **No 11-1F** Pinggiran Mutiara Utama. The NCIA letter says "No 11-17, persiaran medvan utama, western geodeek", and the As-Safa letter says "No 11-17, Pinggiran Mutiara Utama". Confirm the address.
3. **Chad council name.** The documents use both "High Council of Islamic Affairs (CSAI)" and "National Council for Islamic Affairs of Chad (NCIA)", and the profile page 9 header says "Korban … tahun 2025" for a letter about Korban 2026/1447H. Use one name and the correct year on the site.
4. **Images that look AI-generated.** Many photos in the Closing Kit appear to be AI-generated: the beneficiary portraits with the "Suara Mereka" testimonials, the children holding CCG bags, and the market scenes. The app's whole promise is **verifiable proof**, with real video, photos and distribution reports per animal. Using illustrative images or composed testimonials in the "Bukti" section would undercut that, and could mislead donors. Use only real field media there, ideally from Pelaksana uploads, and either label illustrations as such or keep them out of the app. Testimonials should be real, attributed with consent and dated.
5. **Consent for people and partners.**
   - Staff photos and bios: get written consent to publish.
   - The Legal Affairs bio mentions election-law advice to political parties. Consider leaving it off a charity site to stay politically neutral.
   - Quoting Dr. Zulkifli Al-Bakri (former minister) with his photo implies endorsement. Cite the fatwa and the public statement in text, and do not use his photo without permission.
   - The 17 representatives include people in areas with security risks, such as Dadaab and Garissa in Kenya. Default to showing the country only, with names and photos as an opt-in (`public` flag).
   - The 8 "Usahasama" partners include recognisable institutions, such as the staff associations of Maybank and Suruhanjaya Sekuriti, and other korban brands such as EZ Qurban and AQ4U. Get their agreement before listing them publicly.
   - Partner letters show signatures and phone numbers. Publish redacted copies, or show the summary with "dokumen asal boleh disemak atas permintaan".
6. **Copy that conflicts with how the app works.** The Closing Kit says or implies the following, and the app intentionally does otherwise:
   - "Lengkapkan borang penyertaan melalui agen CCG": in the app, agents only share links and never book on someone's behalf.
   - "Lakukan pembayaran melalui akaun rasmi CCG": the app takes payment through the FPX/DuitNow gateway only and warns against bank transfers. Reword this as "halaman bayaran rasmi".
   - Objection 6, "Kami boleh menyimpan penyertaan anda buat sementara waktu": the app holds a booking only during the payment window (48 h link). Agents cannot hold places.
   - Objection 1, "harga … lebih murah", and Mengapa Chad #3, "harga yang lebih murah": comparative price claims. Keep them factual, or drop them from the public site.

   Reword these in the in-app Kit closing, and ask CCG to update the PDF so agents get one consistent message.
7. **Missing data.** The PDFs have no email, website, social links, registration or licence number, bank details or 1448H prices. The app cannot go live without the identifiers and prices.
