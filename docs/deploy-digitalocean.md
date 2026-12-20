# Deploying the Korban Kasih API on DigitalOcean

This guide sets up the Laravel API (`backend/`) from nothing, in the Singapore region (SGP1), and connects the front end on Vercel to it. Do it first for **staging** (with the demo data) and then for **production**. The files it refers to are in `backend/deploy/`.

| Part | Where |
| --- | --- |
| Front end (PWA) | Vercel, `korbankasih.com` (unchanged) |
| API | One Droplet, `api.korbankasih.com`: nginx, PHP-FPM 8.3, queue workers (Supervisor), scheduler (cron), ffmpeg |
| Database | Production: DigitalOcean Managed MySQL 8, private network (VPC) only, SSL. Staging: MySQL 8.4 in Docker on the staging Droplet (§2a) |
| Files | One Spaces bucket with the CDN: `public/` (logos, covers, approved ejen images) and `private/` (videos, report photos, documents, applicant uploads) |
| Mail | SMTP from the provider the client chooses |
| Errors | Sentry |

**Inputs from the client** (see `docs/backend-plan.md` §11): the domain and its DNS, the payment gateway (ToyyibPay or Billplz) and its keys, the mail provider, the organiser's legal details, and consent for names and photos in the profile. Staging can go up without any of them: it uses the mock gateway, a staging subdomain and placeholders.

---

## 1. Network, Droplet and firewall

1. **VPC:** create one in SGP1, for example `kk-prod-vpc` (and `kk-staging-vpc` for staging).
2. **Droplet:** Ubuntu 24.04 LTS, SGP1, in that VPC, with your SSH key, monitoring turned on and weekly backups.
   - Production: Basic, 2 vCPU and 4 GB RAM, because ffmpeg makes the video thumbnails.
   - Staging: 1 vCPU and 2 GB.
3. **Cloud firewall** on the Droplet:
   - Inbound: SSH (22) from your office or VPN addresses only; HTTP (80) and HTTPS (443) from anywhere.
   - Outbound: everything.
4. **DNS:** an `A` record from `api.korbankasih.com` (staging: `api-staging.korbankasih.com`) to the Droplet's public IP.

## 2. Managed MySQL (production)

1. Create a MySQL 8 cluster in SGP1, in the same VPC: 1 GB RAM, adding a standby node once there is real traffic.
2. **Trusted sources:** the Droplet only. Nothing else may reach the database.
3. Create the database `korban` and the user `korban`. Use the cluster's **private** host and port 25060.
4. Download the CA certificate to the Droplet as `/var/www/korban-kasih/shared/ca-certificate.crt` and set `MYSQL_ATTR_SSL_CA` to that path.
5. Leave the cluster's time zone at UTC. The app pins its connection to `+08:00` (`config/database.php`).
6. **Backups:** daily, kept 7 days, with point-in-time recovery. Note the cluster id for `DO_DATABASE_ID`.

## 2a. MySQL in Docker (staging)

Staging holds only demo data, which `DemoSeeder` rebuilds, so it runs MySQL in Docker on its own Droplet instead of a managed cluster. It has no backups and no standby.

1. Install Docker as root: `apt -y install docker.io docker-compose-v2`.
2. Copy `backend/deploy/staging-mysql.compose.yaml` to `/opt/korban-kasih-mysql/compose.yaml` and follow the steps at the top of the file. They generate the passwords into a `.env` that only root can read and start the container with `restart: unless-stopped`.
3. The port is bound to `127.0.0.1` only. Docker's published ports skip `ufw`, so never change this to `0.0.0.0`.
4. In the app's `.env`, use `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_DATABASE=korban`, `DB_USERNAME=korban` and `DB_PASSWORD` set to `MYSQL_PASSWORD`. Leave `MYSQL_ATTR_SSL_CA` empty: the connection never leaves the Droplet.
5. To start from clean data: `php artisan migrate:fresh --force && php artisan db:seed --class=DemoSeeder --force`, or "Reset data demo" in the front end.

## 3. Spaces and the CDN

