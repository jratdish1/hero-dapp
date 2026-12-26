# herobase.io + wallet.herobase.io — Wave 1C staged fixes (VETS GO t330u)

Staged Sat 12/26/2026 PT by VAO Bridge Ops. **Nothing in this folder is applied to production.** No deploy, reload, DNS, or WordPress change was made. secrets_printed=false.

## Where the live pages come from

| Live URL | Served by |
|---|---|
| https://herobase.io/ (and 15 other marketing paths) | WordPress on vps2 (`/var/www/staging-wp/herobase`), proxied from vds-s nginx by `/etc/nginx/snippets/herobase-wp-split.conf` (C30 split, 2026-12-05). Rendered by mu-plugin `vets-canvas` in SPA mode. |
| https://herobase.io/privacy, /terms | vds-s hero-dapp static root `/opt/hero-dapp/dist/public`; unknown paths return 404. |
| https://wallet.herobase.io/ | vds-s nginx `wallet.conf`, static root `/opt/hero-wallet/web` (not tracked in git before this change). |

## 1. Duplicated scripts (1,312 x speculationrules + 1,312 x generate-a11y, ~2.3 MB homepage)

Root cause: WordPress option `vets_canvas_spa` = `{"src":"https://100.90.175.76/","host":"herobase.io","sslverify_off":true}`. `100.90.175.76` is vds-s, and since the C30 split `/` there is proxied back to this same WordPress. Each 5-minute shell refresh therefore re-fetched the WordPress-rendered homepage, which already contained the previous shell plus one more GeneratePress footer pair, and saved it as the shell. The bloated shell is stored in `vets_canvas_spa_last` and transient `_transient_vets_spa_1a7706cb2bf4b9b016470434a76d2648` (about 2.29 MB). All 16 marketing pages use SPA mode, so they share this shell.

Staged fix: `mu-plugins/vets-canvas.php` (production copy sha256 `774086e303fd37f07b3e06b73d379421719f83c3508950207193a38849682bf6` plus guard):
- strips GeneratePress footer scripts (`speculationrules`, `generate-a11y`) and the Cloudflare challenge precursor from any fetched or cached shell;
- never stores a shell that still carries those markers as last-good.

Apply plan (owner deploy GO required; backup first):
1. Back up `wp-content/mu-plugins/vets-canvas.php`, option `vets_canvas_spa`, option `vets_canvas_spa_last`, and the transient.
2. Install the patched `vets-canvas.php`.
3. Store the option as a JSON **string** (the plugin does `json_decode((string) get_option(...))`, so storing an array breaks it): `wp option update vets_canvas_spa '{"src":"https://100.90.175.76/index.html","host":"herobase.io"}'` (no `--format=json`). Then confirm `wp option get vets_canvas_spa` prints the JSON text. Do **not** set `sslverify_off`: since Wave 2B (t332u) the plugin always verifies TLS (`sslverify => true`) and ignores `sslverify_off`.
   TLS: also install `mu-plugins/vets-canvas/origin-cert.crt` (public self-signed origin certificate of vds-s, CN=origin, SHA-256 `4C:52:7E:A6:C7:4C:AE:DE:67:EC:2D:07:A7:A1:F7:5A:2E:2B:CE:60:F3:5A:43:C9:79:FF:FC:2B:3F:23:C9:50`, no private key) to `wp-content/mu-plugins/vets-canvas/origin-cert.crt`. The plugin fetches the tailnet IP as `https://origin/index.html`, pins this certificate, maps `origin` to `100.90.175.76` for that request only, and keeps peer + hostname verification on. If the pin file is missing, the fetch uses normal verification and fails closed to the last-good shell.
4. Delete the bloated transient and `vets_canvas_spa_last`.
5. Purge Cloudflare cache for the 16 marketing URLs only.
6. Verify homepage bytes drop from ~2,300,042 to well under 100 KB and each footer script appears once.

Rollback: restore the backed-up mu-plugin and options.

Install layout: copy `mu-plugins/vets-canvas.php` to `wp-content/mu-plugins/vets-canvas.php`, `mu-plugins/vets-canvas/template.php` to `wp-content/mu-plugins/vets-canvas/template.php`, and `mu-plugins/vets-canvas/origin-cert.crt` to `wp-content/mu-plugins/vets-canvas/origin-cert.crt` (same layout as production; the template must not sit in the mu-plugins root, where WordPress would auto-load it).

Offline test: `tests/test-spa-shell-loop.php` (fresh PHP process per simulated view). Original plugin grows by one pair per refresh; patched plugin stays at one pair, and the captured 1,312-copy shell is sanitized on read.

## 2. og:image

Live homepage og:image is the 358x359 KYC badge because it is the WordPress featured image (attachment 4). The hero-dapp source `client/index.html` already uses a brand image, but `/` is served by WordPress.
Staged: `mu-plugins/vets-herobase-og-image.php` swaps only the front-page Yoast og/twitter image to `https://herobase.io/hero-banner-un.webp` (1920x815, HTTP 200). The unused `client/public/hero-og-brand-1200x630.jpg` crop was removed in Wave 2B (t332u); the staged mu-plugin uses the live banner.

## 3. /privacy and /terms

Staged static pages `client/public/privacy/index.html` and `client/public/terms/index.html`. After a hero-dapp deploy they land in `dist/public/<route>/index.html`, which the existing nginx `try_files $uri $uri/index.html =404` serves. No nginx change needed.
Both are marked **draft, noindex** until the owner approves the legal text. The WordPress draft page `privacy-policy` (ID 3) is unmodified WordPress boilerplate and was not used.

## 4. wallet.herobase.io

`wallet-landing/` holds the live landing page plus meta description, canonical, Open Graph, Twitter card, JSON-LD WebPage, `sitemap.xml`, and a `Sitemap:` line in robots.txt. Visible copy is unchanged. The same files are proposed in jratdish1/hero-wallet under `web/`.

## Owner review flag

`client/src/pages/Home.tsx` tokenomics card copy includes "Infinite money printer." Not changed. Owner review before any deploy; it is an earnings-style claim and should not be used in ads. Owner decision t332u (Sat 12/26/2026 1:27 PM PT): **KEEP** "Infinite money printer" untouched.
