# Backend notes: differences from the contract and the plan

Record here every place where `backend/` differs from `docs/api-contract.md` or `docs/backend-plan.md`, and why.

## Phase 0

- **No permission package.** The plan named `spatie/laravel-permission`. Each login has exactly one role, so `users.role` plus Sanctum token abilities and policies cover it with fewer tables.
- **Rate limits answer `TOO_MANY_REQUESTS` (429).** The contract has no code for a general rate limit (`LOCKED_OUT` is for OTP attempts). The front end shows `message` as is, so the code only needs to be distinct.
- **405 answers `NOT_FOUND` with the message "Kaedah permintaan tidak disokong."** The contract has no method-not-allowed code.
- **No MinIO in local development.** MinIO stopped publishing Docker Hub images. Local development uses the local disk; tests fake the storage; staging and production use Spaces.
- **Larastan level 6 without `missingType.iterableValue` and `missingType.generics`.** Response arrays mirror `frontend/src/api/types.ts`.
