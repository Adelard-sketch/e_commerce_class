# YanguShop – corrections (13 Dec 2026)

## What to upload
| Folder in this zip | Goes to on the server |
|---|---|
| `frontend/dist/*` (same as `frontend/yanguShop/`) | `~/public_html/ecommerce-class/yanguShop/` (include the hidden `.htaccess`) |
| `yanguShop-api/public/*` | `~/public_html/ecommerce-class/yanguShop-api/` (include `.htaccess`) |
| `yanguShop-api/` (whole project) | `~/yanguShop-api/` |

Replace the old `static/` folder completely (delete the old one first) so old files are not mixed with new ones.

## Fixes
1. **Login was impossible (API crash).** `LoginCodeMail` and `WelcomeVerificationMail` declared
   `withSymfonyMessage()` with a signature Laravel 12 refuses, which caused a PHP fatal error every
   time a login code or verification e-mail was sent. Replaced with Laravel's `headers()` method.
2. **E-mails never left the server.** `MAIL_SCHEME => 'tls'` is not accepted by Laravel 12
   (only `smtp`/`smtps`). `config/mail.php` now converts `tls`→`smtp` and `ssl`→`smtps`, and the
   example/server settings files use `smtp`.
3. **Forgot password** returned a server error when mail failed; it now answers cleanly, and the
   reset link uses the first `FRONTEND_URL` (the shop's subfolder).
4. **New command for emergencies:** `php artisan auth:code you@example.com` prints a fresh
   10‑minute login code if the e-mail does not arrive.
5. **Product cards:** large square picture filling the top of the card (cover fit), Playfair
   italic product names, logo shown when a product has no picture, buttons stacked on small phones
   so they are no longer cut off.
6. **Apartment type dropdown:** corrected the option label variable in both the apartment filter
   and edit form, so available types are visible instead of blank.
7. **Apartment presentation:** reduced the card image overlay to a bottom gradient, clarified
   pricing and photo overlays, enlarged the detail gallery, and improved thumbnail visibility.

## Speed
- Pictures in cards load lazily; bundled banner pictures shrunk (iPhone banner 1.1 MB → 77 KB).
- Fonts load in one request from `index.html` (the CSS `@import` chain was removed).
- Production build without source maps; `.htaccess` adds gzip compression and long browser caching
  for hashed files (index.html/config.js always fresh). API answers are gzip-compressed too.
- API `vendor/` installed without development packages and with an optimized autoloader.
- `CACHE_STORE` set to `file` (was `array`, which disabled the product/rate caches built into the API).

## Checked
- API tests: 79 of 80 pass. The one failure expects orders to be refused when the exchange
  rate is older than 72 h; the current code allows them (left unchanged so checkout keeps working).
- Shop run locally under the same subfolder paths: login with code → admin dashboard, and all
  admin pages (orders, products, add product, apartments, rentals, categories, banners, deals,
  promos, agents, payments, reports, chats, cities, currency) and customer dashboard open with no
  console or API errors. Product creation with picture upload works.

## On the server (cannot be done from the zip)
- If your settings live in `~/yangushop.config.php`, set `'MAIL_SCHEME' => 'smtp'` and
  `'CACHE_STORE' => 'file'` there too (the mail fix also works without this change).
- `storage/` and `bootstrap/cache/` in `~/yanguShop-api` must be writable by the web server.
- After uploading run: `cd ~/yanguShop-api && php artisan migrate --force && php artisan optimize:clear`.
- Needs PHP 8.2 or newer.
