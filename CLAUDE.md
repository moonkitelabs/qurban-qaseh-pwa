# Korban Kasih

Standalone Public product: overseas qurban programmes for everyone. One organiser, guest booking (name, email, phone; no account), full payment by FPX or DuitNow QR only, and referral agents (ejen) that are individuals verified by MyKad or registered organisations. There is no membership edition: do not reintroduce ANGKASA, membership numbers or member verification.

Monorepo.

- `frontend/` = React + Vite PWA (deploys to Vercel, Root Directory = `frontend`). See `frontend/CLAUDE.md`.
- `backend/` = Laravel API (deploys to DigitalOcean).
- `docs/api-contract.md` is the single source of truth: any endpoint change must update the contract, `backend/` and `frontend/src/api/` together.
- `docs/progress.md` records what is done and what is open.
- `docs/backend-plan.md` is the reviewed plan for building `backend/`; `docs/prompts/qurban-qaseh-backend-addendum.md` is its brief for an AI agent.
- `docs/prompts/` holds the original briefs, including `qurban-qaseh-public-frontend-convert.md`. They are historical and still mention ANGKASA; do not treat that wording as current.
