#!/usr/bin/env bash
# Zero-downtime deploy on the Droplet, as `deploy`: ./deploy.sh [git ref]   (docs/deploy-digitalocean.md §7)
# Layout: /var/www/korban-kasih/{repo.git, releases/<time>, shared/{.env, storage}, current -> releases/<time>}
set -euo pipefail
umask 002   # files the deploy user creates stay writable by the www-data group

APP=/var/www/korban-kasih
REF="${1:-master}"
RELEASE="$APP/releases/$(date +%Y%m%d%H%M%S)"

# First run only: REPO_URL=<repository SSH URL> ./deploy.sh  (read-only deploy key)
[ -d "$APP/repo.git" ] || git clone --mirror "${REPO_URL:?Set REPO_URL for the first deploy}" "$APP/repo.git"
git -C "$APP/repo.git" remote update --prune

mkdir -p "$RELEASE"
git -C "$APP/repo.git" archive "$REF" backend | tar -x -C "$RELEASE"
echo "$(git -C "$APP/repo.git" rev-parse "$REF")" > "$RELEASE/backend/REVISION"

cd "$RELEASE/backend"
rm -rf storage && ln -s "$APP/shared/storage" storage
ln -s "$APP/shared/.env" .env

composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction --no-progress
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache

ln -sfn "$RELEASE" "$APP/current.tmp" && mv -Tf "$APP/current.tmp" "$APP/current"
sudo /usr/bin/systemctl reload php8.3-fpm
php artisan queue:restart

# Keep the last five releases.
ls -1dt "$APP"/releases/* | tail -n +6 | xargs -r rm -rf
echo "Deployed $(cat "$RELEASE/backend/REVISION")"
