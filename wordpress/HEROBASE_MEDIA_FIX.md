# herobase.io /media: serve the existing explainer in HTML

Draft only. Nothing in this change deploys automatically.

## What changes

- `wordpress/mu-plugins/vets-herobase-media.php` adds the self-hosted explainer video once to the HTML that the current WordPress `/media` page serves, and limits the empty-state message to community uploads.
- The app wording changes are committed on [fix/herobase-media-app-production-20261230](https://github.com/jratdish1/hero-dapp/commit/694de32256c6de85b589b809dfe3fb08e41b35a7), commit `694de32256c6de85b589b809dfe3fb08e41b35a7`. Its only parent is the deployed source `34b9c25355417c118eee45a44c06f56086486913`. It changes only the two text strings in `client/src/pages/MediaHub.tsx`. `wordpress/tests/legacy-media-app.patch` is the same change, kept here for review and testing. Do not merge that production branch into `main`: `main` contains a redesign that is not live and no longer has `MediaHub.tsx`.
- `/media` stays in the sitemap and keeps its canonical URL and robots directives. No database content is edited.

If the site moves to the new WordPress theme first, neither part is needed: the plugin only affects pages whose `_vets_canvas_mode` is `spa`, and the new theme already writes its own media into HTML.

## Tests

```bash
php -l wordpress/mu-plugins/vets-herobase-media.php
php wordpress/tests/herobase-media-test.php
pnpm exec vitest run client/src/mission/herobaseMedia.test.ts
```

The Vitest wrapper runs the PHP test when PHP is installed.

The patch test applies the patch to a saved copy of `MediaHub.tsx` and verifies its Git blob hash, so it also runs in a shallow checkout. CI additionally fetches the two pinned commits and compares their complete trees. Outside CI, a checkout without those commits skips only the complete-tree comparison and explains which commits are missing.

The pinned production commit `694de32256c6de85b589b809dfe3fb08e41b35a7` was built successfully with Vite, prerendered 38 routes and 25 sitemap entries, and passed 497 Vitest tests and 14 prerender tests.

## Where the WordPress content is rendered

The saved WordPress HTML is **inside** `<div id="root">`. The live VETS Canvas plugin inserts it there for crawlers and visitors without JavaScript. `client/src/main.tsx` uses React's `createRoot`, which replaces the contents of `#root`.

| State | Explainer players from the WordPress plugin | App's HERO Ecosystem Explainer player | App's existing "Featured" player, which also uses the explainer file |
| --- | --- | --- | --- |
| Initial HTML, or JavaScript disabled | 1 | 0 | 0 |
| After React loads | 0 | 1 | 1 (pre-existing) |

This change does not add duplicate players for visitors. The app already played the same file in its separate slot labeled "Featured: Vets2Hero Music Video" before this change. That pre-existing mislabeled player is left unchanged for the owner to decide; no replacement video was chosen.

## Compatibility with the live canvas plugin

Read-only inspection of VPS2 `/var/www/staging-wp/herobase/wp-content/mu-plugins/` on 2026-12-30 found:

- `vets-canvas.php`: SHA-256 `e5dd5095bd88f6468fcad09f9b64bc21550d0932bca49fe0ce1e9756b08feb87`
- `vets-canvas/template.php`: SHA-256 `9fd587e6313da4915bda40947bca6db31efea37a54da9ef7b0e901ba94665cc0`
- `vets-herobase-og-image.php`: SHA-256 `7528cc82f6874ce2579f30483559bb8ce4922b0b9fe0ec2fb220bc1938d7b0f7`

The current live canvas files are identical to the private copies used for testing. VETS Canvas applies `the_content` in `vets_canvas_body()` for `spa` pages and places the result inside `#root`. The new plugin uses a different priority (20), declares different functions, adds no output buffer, and emits no script. The OG image plugin only filters front-page social metadata.

A private copy in a temporary directory on VPS2 loaded all of these plugins together with stubbed WordPress functions and rendered the actual canvas template. All 15 cases passed, covering the baseline, both plugin load orders, trailing slashes, query strings, another canvas page, static canvas mode, REST requests, an existing plain link, an existing video, and a missing anchor paragraph. No conflict was found, and the temporary directory was removed. This test did not load the complete WordPress installation. The PHP DOM extension used by the plugin is enabled on VPS2.

## Deploy (requires the owner's approval and the normal review gates)

Build and deploy **only** commit `694de32256c6de85b589b809dfe3fb08e41b35a7` for the app. The branch name is only a reference; do not build whatever the branch or `main` points to later.

1. Recheck that `https://herobase.io/hero-explainer-edited.mp4` returns 200 with `video/mp4`. Confirm the live bundle served by `https://herobase.io/media` is still `/assets/index-ZEXsqj-K.js`, the bundle from `34b9c25355417c118eee45a44c06f56086486913`. If it is not exactly that bundle, **stop and get a new review** before changing anything. Also recheck the live canvas plugin hashes above; if they changed, stop and repeat the compatibility test.
2. In a separate clean checkout, check out and build the pinned commit:

   ```bash
   set -e
   git fetch origin 694de32256c6de85b589b809dfe3fb08e41b35a7
   git checkout --detach 694de32256c6de85b589b809dfe3fb08e41b35a7
   test "$(git rev-parse HEAD)" = "694de32256c6de85b589b809dfe3fb08e41b35a7"
   test -z "$(git status --porcelain)"
   pnpm install --frozen-lockfile
   pnpm test
   pnpm exec vite build
   node scripts/prerender-seo-routes.mjs --shell dist/public/index.html --out dist/public
   ```

   Run these commands in one script or subshell so that `set -e` stops later steps after a failure. Use the normal production build settings so wallet connections keep working. Do not deploy `main` as part of this fix; `main` contains a redesign that is not live. The verified test build of this commit produced `/assets/index-DHsUcDG8.js`; different build settings can change hashed asset names, so record the actual asset name from the approved build.
3. Back up VDS-S `/opt/hero-dapp/dist/public` and make sure the rollback copy can be restored. Record that the new WordPress plugin does not yet exist in VPS2 `/var/www/staging-wp/herobase/wp-content/mu-plugins/`.
4. Copy the new hashed files into VDS-S `/opt/hero-dapp/dist/public/assets/` first. Then publish the rebuilt prerendered HTML, keeping the independently maintained `privacy/`, `terms/`, `legal/`, and the live `sitemap.xml` and video files. Do not use `rsync --delete`, and keep the previous hashed assets. No server restart is needed.
5. On VPS2, lint the plugin and install it as `wp-content/mu-plugins/vets-herobase-media.php` (mode 644, owner `wp_herobase:wp_herobase`), renaming it into place only after the upload is complete. Delete only the WordPress canvas shell transient `vets_spa_d215367d9efe4f57561770398f3e1744` so WordPress picks up the new app shell.
6. Purge only the affected herobase.io page URLs from Cloudflare, including `/media`.
7. Verify `/media` returns 200 without redirects and keeps its self-canonical URL. In the initial HTML response (and with JavaScript disabled), expect exactly one `<video>` whose `src`, or whose `<source>` child's `src`, is `/hero-explainer-edited.mp4`. It must be inside `#root [data-vets-media="1"]`, under "HERO Ecosystem Explainer".
8. Open `/media` in a browser with JavaScript enabled and wait until React has mounted: the app's "Community uploads" text is visible and the `[data-vets-media="1"]` element has been replaced. Then run this in the browser console:

   ```javascript
   (() => {
     const videos = [...document.querySelectorAll("video")];
     const explainer = videos.filter(v =>
       [v.getAttribute("src"), ...[...v.querySelectorAll("source")].map(s => s.getAttribute("src"))]
         .some(src => src && new URL(src, location.href).pathname === "/hero-explainer-edited.mp4"));
     return {
       pluginBlocks: document.querySelectorAll('[data-vets-media="1"]').length,
       explainerPlayers: explainer.length,
       outsideRoot: explainer.filter(v => !v.closest("#root")).length,
       communityUploads: document.body.innerText.includes("Community uploads"),
     };
   })();
   ```

   Expect `pluginBlocks: 0`, `explainerPlayers: 2`, `outsideRoot: 0`, and `communityUploads: true`. The two React players are the app's one HERO Ecosystem Explainer player and the pre-existing separate "Featured: Vets2Hero Music Video" player. There must be exactly one explainer under "HERO Ecosystem Explainer" and no leftover WordPress player. If the WordPress player remains alongside React, or the counts differ, stop and roll back. Repeat for `/media?utm_source=test`. Verify the homepage still contains "Infinite money printer", and check `/ecosystem`, `/dao`, `/stake`, and the wallet pages.

## Rollback

1. Move `/var/www/staging-wp/herobase/wp-content/mu-plugins/vets-herobase-media.php` out of the WordPress web root. The original stored page content reappears immediately.
2. Restore the VDS-S public files from the backup taken in step 3, writing the old HTML back before removing any new assets.
3. Delete the same WordPress canvas shell transient on VPS2.
4. Purge the same Cloudflare URLs and repeat the verification.
