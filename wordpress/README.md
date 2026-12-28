# HERO Mission Control, the WordPress theme

This is the new design for the 16 herobase.io pages that WordPress serves. The wallet, swap, staking and other app pages stay in the React app.

Nothing here deploys itself. Installing the theme needs the owner's go.

## Put it on the site

**Do this before the next app deploy.** The old WordPress pages load the app's files by exact build name, such as `/assets/index-ZEXsqj-K.js`. A deploy deletes those files and makes new ones, which would leave the old pages without styling. Pages on this theme use only the theme's own files, so a deploy can't affect them. For the same reason, don't put an old page back after a deploy without pointing it at the new files.

1. Take a full WordPress backup.
2. In WordPress, go to **Appearance > Themes > Add New Theme > Upload Theme**. Pick `herobase.zip` and choose **Install Now**.
3. Choose **Activate**. The 16 pages look exactly the same as before. Blog posts, search and the "not found" page change right away.
4. Go to **Appearance > HERO site**.
5. Choose **Preview** next to a page. Only you can see it.
6. Choose **Switch on** next to `/disclaimer` first. It's the quietest page.
7. Clear the Cloudflare cache for that address, open it in a private window, and check it.
8. If it's good, switch on the rest.

To go back, choose **Put the old page back** on one page, or **Put every old page back**. The old text, title, search text and app hook come back exactly as they were.

With WP-CLI: `wp hero status`, `wp hero on /start`, `wp hero off /start`, or leave the address out for all pages.

## Change a page

Open **Pages**, pick the page and edit it. The words are ordinary WordPress blocks. The coin, supply ribbon, fee table, tool ribbons and rank finder are blocks with their own settings on the right.

| To change | Go to |
|---|---|
| The orange or red notice, and the links to HERO Cards that go with the pause | Appearance > HERO site |
| The menu, header or footer | Appearance > Editor > Patterns > Template parts |
| Supply numbers, tools, ranks, contract addresses | `client/src/mission/landingContent.ts`, then `node wordpress/build.mjs --zip` |

## HERO's trading fee

The Tokenomics page reads the fee from both token contracts every 15 minutes. When the owner changes a fee on the blockchain, the page follows by itself. If a network doesn't answer, the last good reading stays up with its date.

This needs the web server to reach `rpc.pulsechain.com` and `mainnet.base.org`. If it can't, the page shows the values read by hand on December 26, 2026 (Pacific).

## Day/night and languages

The header has a day/night button and a language list: English, Spanish, French, German and Portuguese. The app has the same two, and a choice made in one shows up in the other. Night and English are the defaults.

Pages are always written and stored in English. For another language, `site.js` swaps the words in the visitor's browser, so there are no translated copies of a page to keep up to date, and Google keeps reading the English one. Text with no translation stays in English. So does the legal text on the two disclaimer pages, on purpose: the English version is the one that counts.

The words live in `client/public/i18n/`, one file per language, as `"English": "translation"`. `#` stands for a number and `{}` for a name or amount the page fills in. When you change an English sentence, change it in every file, then run `node wordpress/build.mjs`. To add a language, add its file, then add it to `LANGS` in `client/public/site.js` and `HERO_LANGS` in `inc/blocks.php`. The tests fail if a list is missing a phrase, a number or a name.

## Visitor counts

The theme puts the same Google Analytics tag on its pages as the old ones. Google only counts a visit if the site's security header lets the tag load. The header in this repo does. The live site also has a Cloudflare rule that sets this header, and on December 26, 2026 it didn't. Changing that rule needs its own go. It has to allow:

- `script-src`: `https://www.googletagmanager.com`
- `connect-src`: `https://www.googletagmanager.com`, `https://*.google-analytics.com` and `https://*.analytics.google.com`

Until then the pages work normally, but visits aren't counted.

## News posts

`/community` shows each post in full, so it works with today's setup. Single posts have their own address, and the public web server doesn't send those to WordPress yet. If you want links to single posts, set **Settings > Permalinks** to `/blog/%postname%` and add a `location ^~ /blog/` rule next to the web server's existing WordPress rules. That's a server change, so it needs its own go.

## For developers

- `node wordpress/build.mjs` copies shared facts, styles, fonts and art from the app into the theme. `--check` fails if they've drifted, and a test runs it.
- `herobase/inc/pages.php` holds the starting text of all 16 pages. Editing it doesn't change pages that are already switched on.
- `herobase/inc/setup.php` does the switching. It saves a backup, reads it back, and stops if the two don't match.
- The site's security headers may block styles written inside a page. The theme moves them to `wp-content/uploads/hero/`. If that folder can't be written, pages still work with the theme's own files.
- Each changed page adds one file of about 50 KB to that folder, and old ones stay. To tidy up, delete the folder's contents and clear the Cloudflare cache straight away. The files come back as pages are opened.
- Needs WordPress 6.6 and PHP 8.0 or newer. Tested on WordPress 7.1.5 with PHP 8.3.
