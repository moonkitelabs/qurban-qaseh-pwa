# Proposal: Halaman Ejen (agent landing page)

Status: **phases 1–3 built** on 2026-12-19 (public page and links; editing, review, uploads; share card, poster, demo script 10). Date: 2026-12-19.

**Decisions (client, 19 Dec 2026):** every recommendation in §9 was accepted: `/e/{CODE}` links, review before publishing, opt-in WhatsApp, images and text on the platform theme, ejen choose programmes, logo and tagline required.

**Change from the plan:** `GET /agents/{code}/page` does not record clicks, so it can be cached. The page calls the existing `GET /referrals/{code}` once per open to record the click.

## 1. Goal

An ejen's referral link opens **their own page**: who the organisation is, why they support the programme, and the programmes they promote, with a clear way to book. The page is built from a **fixed template** that the ejen fills with text and images (logo, cover, gallery). They supply this content when they apply, and can update it later from the ejen portal.

## 2. How it works today

| Part | Today |
| --- | --- |
| Link | `/p/{slug}?ref=CODE` or `/?ref=CODE` (`api/mock/agents.ts` builds it) |
| Capture | `app/ReferralCapture.tsx`: validates the code (records a click), stores it for 30 days (`lib/referral.ts`), last link wins, removes `?ref` from the address bar |
| What the customer sees | The normal programme or Home page with `ReferralBanner` (organisation name only) |
| Application | `/agen/daftar`, 4 steps: org type, organisation (name, reg. no., state, members, code), contact and bank, documents and terms. Nothing public-facing |
| Agent data | `Agent` (`api/types.ts`): identity, contact, bank, documents, status, rate. No logo, text or images |

## 3. Proposed customer experience

**New URL:** `/e/{CODE}`, for example `korbankasih.com/e/KGS01`. It is short, fits a QR code, and is already unique.

- A programme-specific link becomes `/e/KGS01/chad-2027`. It opens the same ejen page with that programme highlighted at the top.
- **Old links keep working.** `/p/chad-2027?ref=KGS01` and `/?ref=KGS01` still attribute as today, because posters and QR codes are already printed. Those pages also gain a small "Dikongsi oleh Koperasi Guru Selangor · Lihat halaman" strip that links to the ejen page.
- Opening `/e/{CODE}` counts as a click and sets the referral, using the same rules as `?ref`. Every "Tempah" button then books with the referral attached.

**Page template.** The layout is fixed; the ejen fills the slots and the platform supplies the rest.

| # | Section | Filled by | Notes |
| --- | --- | --- | --- |
| 1 | Hero: cover image, logo, organisation name, type and state, **"Ejen sah" chip**, tagline | Ejen (cover, logo, tagline); platform (name, type, state, verified chip) | The name and type come from the approved application. The ejen cannot edit them freely |
| 2 | "Mesej daripada kami": why we support this qurban (short text, optional signatory name and position) | Ejen | 600 characters maximum |
| 3 | Programmes promoted: cards from the **live programme data** (price, quota, closing date), each with an optional ejen note ("Untuk ahli koperasi dan keluarga") | Ejen chooses which programmes and adds notes; platform supplies the data | The ejen can never change prices or quota. A programme that closes or fills hides itself |
| 4 | Our community: up to 6 photos with captions | Ejen | Optional. Consent checkbox when uploading |
| 5 | Ask us: WhatsApp or phone of the contact person, social links | Ejen, opt-in | For questions only. The anti-scam text sits next to it |
| 6 | Trust strip: "Dilaksanakan oleh Cahaya Care Global", payment only on this site by FPX or DuitNow QR, **ejen do not receive money**, link to the organisation profile | Platform | Not editable |
| 7 | How it works (4 steps) and FAQ (short) | Platform | Reuses the Home sections |

The platform header and footer stay. Colours stay on the platform theme. The ejen only brings logo, cover and photos, so every ejen page looks equally official and a copied page cannot imitate the platform's brand.

**Inactive pages.** If the ejen is suspended or the page is taken down, `/e/{CODE}` shows the same notice as an invalid `?ref` today, plus a link to the programme list. The link no longer credits commission.

## 4. Data model

A new `AgentPage`, one per agent, holding a **published** version and an optional **draft** version:

```ts
interface AgentPageContent {
  logoUrl: string | null
  coverUrl: string | null
  tagline: string               // max 120
  message: string               // max 600
  signatory: { name: string; position: string } | null
  programmes: { programmeId: string; note: string }[]   // empty = all open programmes
  gallery: GalleryItem[]        // max 6
  contact: { showWhatsapp: boolean; whatsapp: string; showEmail: boolean; email: string }
  socials: { kind: 'facebook' | 'instagram' | 'tiktok' | 'website'; url: string }[]
}
interface AgentPage {
  code: string
  status: 'draf' | 'menunggu_semakan' | 'diterbitkan' | 'ditolak' | 'diturunkan'
  published: AgentPageContent | null    // what customers see
  draft: AgentPageContent | null        // pending changes, if any
  reviewNote: string | null             // reason for rejection or takedown
  submittedAt: string | null; publishedAt: string | null; reviewedBy: string | null
}
```

