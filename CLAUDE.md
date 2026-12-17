# Korban Kasih

Monorepo.

- `frontend/` = React + Vite PWA (deploys to Vercel, Root Directory = `frontend`). See `frontend/CLAUDE.md`.
- `backend/` = Laravel API (deploys to DigitalOcean).
- `docs/api-contract.md` is the single source of truth: any endpoint change must update the contract, `backend/` and `frontend/src/api/` together.
- `docs/prompts/` holds the original frontend and backend briefs.
