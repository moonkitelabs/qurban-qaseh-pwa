# Backend (Laravel API)

Laravel 13, PHP 8.3, MySQL 8. Build plan: `../docs/backend-plan.md`; agent brief: `../docs/prompts/qurban-qaseh-backend-addendum.md`. `../docs/api-contract.md` is the target and wins; record every difference in `../docs/backend-notes.md`.

- PHP is not installed on the host: run everything through Docker from this folder. `docker compose up -d mysql mailpit`, then `docker compose run --rm app <cmd>` (`php artisan test`, `vendor/bin/pint`, `vendor/bin/phpstan analyse --memory-limit=1G`, `php artisan contract:status`). The container mounts the repo root at `/repo` so tests can read `../docs`.
- Tests run on MySQL (`kk_test`), not SQLite, because allocation relies on row locks and JSON columns.
- Responses: `App\Support\ApiResponse` (`{ data }`, `{ data, meta }`), snake_case keys, ISO 8601 dates with +08:00, money in integer sen, rates in percent. Errors: throw `App\Exceptions\ApiException`; `ApiErrorRenderer` turns everything into `{ error: { code, message, fields? } }`. Messages are Malay (`lang/ms`), English under `/api/pelaksana` (`lang/en`).
- One role per login (`users.role`); no permission package. Customers are not users.
- The reference behaviour of each endpoint is the mock in `../frontend/src/api/mock/*.ts`. Read it before writing the endpoint and match its rules and messages.
- Every route in `routes/api.php` must appear in the contract (`tests/Feature/ContractRoutesTest.php`).
- Agents never receive customer personal data; Pelaksana get participant names only.
- Business logic goes in `app/Actions`; controllers stay thin. Write the audit log (`App\Services\AuditLogger`) for every staff, ejen and Pelaksana write.
- No ANGKASA, membership or member verification: `grep -ri "angkasa\|membership\|keahlian" app database routes lang resources tests` must return nothing.
