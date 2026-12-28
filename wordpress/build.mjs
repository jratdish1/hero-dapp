#!/usr/bin/env node
/**
 * Fills the WordPress theme with the files it shares with the React app, then zips it.
 * The app is the source for shared facts, styles, fonts and art, so the two can't drift.
 *
 *   node wordpress/build.mjs          write the generated files
 *   node wordpress/build.mjs --check  fail if they are out of date (writes nothing)
 *   node wordpress/build.mjs --zip    also write wordpress/dist/herobase.zip
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const theme = path.join(root, "wordpress/herobase");
const app = path.join(root, "client/src");
const out = new Map();

const bundle = async (code, opts) => {
  const r = await build({ stdin: { contents: code, resolveDir: app, loader: "ts" }, bundle: true, write: false, format: "esm", alias: { "@": app }, define: { "import.meta.env": "{}" }, ...opts });
  return r.outputFiles[0].contents;
};

// Facts: tokens, supply, tools, ranks, contracts, footer links, paused routes.
const js = await bundle(
  `export * from "./mission/landingContent"; export { RANKS } from "./mission/ranks"; import { isPaused, LOCKED_PATHS, SERVER_PAUSED, TRADING_PATHS } from "./mission/pausedPaths"; export const PAUSED = [...TRADING_PATHS, ...LOCKED_PATHS].filter((p) => isPaused(p)); export const CLOSED = [...SERVER_PAUSED];
   export { HERO_INCIDENT_HEADLINE, HERO_INCIDENT_MESSAGE } from "./lib/incident-flags";
   export { SECURITY_NOTICE_TITLE, SECURITY_NOTICE_TEXT, SECURITY_NOTICE_DEFANG_NOTE, DO_NOT_FUND_LIST } from "./lib/securityContainment";
   export { TOKEN_AUDIT_PDF_URL, TOKEN_KYC_PDF_URL } from "./lib/external-links";`,
  { platform: "node" },
);
const m = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
const facts = {
  tokens: m.TOKENS, supply: { total: m.SUPPLY_TOTAL, taken: m.SUPPLY_TAKEN, parts: m.SUPPLY },
  tools: m.TOOLS.map((t) => ({ ...t, weave: m.weave(t.stripes) })), ranks: m.RANKS, badges: m.BADGES, contracts: m.CONTRACTS, footer: m.FOOTER, steps: m.STEPS, paused: m.PAUSED.filter((p) => !p.includes(":")), closed: m.CLOSED,
  notice: { headline: m.HERO_INCIDENT_HEADLINE, message: m.HERO_INCIDENT_MESSAGE },
  avoid: { title: m.SECURITY_NOTICE_TITLE, text: m.SECURITY_NOTICE_TEXT, note: m.SECURITY_NOTICE_DEFANG_NOTE, list: m.DO_NOT_FUND_LIST },
  proof: { audit: m.TOKEN_AUDIT_PDF_URL, kyc: m.TOKEN_KYC_PDF_URL },
};
out.set("inc/facts.json", Buffer.from(`${JSON.stringify(facts, null, 1)}\n`));

// Page icons, from lucide (ISC licence).
const icons = {};
for (const n of ["award", "book-open", "bot", "circle-play", "compass", "flame", "gift", "infinity", "landmark", "languages", "map", "megaphone", "moon", "network", "newspaper", "radio", "scroll-text", "shield-check", "sun", "tent", "users", "vote"]) {
  const { default: Icon } = await import(pathToFileURL(path.join(root, `node_modules/lucide-react/dist/esm/icons/${n}.js`)).href);
  icons[n] = renderToStaticMarkup(createElement(Icon)).replace(/^<svg[^>]*>|<\/svg>$/g, "");
}
out.set("inc/icons.json", Buffer.from(`${JSON.stringify(icons, null, 1)}\n`));

out.set("assets/js/coin.js", Buffer.concat([Buffer.from("/*! HERO challenge coin. Built from client/src/mission/coin3d.ts. Includes three.js, MIT licence, https://threejs.org */\n"), Buffer.from(await bundle('export { mountCoin } from "./mission/coin3d";', { minify: true, legalComments: "none", target: "es2020" }))]));
out.set("assets/js/site.js", readFileSync(path.join(root, "client/public/site.js")));
for (const f of readdirSync(path.join(root, "client/public/i18n"))) out.set(`assets/js/i18n/${f}`, readFileSync(path.join(root, "client/public/i18n", f)));
out.set("assets/css/landing.css", readFileSync(path.join(app, "mission/landing.css")));
out.set("assets/css/notice.css", readFileSync(path.join(app, "mission/notice.css")));
for (const f of ["big-shoulders.woff2", "overpass.woff2", "LICENSES.txt"]) out.set(`assets/fonts/${f}`, readFileSync(path.join(root, "client/public/fonts", f)));
for (const f of ["coin.webp", "formation.webp", "hero-face.webp", "mark.webp"]) out.set(`assets/img/${f}`, readFileSync(path.join(root, "client/public/mission", f)));

const stale = [...out].filter(([f, b]) => !existsSync(path.join(theme, f)) || !readFileSync(path.join(theme, f)).equals(Buffer.from(b)));
if (process.argv.includes("--check")) {
  if (stale.length) {
    console.error(`Out of date: ${stale.map(([f]) => f).join(", ")}. Run node wordpress/build.mjs`);
    process.exit(1);
  }
  console.log(`Theme files match the app: PASS (${out.size} files)`);
} else {
  for (const [f, b] of stale) {
    mkdirSync(path.dirname(path.join(theme, f)), { recursive: true });
    writeFileSync(path.join(theme, f), b);
  }
  console.log(`${stale.length} of ${out.size} shared files updated`);
}
if (process.argv.includes("--zip")) {
  const dist = path.join(root, "wordpress/dist");
  mkdirSync(dist, { recursive: true });
  rmSync(path.join(dist, "herobase.zip"), { force: true });
  execFileSync("zip", ["-qrX", path.join(dist, "herobase.zip"), "herobase", "-x", "*.DS_Store"], { cwd: path.join(root, "wordpress") });
  console.log("wordpress/dist/herobase.zip");
}
