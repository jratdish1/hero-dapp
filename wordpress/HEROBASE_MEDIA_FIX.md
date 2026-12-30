# herobase.io /media: serve the existing explainer in HTML

Draft only. Nothing in this change deploys automatically.

## What changes

- `wordpress/mu-plugins/vets-herobase-media.php` adds the self-hosted explainer video once to the HTML that the current WordPress `/media` page serves, and limits the empty-state message to community uploads.
- `wordpress/tests/legacy-media-app.patch` makes the same wording change in `client/src/pages/MediaHub.tsx`, the component used by the currently deployed app (`34b9c25355417c118eee45a44c06f56086486913`, previously `seo/herobase-sitemap-prerender-20261116`). That branch has since been deleted, and `main` no longer contains this component. The patch is included here so both parts of the fix are reviewed together.
- `/media` stays in the sitemap and keeps its canonical URL and robots directives. No database content is edited.

If the site moves to the new WordPress theme first, neither part is needed: the plugin only affects pages whose `_vets_canvas_mode` is `spa`, and the new theme already writes its own media into HTML.

## Tests

```bash
php -l wordpress/mu-plugins/vets-herobase-media.php
php wordpress/tests/herobase-media-test.php
pnpm exec vitest run client/src/mission/herobaseMedia.test.ts
```

The Vitest wrapper runs the PHP test when PHP is installed.

## Deploy (requires the owner's approval and the normal review gates)

1. Recheck that `https://herobase.io/hero-explainer-edited.mp4` returns 200 with `video/mp4`. Confirm the live bundle is still `/assets/index-ZEXsqj-K.js`; if production has changed, rebase the app change on the deployed source.
2. In a separate checkout, apply the app patch:

   ```bash
   git checkout --detach 34b9c25355417c118eee45a44c06f56086486913
   git apply --check /path/to/wordpress/tests/legacy-media-app.patch
   git apply /path/to/wordpress/tests/legacy-media-app.patch
   pnpm install --frozen-lockfile
   pnpm exec vite build
   node scripts/prerender-seo-routes.mjs --shell dist/public/index.html --out dist/public
   ```

   Use the normal production build settings so wallet connections keep working. Do not deploy `main` as part of this fix; `main` contains a redesign that is not live.
3. Back up VDS-S `/opt/hero-dapp/dist/public` and make sure the rollback copy can be restored. Record that the new WordPress plugin does not yet exist in VPS2 `/var/www/staging-wp/herobase/wp-content/mu-plugins/`.
4. Copy the new hashed files into VDS-S `/opt/hero-dapp/dist/public/assets/` first. Then publish the rebuilt prerendered HTML, keeping the independently maintained `privacy/`, `terms/`, `legal/`, and the live `sitemap.xml` and video files. Do not use `rsync --delete`, and keep the previous hashed assets. No server restart is needed.
5. On VPS2, lint the plugin and install it as `wp-content/mu-plugins/vets-herobase-media.php` (mode 644, owner `wp_herobase:wp_herobase`), renaming it into place only after the upload is complete. Delete only the WordPress canvas shell transient `vets_spa_d215367d9efe4f57561770398f3e1744` so WordPress picks up the new app shell.
6. Purge only the affected herobase.io page URLs from Cloudflare, including `/media`.
7. Verify `/media` returns 200 without redirects, has one explainer player in the initial HTML, shows "Community uploads" after rendering, and keeps its self-canonical URL. Verify the homepage still contains "Infinite money printer", and check `/ecosystem`, `/dao`, `/stake`, and the wallet pages.

## Rollback

1. Move `/var/www/staging-wp/herobase/wp-content/mu-plugins/vets-herobase-media.php` out of the WordPress web root. The original stored page content reappears immediately.
2. Restore the VDS-S public files from the backup taken in step 3, writing the old HTML back before removing any new assets.
3. Delete the same WordPress canvas shell transient on VPS2.
4. Purge the same Cloudflare URLs and repeat the verification.
