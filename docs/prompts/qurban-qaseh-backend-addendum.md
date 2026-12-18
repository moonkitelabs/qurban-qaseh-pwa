# Backend addendum: features added after the Public conversion brief

You are building the Laravel API in `backend/` for the Public edition of Korban Kasih. Read these in order:

1. `docs/prompts/korban-kasih-backend-prompt.md`: the base specification (stack, hosting, payments, allocation, media, emails, tests). Written for the old membership edition.
2. `docs/prompts/qurban-qaseh-public-backend-convert.md`: the changes for the Public edition. It wins over (1).
3. **This addendum.** It wins over (1) and (2).
4. `docs/backend-plan.md`: the reviewed plan. Follow its data model (§3), build phases (§7) and tests (§9).

**`docs/api-contract.md` is the target and wins over every document above.** The reference behaviour for each endpoint is the mock function in `frontend/src/api/mock/*.ts` (each has a `METHOD /api/path` comment). Shapes are in `frontend/src/api/types.ts`, in camelCase; send them as snake_case. Record every difference in `docs/backend-notes.md`.

Work autonomously, phase by phase as in `docs/backend-plan.md` §7. Commit after each phase with its tests green. Where something is undecided, use the default in `docs/backend-plan.md` §11, make it configurable, and note it.

---

## 1. Corrections to the earlier briefs

| Earlier brief says | Do this instead |
| --- | --- |
| Front end on DigitalOcean App Platform | The front end is on **Vercel** (`frontend/vercel.json`). CORS must allow the production domain and, from env, Vercel preview URLs |
| Every Spaces object is private | Two prefixes: `public/` (public-read via CDN: logos, programme images, profile photos, approved ejen images) and `private/` (videos, report photos, documents, applicant uploads before approval, PDFs). See `docs/backend-plan.md` §5 |
| Agent fields `coop_name`, `member_count` | `org_name`, `org_type`, `registration_no`, `est_members` (contract §3.6) |
| Rate in basis points on the wire | Percent on the wire (`special_rate: 6`); store basis points if you like |
| Certificates at `/certificates/{ref}/{position}` | `/certificates/{ref}/{n}?t={token}` returning JSON (`CertificateView`); PDF optional |
| Token lifetime for customers 7 days | **30 days** (contract §1) |
| Goats: "one per booking unit" with a fixed set of packages | Programmes carry **only offered packages** (see §2.3) |
| Tag = count of animals + 1 | Tag = highest number issued, including **retired** tags, + 1 |
| Share number = cow's count | **Lowest free share number** on the cow |

---

## 2. New features

### 2.1 Organisation profile, closing kit and branding

- `organisation_profiles` and `closing_kits`: one row each, a JSON document shaped like `OrganisationProfile` and `ClosingKit`.
- Public `GET /organisation/profile` removes `public=false` people, collaborations and documents, blanks the names and photos of representatives with `show_name=false`, and adds `collaboration_totals` over **all** collaborations. Cache it for 60 seconds.
- `PUT /penganjur/organisation/profile` and `PUT /penganjur/closing-kit` replace the whole document. Validate it (field keys as in the contract), audit it, and bust the cache.
- Settings group `branding`: preset, three colours, platform logos (light and dark), organisation logo. Refuse it (422, `fields` keyed by colour) unless white on primary, `#1C2B22` on accent and white on secondary each reach a contrast of **4.5:1**. Port `contrast()` from `frontend/src/lib/color.ts`.

### 2.2 Uploads

- `POST /uploads`:
  - roles `admin` and `penganjur`; role `agen` only for the `agent_logo`, `agent_cover` and `agent_gallery` purposes;
  - JPEG, PNG and WebP for all purposes; SVG for `logo` and `agent_logo` (sanitise it); PDF for `document`; maximum 10 MB.
- `POST /applications/uploads`:
  - unauthenticated, rate-limited per IP, `agent_*` purposes only, images only, maximum 5 MB;
  - stored privately;
  - copied to public when the application is approved;
  - purged after 30 days if no application references them.
- Record every file in `uploads`.

### 2.3 Programmes and packages

- `ProgrammeInput` adds `cover_url`, `highlights[{ icon, title, text }]`, `gallery[{ id, url, caption, link_url? }]` and `partner_note`. The public programme endpoints return them too.
- `packages` holds the offered packages only: at least one, each with a price.
- Dropping a package with `sold + held > 0` → 422 `{ packages }`.
- Booking a type that isn't offered → 422 `{ package_type }`.
- `price_from_sen` is the lowest offered price. `goat_quota` is 0 when Kambing isn't offered.
- The client sells lembu only in 1448H; the seed reflects that.

