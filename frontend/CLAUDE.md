# Frontend (React + Vite PWA)

Run every npm command from this folder: `npm run dev`, `npm run build` (tsc -b + vite build, must pass with zero TypeScript errors), `npm run lint` (oxlint).

- All data access goes through `src/api/` (`mock/` and `http/` share one TypeScript type; `VITE_API_MODE` picks one). Screens never touch `src/store/` directly.
- Endpoint changes must also update `../docs/api-contract.md` and the Laravel API in `../backend/` (see the root `CLAUDE.md`).
- Deploys to Vercel with Root Directory = `frontend`; `vercel.json` here rewrites all routes to `index.html`.