1. **Bucket:** create `korban-kasih` (staging: `korban-kasih-staging`) in SGP1. Keep file listing **restricted**: objects are private unless the app writes them as public.
2. **CDN:** turn on the CDN for the bucket. Optionally give it a subdomain such as `media.korbankasih.com` with a certificate. Set `SPACES_URL` to the CDN origin (`https://korban-kasih.sgp1.cdn.digitaloceanspaces.com`) or to the subdomain.
3. **CORS** (Settings → CORS): Pelaksana upload videos straight from the browser with pre-signed URLs, so the bucket must accept the front end's origins.

   | Origin | Methods | Headers | Max age |
   | --- | --- | --- | --- |
   | `https://korbankasih.com` | GET, PUT, HEAD | `*` | 3000 |
   | `https://www.korbankasih.com` | GET, PUT, HEAD | `*` | 3000 |

   For staging, add the staging front-end origin. The UI cannot set `ExposeHeaders: ETag`; if multipart upload is added later, set it with `s3cmd setcors` or the S3 API.
4. **Access key:** create a Spaces key limited to this bucket. Use it for `SPACES_KEY` and `SPACES_SECRET`.

## 4. Server software

As root on the Droplet:

```bash
apt update && apt -y upgrade
apt -y install software-properties-common unattended-upgrades
add-apt-repository -y ppa:ondrej/php && apt update
apt -y install nginx supervisor git unzip ffmpeg certbot python3-certbot-nginx \
  php8.3-fpm php8.3-cli php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip \
  php8.3-gd php8.3-intl php8.3-bcmath php8.3-opcache
curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer

# The deploy user owns the code. PHP-FPM, the queue workers and cron run as www-data and write only to shared/storage.
adduser --disabled-password --gecos "" deploy && usermod -aG www-data deploy
mkdir -p /var/www/korban-kasih/{releases,shared/storage}
chown -R deploy:www-data /var/www/korban-kasih
echo 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl reload php8.3-fpm' > /etc/sudoers.d/deploy-fpm
```

PHP settings, in `/etc/php/8.3/fpm/conf.d/99-korban.ini`:

```ini
upload_max_filesize = 11M
post_max_size = 12M
memory_limit = 256M
expose_php = Off
opcache.enable = 1
opcache.validate_timestamps = 0
date.timezone = Asia/Kuala_Lumpur
```

In `/etc/php/8.3/fpm/pool.d/www.conf`, set `user = www-data`, `group = www-data` and `pm.max_children = 20`, then run `systemctl restart php8.3-fpm`.

## 5. nginx and TLS

```bash
cp backend/deploy/nginx-api.conf /etc/nginx/sites-available/korban-kasih-api   # edit server_name for staging
ln -s /etc/nginx/sites-available/korban-kasih-api /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot --nginx -d api.korbankasih.com --redirect -m <ops email> --agree-tos -n
```

The nginx file clears `X-Forwarded-For`, so nobody can fake a client IP past the rate limits. Set `TRUSTED_PROXIES` only if a load balancer is ever put in front.

## 6. Shared files, environment, workers and cron

1. **Shared storage**, as `deploy`:

   ```bash
   cd /var/www/korban-kasih/shared
   mkdir -p storage/{app/private,app/public,framework/{cache,sessions,views},logs}
   chmod -R ug+rwX storage
   find storage -type d -exec chmod g+s {} +   # new files keep the www-data group
   ```

2. **`shared/.env`**: start from `backend/.env.example` and change these values.

   | Key | Production | Staging |
   | --- | --- | --- |
   | `APP_ENV` / `APP_DEBUG` | `production` / `false` | `staging` / `false` |
   | `APP_KEY` | `php artisan key:generate --show`, once, then keep it safe: it encrypts agent bank accounts and TOTP secrets | its own key |
   | `APP_URL` | `https://api.korbankasih.com` | the staging API URL |
   | `FRONTEND_URL` | `https://korbankasih.com` | the staging front end |
   | `CORS_ALLOWED_ORIGINS` | `https://korbankasih.com,https://www.korbankasih.com` | the staging front end |
   | `CORS_ALLOWED_ORIGIN_PATTERNS` | empty | `^https://korban-kasih-[a-z0-9-]+\.vercel\.app$` for previews |
   | `LOG_STACK` / `LOG_LEVEL` | `daily` / `info` | `daily` / `debug` |
   | `DB_*` | the private host, port 25060, `korban`, its password | `127.0.0.1`, 3306, `korban`, `MYSQL_PASSWORD` (§2a) |
   | `MYSQL_ATTR_SSL_CA` | `/var/www/korban-kasih/shared/ca-certificate.crt` | empty |
   | `FILESYSTEM_DISK` | `spaces` | `spaces` |
   | `SPACES_*` | the bucket, key and CDN URL | the staging bucket |
   | `MAIL_*` | the provider's SMTP settings; `MAIL_FROM_ADDRESS` on the verified domain | the same, or Mailtrap |
   | `PAYMENT_GATEWAY` / `PAYMENT_WEBHOOK_SECRET` | the chosen gateway and its secret | `mock` and a long random string |
   | `DEMO_ENDPOINTS` | `false` (production refuses it anyway) | `true` |
   | `FIRST_ADMIN_NAME` / `FIRST_ADMIN_EMAIL` | the first Platform Admin | not needed |
   | `TURNSTILE_SECRET` | if the bot check is used | optional |
   | `SENTRY_LARAVEL_DSN` | the project DSN; keep `SENTRY_SEND_DEFAULT_PII=false` | a staging environment in Sentry |
   | `DO_API_TOKEN` / `DO_DATABASE_ID` | a read-only token and the cluster id, for `backup:check` | optional |

   Then run `chmod 640 shared/.env` and `chown deploy:www-data shared/.env`.