### 2.4 Ejen landing pages (`/e/{code}`)

Read `docs/agent-page-proposal.md` for the product rules. Implement contract §3.3, §3.6, §3.7 and §3.9.

- `agent_pages`: one per agent, with `published` and `draft` JSON (`AgentPageContent`), a status, the review note and timestamps.
- **Public `GET /agents/{code}/page`:**
  - inactive (`{ active: false, code }`) when the agent is unknown or not `aktif`, or the page is `diturunkan`;
  - otherwise the published content, or a **starter** page generated like `starterContent()` in `frontend/src/data/agentPages.ts`;
  - contact values only when opted in;
  - programme order and the featured slug as in the contract;
  - **records no click** and is cacheable.
  - It is also called server-side by `frontend/api/e.ts` for link previews. Keep it public and fast, and return absolute HTTPS image URLs.
- **Ejen editing:**
  - get, save draft (validation from `validatePageContent()` and `PAGE_LIMITS` in `frontend/src/lib/agentPage.ts`, same field keys), submit, withdraw and discard;
  - 403 when the page is `diturunkan`;
  - the published version stays live during review.
- **Admin review queue:**
  - each entry carries `flags` computed by a port of `pageFlags()` and `changed` computed by a port of `changedKeys()`;
  - approve, reject (note required), take down (note required) and restore;
  - all audited, and the ejen is emailed.
- **Applications:**
  - `POST /agent-applications` includes `page`, validated like a draft and stored as `menunggu_semakan`;
  - approving the application publishes the page under the approved code;
  - rejecting it sets the page to `ditolak` with the reason.
- **Parity:** generate `docs/fixtures/agent-page-flags.json` from the TypeScript functions (input → flags, input → validation errors), and test the PHP port against it.

### 2.5 Allocation and agihan nama

- **On payment,** under row locks: each bahagian name takes the **lowest free share number** on the oldest open cow. Add a unique index on (`animal_id`, `share_no`) in `booking_participants`.
- **New tags** skip `retired_tags`.
- **Penganjur endpoints** (contract §3.8): `GET /penganjur/animals/{tag}/allocation`, `POST /penganjur/allocations/move`, `/swap`, `/move-booking`, `POST /penganjur/animals/{tag}/empty` and `DELETE /penganjur/animals/{tag}`.
- The reference implementation is in `frontend/src/api/mock/animals.ts`, section "Agihan nama". Match its rules:
  - lembu only; same programme;
  - refused once the cow is `disembelih` or `diagihkan`;
  - names of a whole-cow booking move together;
  - `move-booking` uses free shares first, then swaps with **one-name bahagian bookings** so no other booking is split;
  - `empty` sends bahagian names to the oldest open cows and a whole-cow booking to a new cow;
  - `delete` only for an animal with no names, media or report, and its tag is retired.
- **Every change,** in one transaction:
  - update the participants;
  - recount `shares_filled` (an unslaughtered cow is `penuh` at 7, else `mengisi`);
  - add a booking `status_event` `agihan_dikemas_kini` with the note "name: C-013 bhg 7 → C-012 bhg 3";
  - write the audit log;
  - queue **one `AllocationChangedMail` per affected booking** (template: `frontend/src/demo/EmailPreview.tsx`, key `pindah`).
- Return `{ changed_bookings, emails_sent }`. The Pelaksana stays read-only.

---

## 3. Seed

`DemoSeeder` must match `frontend/src/data/seed.ts` at **seed version 9** so the front end in `http` mode shows the same screens:
- Chad programmes without a Kambing package;
- ejen KGS01, YIK02, MAF03 (6%), PPM04, and NGO05 (suspended), with their pages, including YIK02's pending draft with three flags;
- two pending applications with pages;
- Siti Aminah's bookings (KK26-0008, KK27-0158);
- the organisation profile and closing kit from `frontend/src/data/content.ts`.

One known seed artefact: last season's animal CM-004 shows 7/7 with 4 names. Seed it consistently (names count = `shares_filled`) and note the difference.

---

## 4. Done when

Everything in `docs/backend-plan.md` §10 holds, and:
- `grep -ri "angkasa\|membership\|keahlian" app database routes lang resources tests` returns nothing;
- the route test comparing `routes/api.php` with `docs/api-contract.md` passes;
- the 10 demo scripts on `/demo` pass with the front end in `http` mode against staging.
