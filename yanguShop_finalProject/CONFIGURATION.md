# YanguShop configuration guide

YanguShop no longer needs a `.env` file. Server settings live in one PHP file outside the web
folder (or in the hosting control panel), and the shop's browser settings live in one public file.
Secrets never reach the React app.

## 1. Where things go on the university server

```
~/public_html/ecommerce-class/
├── yanguShop/            ← contents of frontend/dist (the shop)
│   ├── .htaccess         ← sends every shop URL to index.html
│   └── config.js         ← public browser settings (API address, contact, social links)
└── yanguShop-api/        ← contents of ~/yanguShop-api/public (index.php + .htaccess)
~/yanguShop-api/          ← full Laravel project (artisan, bootstrap, config, core, vendor, storage, …)
~/yangushop.config.php    ← server secrets, permissions 600 (NOT inside public_html)
```

The API `public/index.php` detects `~/yanguShop-api` in this layout. If the private backend
uses a different path, set `YANGUSHOP_BACKEND_PATH` to its absolute path in the server environment.

Addresses used by default:

| What | URL path |
|---|---|
| Shop | `/~borauzima.adelard/ecommerce-class/yanguShop/` (`homepage` in `frontend/package.json`) |
| API | `/~borauzima.adelard/ecommerce-class/yanguShop-api/api` (`apiUrl` in `frontend/public/config.js`) |

If a folder moves, change `homepage` (then rebuild), `apiUrl` in `config.js` (no rebuild needed),
and the `RewriteBase` line in both `.htaccess` files.

## 2. Server settings (secrets)

Settings are read in this order. The first source that defines a value wins.

1. **Environment variables** set by the hosting control panel or the web server
   (cPanel "Environment Variables", Apache `SetEnv`, PHP-FPM `env[...]`).
2. **A settings file** that returns a PHP array. The first file found is used:
   - the path in the `YANGUSHOP_CONFIG` environment variable;
   - `yangushop.config.php` beside the private `yanguShop-api/` project;
   - `$HOME/yangushop.config.php`;
   - `yanguShop-api/config/server.php` (ignored by Git).
3. **The old `yanguShop-api/.env.php`** (deprecated). It only fills settings that are still missing.

To set up:

```bash
cp yanguShop-api/config/server.example.php ~/yangushop.config.php
chmod 600 ~/yangushop.config.php
nano ~/yangushop.config.php           # fill in the CHANGE_ME values
cd yanguShop-api
php artisan config:where              # shows which file is used (never prints values)
```

Moving from the old `.env.php`:

```bash
cd yanguShop-api
php artisan config:from-legacy-env              # writes ../yangushop.config.php (600)
php artisan config:where                        # check it is picked up
rm .env.php                                     # once the site works with the new file
```

If you cache configuration (`php artisan config:cache`), run it again after every change.

### Settings reference

| Setting | Purpose |
|---|---|
| `APP_KEY` | Encryption key. Create once with `php artisan key:generate --show`. |
| `APP_URL` | Public URL of the API folder, without `/api`. |
| `FRONTEND_URL` | Public URL of the shop (comma-separate several). Used for CORS and links in e-mails. |
| `APP_LOCALE` | Default language of API messages and e-mails: `fr` (default), `en` or `sw`. |
| `DB_*` | MySQL host, port, database, user and password. |
| `MAIL_*` | SMTP for login codes and password resets. Gmail needs a 16-character App Password. |
| `BROADCAST_CONNECTION` | `null`, `pusher` or `reverb`. See section 4. |
| `PUSHER_*`, `REVERB_*` | Real-time chat service credentials (section 4). |
| `CHAT_POLL_INTERVAL` | Seconds between chat refreshes when there is no WebSocket service (default 4). |
| `DEFAULT_CURRENCY` | Currency suggested to new visitors: `USD` (default) or `CDF`. |
| `EXCHANGE_RATE_SOURCE` | `manual` (admins enter the rate) or `open_er_api` (fetched automatically). |
| `EXCHANGE_RATE_MAX_AGE_HOURS` | A checkout that converts currency refuses rates older than this (default 72). |
| `PAYSTACK_SECRET_KEY` | Paystack test or live secret key. Keep it in the server config/environment, never in the frontend. Configure Paystack's webhook URL as `{APP_URL}/api/payments/paystack/webhook`. |
| `PAYSTACK_PAYMENT_CHANNELS` | Comma-separated Paystack channels enabled for this merchant, default `card,mobile_money`. Mobile money is sent as Paystack's `mobile_money` channel and requires that channel to be enabled for the account. |
| `PAYSTACK_USD_GHS_RATE` | GHS per USD used to convert order and rental totals for Paystack. Set and review this rate from a trusted source. CDF totals are first converted to USD using the current, fresh USD→CDF rate. Saved prices and order/payment records remain in their original currency; Paystack charges in GHS. |

## 3. Browser settings (public)