3. **Queue workers:** copy `backend/deploy/supervisor-queue.conf` to `/etc/supervisor/conf.d/korban-kasih-queue.conf`, then run `supervisorctl reread && supervisorctl update`.
4. **Scheduler:** copy `backend/deploy/cron` to `/etc/cron.d/korban-kasih`. These jobs run (`php artisan schedule:list`):
   - bookings expire every 5 minutes;
   - payments reconcile every 10 minutes;
   - programmes close every hour;
   - payout drafts on the 1st of the month at 01:00;
   - OTP purge daily at 03:00;
   - rejected ejen applications' documents and MyKad deleted after 90 days, daily at 03:20;
   - applicant upload pruning daily at 03:30;
   - backup check daily at 09:00.
5. **Log rotation:** copy `backend/deploy/logrotate` to `/etc/logrotate.d/korban-kasih`.

## 7. First deploy

As `deploy`, with a read-only deploy key for the repository in `~/.ssh`:

```bash
cp <repo>/backend/deploy/deploy.sh ~/deploy.sh   # or scp it
REPO_URL=git@github.com:<owner>/<repo>.git ~/deploy.sh master
```

The script does the following:
- exports `backend/` at that ref into `releases/<time>` and links `shared/.env` and `shared/storage`;
- runs `composer install --no-dev`, `migrate --force` and the config, route, view and event caches;
- switches `current`, reloads PHP-FPM and restarts the queue workers;
- keeps the last five releases.

Later deploys are `~/deploy.sh` or `~/deploy.sh <tag>`.

Then load the data, once:

- **Staging:** `php artisan db:seed --class=DemoSeeder --force` loads the prototype's demo data. The demo personas sign in through the front end's demo menu (`/demo/login`), and "Reset data demo" calls `/demo/reset`.
- **Production:** run `php artisan db:seed --class=ProductionSeeder --force`. It creates the admin from `FIRST_ADMIN_EMAIL` and prints a set-password link that is valid for 60 minutes.
  1. Open the link and set a password (at least 10 characters).
  2. Enrol two-step sign-in, which production requires for admins: run `php artisan user:totp <email>`, scan the code, then run `php artisan user:totp <email> --confirm=<code>`.
  3. Sign in at `https://korbankasih.com/admin`:
     - fill in Tetapan (organiser details, payment, contact, platform);
     - invite Penganjur under Pengguna;
     - have Penganjur add the implementer and the programmes.

Check: `curl -s https://api.korbankasih.com/up` gives 200, and `curl -s https://api.korbankasih.com/api/settings/public` gives the settings.

## 8. Switch the front end to the API

In Vercel → Project → Settings → Environment Variables (Production; Preview for staging):

| Variable | Value |
| --- | --- |
| `VITE_API_MODE` | `http` |
| `VITE_API_BASE_URL` | `https://api.korbankasih.com` (the client calls `{base}/api/...`) |
| `VITE_SITE_URL` | `https://korbankasih.com` |

Redeploy. Rolling back is the same switch: set `VITE_API_MODE=mock` and redeploy.

## 9. Payments and mail

- **Gateway:** set the callback or webhook URL in the gateway's dashboard to `https://api.korbankasih.com/api/webhooks/payments/<gateway>` (for example `toyyibpay`), and set the return URL the app sends to the front end's `/bayar/{ref}/keputusan`. Payment is confirmed only by the signed webhook or by the reconciliation job, never by the browser. Test it in the gateway's sandbox with `gateway_mode` = `sandbox` in Tetapan → Bayaran before going live.
- **Mail domain:** add the provider's SPF and DKIM records, and a DMARC record (start with `p=none`, then move to `quarantine`). Tick the three boxes in Tetapan → Platform once they pass. Send a test booking and check that the receipt arrives and is not marked as spam.