- `AgentApplicationInput` gains `page: AgentPageContent`.
- The public response, `AgentPublicPage`, contains only the published content, the organisation name, type and state, and resolved programme cards. It never includes bank details, the registration number, or the contact person unless they opted in.

**Moderation:** all content appears on the platform's domain, so it is reviewed before it goes live.

- The first version is approved together with the application, on the Admin Kelulusan ejen screen, which gains a page preview.
- When the ejen edits later, a draft is created and the **published version stays live** until Admin approves the change. The ejen can withdraw the draft.
- Automatic flags help the reviewer: bank-account-like digit runs, words such as "transfer" or "bank in" or "akaun", phone numbers inside the message text, and links outside the social allow-list.
- Admin can take a page down at any time with a reason, and that action is audited.

## 5. Changes by screen

| Who | Screen | Change |
| --- | --- | --- |
| Applicant | `/agen/daftar` | New step **"Halaman ejen"** between Organisasi and Hubungan & bank: logo, cover, tagline, message, programme choice, optional contact display, and a live preview. Only logo and tagline are required |
| Ejen | New **"Halaman saya"** (`/agen/halaman`) | Editor with the same form and preview, status badge (Diterbitkan, Menunggu semakan, Ditolak with note), "Lihat halaman", QR and share |
| Ejen | Pautan & QR, Bahan promosi | Primary link becomes `/e/{CODE}`; programme links become `/e/{CODE}/{slug}`; the poster uses the ejen logo and cover |
| Admin | Kelulusan ejen | Page preview beside the application, with flags |
| Admin | New **"Halaman ejen"** queue (or a tab under Ejen) | Pending edits (diff of draft vs published), approve or reject with note, take down |
| Customer | `/e/:code`, `/e/:code/:slug` | New page (template above) |
| Customer | `/p/:slug`, Home | Referral banner links to the ejen page |

## 6. API (contract additions)

| Function | Method & path | Notes |
| --- | --- | --- |
| `agentPages.getPublicAgentPage` | `GET /agents/{code}/page?programme={slug}` | Public, cacheable. Returns `AgentPublicPage` or `{ active: false }`. The click is recorded by `GET /referrals/{code}` |
| `agentPages.getMyPage` | `GET /agen/page` | Role `agen` |
| `agentPages.saveDraft` | `PUT /agen/page/draft` | Validation and length limits |
| `agentPages.submitDraft` / `withdrawDraft` | `POST /agen/page/submit` · `/withdraw` | |
| `agentPages.listForReview` | `GET /admin/agent-pages?status=` | Role `admin` |
| `agentPages.review` | `POST /admin/agent-pages/{code}/approve` · `/reject` · `/takedown` | `{ note }`; audited |
| `agents.submitApplication` | existing | Body gains `page` |
| `uploads.uploadFile` | `POST /uploads` | Allow role `agen` (purposes `agent_logo`, `agent_cover`, `agent_gallery`) |
| `uploads.applicationUpload` | `POST /applications/uploads` | **Unauthenticated** applicant uploads: rate-limited, images only, files stay private until the application is approved, and unused files are purged after 30 days |

## 7. Sharing previews (WhatsApp and Facebook)

The site is a client-rendered SPA, so WhatsApp link previews would show the generic site card, not the ejen's logo and name. To get a proper per-ejen card, `/e/*` needs server-generated meta tags. Two options:

- **A.** A small Vercel function or middleware for `/e/*` that fetches `GET /agents/{code}/page` and injects `og:title`, `og:description` and `og:image` into `index.html`.
- **B.** Laravel serves a share URL that renders the meta tags and redirects to the SPA.

I recommend **A**, because it keeps one URL. It can follow in phase 3; the page works without it.

## 8. Phases

1. **Model and public page:**
   - types, seed content for the 4 active demo ejen, mock API and contract;
   - `/e/:code` and `/e/:code/:slug` with attribution;
   - banner link from `/p` and Home;
   - Pautan & QR uses the new links.
2. **Editing and review:**
   - "Halaman ejen" step in the application;
   - "Halaman saya" editor with draft and published versions;
   - Admin review queue and flags; takedown;
   - uploads for `agen` and applicants; `SEED_VERSION` bump.
3. **Polish:**
   - share-card meta (option A);
   - promo poster with the ejen logo;
   - demo script 10 ("Halaman ejen": apply with page → approve → open `/e/PTM06` → book → commission).

## 9. Decisions needed

1. **URL:** `/e/KGS01` (code; recommended) or a readable slug such as `/e/koperasi-guru-selangor`. A slug can be added later as an alias.
2. **Review:** every change reviewed before it goes live (recommended), or text changes go live at once and only images are reviewed.
3. **Contact on the page:** allow an opt-in WhatsApp or phone for questions (recommended, with the anti-scam notice), or no contact at all so every question goes to the organiser.
4. **Customisation:** images and text only, on the platform theme (recommended), or let each ejen choose an accent colour.
5. **Programme choice:** ejen picks programmes (empty = all open), or always all open programmes.
6. **Required at application:** logo and tagline required, the rest optional (recommended). Existing approved ejen get a generated starter page (name, type, state, all programmes) until they fill theirs.
