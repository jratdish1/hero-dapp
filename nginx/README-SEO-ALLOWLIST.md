# herobase.io SEO nginx allowlist

Install at deploy time on VDS-S (do not restart nginx; test then reload):

1. Copy `herobase-seo-map.conf` to `/etc/nginx/conf.d/herobase-seo-map.conf` (http context).
2. Copy `herobase-spa-allowlist.conf` to `/etc/nginx/snippets/herobase-spa-allowlist.conf`.
3. In both the `:80` and `:443` `herobase.io` server blocks, `include` the snippet. Keep the existing `root` (currently `/opt/hero-dapp/dist/public`).
4. `nginx -t && nginx -s reload`.

The snippet:

- 301s App.tsx redirect aliases (`/farm` → `/bootcamp`, `/nfts` → `/nft`, etc.)
- trims trailing slashes on real routes
- serves prerendered `/<route>/index.html` for known SPA routes
- sends the security headers from `herobase-cache-headers.conf` with those pages and with `404.html`, and leaves WordPress and API locations alone (don't include both files: each defines `location /`)
- proxies `/api` and `/trpc` (tRPC, login, OAuth) to `127.0.0.1:3000`
- returns a real 404 (via `/404.html`) for unknown paths such as `/wp-login.php`, `/wp-json/`, `/sitemap_index.xml`

Do not add a catch-all `try_files ... /index.html` fallback. The Vite build runs `scripts/prerender-seo-routes.mjs` to write the per-route HTML, sitemap (`lastmod` = build date), robots.txt, and `404.html` into `dist/public`.

# Incident protections (restored 2026-11-16)

Also install, without loosening the SEO allowlist:

1. `hero-incident-trpc-block.conf` → `/etc/nginx/conf.d/` (http-context map).
2. `herobase-incident.conf` → `/etc/nginx/snippets/` and include it in both herobase.io server blocks. This adds the tRPC write 403 and the `/nft` maintenance page (`/api` and `/trpc` proxying lives in `herobase-spa-allowlist.conf`). `/swap` and the trading writes left both files when the owner reopened trading on 2026-12-27, so a server still running the older copies keeps trading closed.
3. `wallet-incident.conf` similarly for wallet.herobase.io (write block + maintenance; no API proxy).
4. Copy `client/public/maintenance-swap-nft.html` into both docroots. The revoke link is https://vicfoundation.com/ (not revoke.cash).
5. `nginx -t && nginx -s reload`.

`/swap` and `/nft` are omitted from the sitemap and prerendered with `noindex`. `/swap` can come back once trading has been open for a while.