## 10. Backups and the restore drill

| What | How | Kept |
| --- | --- | --- |
| Database | Managed MySQL daily backups with point-in-time recovery | 7 days |
| Files | Spaces is stored redundantly. For deletion mistakes, a weekly `rclone sync` of `private/` to a second bucket in another region (SYD1) | 4 weeks |
| Droplet | Weekly Droplet backups (the code can be redeployed; `.env` and the CA file are the parts to keep) | 4 weeks |
| `.env` and `APP_KEY` | In the team's password manager. **Without `APP_KEY`, encrypted bank accounts and TOTP secrets cannot be read.** | — |

`backup:check` emails every active admin when the latest database backup is older than 36 hours or cannot be read.

**Restore drill.** Do it once before go-live, then every six months, and record it in the table below.

1. In the cluster, choose **Restore from backup** (or *Fork* to a point in time) into a new cluster named `kk-restore-test`.
2. On the staging Droplet, point a copy of the staging `.env` at the new cluster. Staging has no cluster of its own, so add the staging Droplet to `kk-restore-test`'s trusted sources and use the cluster's **public** host, its port, the `korban` password and its CA file in `MYSQL_ATTR_SSL_CA`.
3. Run `php artisan migrate:status`. All migrations should show as run.
4. Spot-check the data:
   - count bookings and paid bookings in Penganjur → Tempahan;
   - open one status page;
   - open one payout statement as an agent.
5. Note how long the drill took and the data's latest time, which is your recovery point.
6. Delete `kk-restore-test` and point staging back at its Docker MySQL (§2a).

| Date | Backup time restored | Time taken | Checked by | Result |
| --- | --- | --- | --- | --- |
| | | | | |

## 11. Monitoring

- **Sentry:** errors from the API, without personal data. Expected API answers such as validation errors and 404s are not reported. Set an alert for new issues.
- **DigitalOcean alerts:**
  - Droplet CPU above 80% for 10 minutes;
  - disk above 80%;
  - memory above 90%;
  - database CPU and connections.
- **Uptime check:** add one on `https://api.korbankasih.com/up` (DigitalOcean Uptime) that emails the team.
- **Admin → Ringkasan** shows the gateway mode, the mail queue (pending, and failed in 24 hours), storage and the database.
- **Failed jobs:** `php artisan queue:failed`; retry with `php artisan queue:retry all` after fixing the cause.

## 12. Go-live checklist

- [ ] `APP_ENV=production` and `APP_DEBUG=false`; `DEMO_ENDPOINTS=false`.
- [ ] `/up` returns 200 over HTTPS; HTTP redirects to HTTPS.
- [ ] Only the Droplet can reach the database; SSH is limited to known addresses.
- [ ] Spaces listing is restricted; a `private/` object (videos, report photos, documents) without a signature is refused.
- [ ] The admin has two-step sign-in; staff use their own accounts (no shared logins).
- [ ] Organiser details, licence numbers and bank are filled in (receipts show them).
- [ ] The profile shows people only after their consent is recorded (the production seed starts with everyone private).
- [ ] Gateway in live mode; a real RM 1 test payment refunded; webhook signatures pass.
- [ ] SPF, DKIM and DMARC pass; receipts arrive.
- [ ] Vercel in `http` mode against this API; the 10 demo scripts pass on staging first.
- [ ] Backups are on; the restore drill is recorded above; `backup:check` is configured.
- [ ] Sentry receives a test error (`php artisan sentry:test`).

## 13. Rolling back

- **Code:** point `current` back to the previous release, then reload PHP-FPM and restart the queue.

  ```bash
  ln -sfn /var/www/korban-kasih/releases/<previous> /var/www/korban-kasih/current
  sudo systemctl reload php8.3-fpm
  php /var/www/korban-kasih/current/backend/artisan queue:restart
  ```

  Migrations only add tables and columns, so an older release runs on the newer schema. Roll a migration back only if its notes say so.
- **Data:** restore the database to a point in time just before the problem (§10). This makes a new cluster: point `.env` at it.
- **Front end:** in Vercel, promote the previous deployment, or switch back to `VITE_API_MODE=mock` for a read-only demo.
