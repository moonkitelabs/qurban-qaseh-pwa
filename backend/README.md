# Korban Kasih API

Laravel API for the Korban Kasih PWA (`../frontend`). The contract is `../docs/api-contract.md`; the build plan is `../docs/backend-plan.md`; progress is in `../docs/progress.md`; differences from the contract are in `../docs/backend-notes.md`.

## Local development (Docker)

```bash
cp .env.example .env
docker compose up -d mysql mailpit        # MySQL on :3307, Mailpit on http://localhost:8025
docker compose run --rm app composer install
docker compose run --rm app php artisan key:generate
docker compose run --rm app php artisan migrate --seed
docker compose run --rm app php artisan storage:link   # public uploads on the local disk (Spaces in production)
docker compose up -d api queue            # API on http://localhost:8000/api
```

Run the front end against it: in `../frontend`, `VITE_API_MODE=http VITE_API_BASE_URL=http://localhost:8000 npm run dev`.

## Checks

```bash
docker compose run --rm app php artisan test
docker compose run --rm app vendor/bin/pint
docker compose run --rm app vendor/bin/phpstan analyse --memory-limit=1G
docker compose run --rm app php artisan contract:status   # implemented vs documented endpoints
```

## Deployment

See `../docs/deploy-digitalocean.md`; server files are in `deploy/` (nginx, Supervisor, cron, logrotate, `deploy.sh`).

## End-to-end check

With the API running in demo mode (`DEMO_ENDPOINTS=true`, demo data loaded) and `npm ci` done in `frontend/`:

```bash
VITE_API_BASE_URL=http://localhost:8000 node --import ./database/seeders/demo/register.mjs \
  --experimental-strip-types --no-warnings tests/E2E/demo-scripts.ts
```

It runs the 10 demo scripts through the front end's own HTTP client. CI runs it on every backend change.