`frontend/public/config.js` (copied to the shop folder by the build) is read when the page loads.
It holds only public values: the API address, the contact details and the official social links.
Anything in it is visible to every visitor, so never put passwords or keys there.

The browser also asks the API for `GET /api/config/public`, which returns the default language, the
currencies and the public part of the real-time settings (the Pusher/Reverb public key only).

## 4. Live chat in real time

The chat works in three modes. The browser picks the mode the server reports.

| `BROADCAST_CONNECTION` | What happens | Needs |
|---|---|---|
| `null` (default) | Messages, read ticks and unread counts refresh every `CHAT_POLL_INTERVAL` seconds. | Nothing. |
| `pusher` | Instant delivery, typing indicator and online status through Pusher Channels. | A Pusher Channels app (`PUSHER_APP_ID`, `PUSHER_APP_KEY`, `PUSHER_APP_SECRET`, `PUSHER_APP_CLUSTER`). Works on shared hosting. |
| `reverb` | Same as Pusher, served by Laravel Reverb on your own server. | A process that stays running (`php artisan reverb:start`, e.g. under Supervisor) and a port reachable by browsers, usually behind a TLS proxy (`REVERB_PUBLIC_HOST`, `REVERB_PUBLIC_PORT=443`, `REVERB_PUBLIC_SCHEME=https`). |

On a shared university server, `pusher` is usually the practical choice; `null` needs nothing.
Private channels are authorised at `POST /api/broadcasting/auth` with the user's login token:
a customer can only join their own conversations, and only admins can join the support channel.

## 5. Scheduled tasks

Add one cron entry so the exchange rate refreshes on its own (only needed with
`EXCHANGE_RATE_SOURCE=open_er_api`):

```
* * * * * cd /path/to/yanguShop-api && php artisan schedule:run >> /dev/null 2>&1
```

Admins can always set the rate by hand on **Admin › Currency & rates**.

## 6. Database

- **Existing database (production):** back it up, then from `yanguShop-api/` run `php artisan migrate --force`.
  The DRC upgrade adds the cities, chat messages, exchange-rate and conversion tables, converts
  old UGX product and apartment prices to USD at the rate in `config/currency.php` (every change is
  logged in `fn_price_conversions` for review), and leaves past orders in their original currency.
  It drops no existing table. `php artisan migrate:rollback --step=1` restores the previous
  structure and the original prices.
- **New, empty database:** either from `yanguShop-api/` run `php artisan migrate --force`, or import
  `yanguShop-api/database/schema.sql`. Never import that file over existing tables.

All application, session, queue, and migration tables use the `fn_` prefix. When migrating an
existing installation, the latest migration renames legacy `fnl_` tables in place and preserves
their data.

## 7. Building and deploying the shop

```bash
cd frontend
npm ci
npm run build          # uses "homepage" from package.json
```

The production files are written to `frontend/dist/`. Upload its contents to the shop folder.
`config.js` and `.htaccess` are
included. Uploading a new `config.js` alone changes the API address without a rebuild.

## 8. Checklist before going live

- `APP_DEBUG` is `false` and `APP_ENV` is `production`.
- `yangushop.config.php` is outside `public_html` with permissions 600.
- `storage/` and `bootstrap/cache/` are writable by PHP; run `php artisan storage:link` once.
- `php artisan config:where` shows the expected settings file.
- Log in with a real account to confirm SMTP works (login codes are sent by e-mail).
- Set a fresh USD→CDF rate on **Admin › Currency & rates**, and review converted prices there.
- Assign each product and apartment to Lubumbashi and/or Goma on its edit page.

## 9. PHP runtime checks for API errors

Use PHP 8.2 or newer and enable the extensions required by Laravel and the selected database.
For this MySQL setup, at minimum confirm `mbstring`, `openssl`, `pdo`, `pdo_mysql`, `fileinfo`,
`tokenizer`, `xml`, `ctype`, and `json` are enabled. The web server's PHP runtime and the CLI
runtime can differ, so check both in the hosting control panel and over SSH:

```bash
cd ~/yanguShop-api
php -v
php -m
composer check-platform-reqs
php artisan config:where
php artisan migrate:status
```

Make sure `config:where` reports the intended settings file. A file named
`yanguShop-api/config/yangushop.config.php` is not a default search location; place the private
file beside `yanguShop-api/` or set `YANGUSHOP_CONFIG` to its absolute path.

If unrelated public API endpoints all return 500, inspect the newest Laravel error immediately
after reproducing the request. A `Call to undefined function ... mb_split()` error means
`mbstring` is missing from the PHP runtime serving the API. A `could not find driver` error
means the matching PDO database extension is missing. Connection errors usually indicate the
database host/name/user/password or remote database access is wrong; missing-table/column errors
usually mean migrations have not been applied to the configured production database. After
fixing the cause, clear stale cached configuration with `php artisan config:clear`, then retry
the API URLs and check the log again. Do not enable `APP_DEBUG` on a public server.
