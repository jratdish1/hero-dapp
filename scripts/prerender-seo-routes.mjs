#!/usr/bin/env node
/**
 * Build-time SEO prerender for herobase.io.
 *
 * Reads the built (or source) SPA shell HTML and writes:
 *   - per-route <route>/index.html with unique title, description, self canonical
 *     and crawlable footer/noscript nav (SPA still boots; #root is unchanged)
 *   - sitemap.xml with lastmod (indexable 200 routes only)
 *   - robots.txt with a single consistent Allow for GPTBot, ClaudeBot, Google-Extended
 *   - 404.html
 *   - ../nginx/herobase-spa-allowlist.conf (deploy snippet, outside the docroot)
 *
 * Usage:
 *   node scripts/prerender-seo-routes.mjs --shell <index.html> --out <dir>
 *   --lastmod YYYY-MM-DD (default: today UTC date)
 *   --nginx-out <dir> (default: <out>/../nginx; never inside <out>)
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ORIGIN = "https://herobase.io";

/** Real SPA routes from client/src/App.tsx (exact paths, not redirects). */
export const REAL_ROUTES = [
  { path: "/", title: "HERO Dapp - PulseChain DEX Aggregator", description: "Trade $HERO and $VETS on PulseChain and BASE. DEX aggregator with gasless swaps, DCA orders, limit orders, portfolio tracking, and LP staking.", changefreq: "weekly", priority: "1.0", index: true },
  { path: "/swap", title: "Swap | HERO Dapp", description: "See what buying HERO costs at any size, fees and price impact included, before you trade on PulseChain or Base.", changefreq: "daily", priority: "0.9", index: false, robots: "noindex, nofollow" },
  { path: "/wallet", title: "Wallet | HERO Dapp", description: "Copy your address, check one before you send to it, and find the official PulseChain and Base bridges.", changefreq: "weekly", priority: "0.6", index: false, robots: "noindex, follow" },
  { path: "/portfolio", title: "Portfolio | HERO Dapp", description: "Paste a wallet address to see its HERO, VETS and coins on PulseChain and Base. No connection needed.", changefreq: "daily", priority: "0.7", index: false, robots: "noindex, follow" },
  { path: "/dashboard", title: "Dashboard | HERO Dapp", description: "Your holdings, HERO and VETS prices, and the pools behind them, on one screen.", changefreq: "daily", priority: "0.8", index: false, robots: "noindex, follow" },
  { path: "/dca", title: "DCA Orders | HERO Dapp", description: "Plan regular buys of HERO or VETS and add reminders to your calendar. You make each buy yourself.", changefreq: "weekly", priority: "0.7", index: false, robots: "noindex, follow" },
  { path: "/limits", title: "Limit Orders | HERO Dapp", description: "Name your price for a HERO trade on PulseChain and see how the order gets filled.", changefreq: "weekly", priority: "0.7", index: false, robots: "noindex, follow" },
  { path: "/approvals", title: "Token Approvals | HERO Dapp", description: "See which contracts can spend the tokens in your wallet on PulseChain and Base.", changefreq: "monthly", priority: "0.6", index: false, robots: "noindex, follow" },
  { path: "/bootcamp", title: "Boot Camp | HERO Dapp", description: "HERO Boot Camp: learn and participate in the HERO ecosystem programs.", changefreq: "weekly", priority: "0.7", index: true },
  { path: "/stake", title: "Stake HERO | HERO Dapp", description: "HERO pools on PulseChain and Base: what they earned lately, and what happens when the price moves.", changefreq: "weekly", priority: "0.8", index: true },
  { path: "/stake/base", title: "Stake on Base | HERO Dapp", description: "HERO pools on Base: what they earned lately, and what happens when the price moves.", changefreq: "weekly", priority: "0.7", index: true },
  { path: "/stake/dai", title: "Stake HERO to DAI | HERO Dapp", description: "Stake HERO and get paid in DAI. See what it pays, how the lock works, and how to leave without a penalty.", changefreq: "weekly", priority: "0.7", index: true },
  { path: "/media", title: "Media | HERO Dapp", description: "News, videos and media from the HERO ecosystem and VIC Foundation.", changefreq: "weekly", priority: "0.6", index: true },
  { path: "/ai", title: "AI Assistant | HERO Dapp", description: "Ask about HERO, liquidity pools and common scams. An AI writes the answers, so check anything that costs you money.", changefreq: "monthly", priority: "0.6", index: false, robots: "noindex, follow" },
  { path: "/tokenomics", title: "Tokenomics | HERO Dapp", description: "HERO tokenomics: supply, utility and how the token supports the VIC Foundation mission.", changefreq: "monthly", priority: "0.8", index: true },
  { path: "/nft", title: "NFT Collection | HERO Dapp", description: "HERO Cards: troops, first responders and warriors from history, drawn as collectible cards.", changefreq: "weekly", priority: "0.7", index: false, robots: "noindex, nofollow" },
  { path: "/ecosystem", title: "Ecosystem | HERO Dapp", description: "Discover projects and partners in the HERO and VIC Foundation ecosystem.", changefreq: "monthly", priority: "0.6", index: true },
  { path: "/community", title: "Community | HERO Dapp", description: "Community updates, posts and resources from HERO and the VIC Foundation.", changefreq: "weekly", priority: "0.7", index: true },
  { path: "/community-hub", title: "Community Hub | HERO Dapp", description: "The HERO Community Hub for galleries, events and member highlights.", changefreq: "weekly", priority: "0.6", index: true },
  { path: "/dao", title: "DAO | HERO Dapp", description: "HERO DAO overview: governance, proposals, delegates and treasury.", changefreq: "weekly", priority: "0.7", index: true },
  { path: "/dao/proposals", title: "DAO Proposals | HERO Dapp", description: "Read ideas from the HERO community and see how people voted. Votes guide the team and don’t move money.", changefreq: "weekly", priority: "0.6", index: true },
  { path: "/dao/proposals/create", title: "Create a Proposal | HERO Dapp", description: "Put an idea in front of the HERO community.", changefreq: "monthly", priority: "0.4", index: false },
  { path: "/dao/treasury", title: "DAO Treasury | HERO Dapp", description: "Where to see the VIC Foundation’s own books, and what a community vote can and can’t do.", changefreq: "monthly", priority: "0.6", index: true },
  { path: "/dao/delegates", title: "DAO Delegates | HERO Dapp", description: "Past HERO DAO delegates, kept as a public record. Delegating is switched off.", changefreq: "monthly", priority: "0.6", index: true },
  { path: "/bots", title: "ABLE Bots | HERO Dapp", description: "Learn about ABLE bots in the HERO ecosystem.", changefreq: "monthly", priority: "0.6", index: true },
  { path: "/start", title: "Start Here | HERO Dapp", description: "Get started with the HERO Dapp: a short onboarding for veterans and new users.", changefreq: "monthly", priority: "0.5", index: true },
  { path: "/explainer", title: "Explainer | HERO Dapp", description: "Watch the HERO Dapp explainer and learn how the ecosystem works.", changefreq: "monthly", priority: "0.5", index: true },
  { path: "/directory", title: "Ecosystem Directory | HERO Dapp", description: "Directory of HERO and VIC Foundation ecosystem projects.", changefreq: "monthly", priority: "0.6", index: true },
  { path: "/dex-analytics", title: "DEX Analytics | HERO Dapp", description: "Where HERO and VETS trade on PulseChain and Base, how deep each pool is, and how busy it was today.", changefreq: "weekly", priority: "0.6", index: true },
  { path: "/burn", title: "Buy and Burn | HERO Dapp", description: "How much HERO has been burned for good, read straight from PulseChain.", changefreq: "weekly", priority: "0.6", index: true },
  { path: "/nft-mint", title: "NFT Mint | HERO Dapp", description: "How minting a HERO Card works, and whether minting is open.", changefreq: "monthly", priority: "0.5", index: true },
  { path: "/dao-proposals", title: "Vote | HERO Dapp", description: "What the HERO community is deciding right now.", changefreq: "weekly", priority: "0.5", index: false, robots: "noindex, follow" },
  { path: "/giveaways", title: "Giveaways | HERO Dapp", description: "Current HERO community giveaways.", changefreq: "weekly", priority: "0.5", index: true },
  { path: "/holder-rewards", title: "Holder Rewards | HERO Dapp", description: "HERO holder rewards and benefits.", changefreq: "weekly", priority: "0.5", index: true },
  { path: "/spin", title: "Spin Wheel | HERO Dapp", description: "One free HERO spin a day. See your chances before you play.", changefreq: "weekly", priority: "0.4", index: false, robots: "noindex, follow" },
  { path: "/beta-disclaimer", title: "Beta Disclaimer | HERO Dapp", description: "Beta software disclaimer for the HERO Dapp.", changefreq: "yearly", priority: "0.3", index: true },
  { path: "/disclaimer", title: "Disclaimer | HERO Dapp", description: "Software disclaimer for the HERO Dapp.", changefreq: "yearly", priority: "0.3", index: true },
  { path: "/login", title: "Login | HERO Dapp", description: "Sign-in for the site’s operator.", changefreq: "yearly", priority: "0.1", index: false, robots: "noindex, follow" },
];

/** Client-side Redirect routes in App.tsx — served as nginx 301s. */
export const REDIRECTS = [
  { from: "/farm", to: "/bootcamp" },
  { from: "/dapp-farm", to: "/bootcamp" },
  { from: "/stake-base", to: "/stake/base" },
  { from: "/stake-dai", to: "/stake/dai" },
  { from: "/nfts", to: "/nft" },
  { from: "/ai-assistant", to: "/ai" },
  { from: "/able-bots", to: "/bots" },
  { from: "/liberty-swap", to: "/swap" },
  { from: "/buy-and-burn", to: "/burn" },
  { from: "/pools", to: "/dex-analytics" },
  { from: "/stake/hero", to: "/stake/dai" },
  { from: "/whitepaper", to: "https://docs.vicfoundation.com" },
];

export const NAV_LINKS = [
  ["/", "Home"],
  ["/start", "Start Here"],
  ["/dex-analytics", "DEX Analytics"],
  ["/dashboard", "Dashboard"],
  ["/portfolio", "Portfolio"],
  ["/dca", "DCA"],
  ["/limits", "Limit Orders"],
  ["/approvals", "Approvals"],
  ["/bootcamp", "Boot Camp"],
  ["/stake", "Stake"],
  ["/tokenomics", "Tokenomics"],
  ["/nft-mint", "NFT Mint"],
  ["/media", "Media"],
  ["/ai", "AI Assistant"],
  ["/ecosystem", "Ecosystem"],
  ["/directory", "Directory"],
  ["/community", "Community"],
  ["/dao", "DAO"],
  ["/bots", "ABLE Bots"],
  ["/explainer", "Explainer"],
  ["/burn", "Buy & Burn"],
  // t347u Wave 2: inbound links for sitemap routes that had none, plus the wallet app.
  ["/community-hub", "Community Hub"],
  ["/giveaways", "Giveaways"],
  ["/holder-rewards", "Holder Rewards"],
  ["/beta-disclaimer", "Beta Disclaimer"],
  ["/disclaimer", "Disclaimer"],
  ["https://wallet.herobase.io/", "HERO Wallet"],
];

export function canonicalFor(path) {
  if (path === "/") return `${ORIGIN}/`;
  return `${ORIGIN}${path}`;
}

/**
 * Search Console soft-404 fix (2026-12-16, WNC-20237597).
 *
 * The prerendered DApp shells carried only the banner + shared nav (~315 chars of
 * visible text), so Google saw 18 sitemap URLs as thin JS shells.
 *
 * (a) APP_ONLY_NOINDEX: wallet-gated / app-only / legacy routes are dropped from
 *     sitemap.xml and prerendered with <meta name="robots" content="noindex, follow">.
 * (b) SEO_CONTENT: public feature pages worth indexing get a route-specific,
 *     visible static summary (h1 + descriptive copy taken from the page itself),
 *     placed OUTSIDE #root so the SPA keeps it after hydration.
 */
export const APP_ONLY_NOINDEX = [
  "/wallet",
  "/portfolio",
  "/dashboard",
  "/dca",
  "/limits",
  "/approvals",
  "/ai",
  "/dao-proposals",
  "/spin",
];

export const SEO_CONTENT = {
  "/stake": {
    h1: "Pool staking for HERO and VETS",
    body: [
      "See the pools HERO trades in on PulseChain and Base: how much is in each one, how much traded in the last 24 hours, and what the fees would add up to over a year at that pace.",
      "Add HERO and a second token to a pool and you earn a cut of every trade. Some pools can also be staked at a partner farm for extra rewards. Farms are run by other teams, and HERO can’t get tokens back from them.",
      "Pools carry a real risk. When one token rises or falls against the other, you can end up with less than if you’d just held both. The page has a slider that shows how much.",
      "Nothing on this page is financial advice.",
    ],
    links: [["/stake/dai", "Stake HERO, earn DAI"], ["/stake/base", "Pools on Base"], ["/burn", "Burn tracker"], ["/tokenomics", "Tokenomics"]],
  },
  "/stake/base": {
    h1: "HERO pools on Base",
    body: [
      "The HERO pools on the Base network, with how much is in each one, how much traded in the last 24 hours, and what the fees would add up to over a year at that pace.",
      "Each pool links to its chart, so you can check the numbers yourself. Rewards from partner farms come on top, and those farms are run by other teams.",
      "If HERO’s price moves a lot against the other token, a pool can leave you with less than just holding. Nothing on this page is financial advice.",
    ],
    links: [["/stake", "All pools"], ["/stake/dai", "Stake HERO, earn DAI"], ["/dex-analytics", "Every HERO and VETS pool"]],
  },
  "/stake/dai": {
    h1: "Stake HERO, earn DAI",
    body: [
      "Lock HERO in the staking contract on PulseChain or Base and it pays you DAI, a coin built to track the dollar. The page reads what it pays right now from the contract, and says so when it pays nothing.",
      "Staked HERO is locked for a set time. Taking out part of it early costs a penalty. The full withdrawal collects your DAI and returns everything you staked, with no penalty, at any time.",
      "The page shows whether new stakes are open. Never send HERO or DAI to a wallet address because someone says it will top up the pool. Nothing here is financial advice.",
    ],
    links: [["/stake", "Pool staking"], ["/tokenomics", "Tokenomics"], ["/dao", "HERO DAO"]],
  },
  "/dao/proposals": {
    h1: "HERO community proposals",
    body: [
      "Ideas from the HERO community and how people voted on them. The list holds votes run here, older records that are now frozen, and votes held on Snapshot, an outside voting site.",
      "Each signed-in account gets one vote. The number of tokens you hold doesn’t change that.",
      "Votes are advice. They guide the team, but they can’t move money, change a contract or start a transaction.",
    ],
    links: [["/dao", "About the DAO"], ["/dao/treasury", "Treasury"], ["/dao/delegates", "Old delegate records"]],
  },
  "/dao/treasury": {
    h1: "Follow the money",
    body: [
      "HERO gives to the VIC Foundation, a 501(c)(3) nonprofit for military veterans and first responders. The foundation runs its own books, and its dashboard is where to look for balances, wallets and update times.",
      "This app doesn’t hold, move or check that money. A community vote here is advice, and it can’t spend anything.",
      "We link to the foundation’s dashboard and documents instead of repeating their figures, so you always see them at the source.",
    ],
    links: [["/dao", "About the DAO"], ["/dao/proposals", "Proposals"], ["https://dashboard.vicfoundation.com", "VIC Foundation dashboard"]],
  },
  "/dao/delegates": {
    h1: "Past HERO DAO delegates",
    body: [
      "People who once voted on behalf of others in the HERO DAO, with their old voting weight and how many votes they cast. We keep the list so the history stays public.",
      "Delegating is switched off. Each account now has one vote, and you can’t hand yours to someone else.",
      "Nothing on this page carries any weight in a vote today.",
    ],
    links: [["/dao", "About the DAO"], ["/dao/proposals", "Proposals"], ["/dao/treasury", "Treasury"]],
  },
  "/dex-analytics": {
    h1: "Every HERO and VETS pool",
    body: [
      "Where HERO and VETS trade on PulseChain and Base. Sort the pools by how much is in them, how much traded in the last 24 hours, or how the price moved today.",
      "Each pool links to its chart on DexScreener, where the figures come from. A pool with little in it moves a lot on small trades, so check the depth before you buy.",
      "The figures load live and change all day. Nothing on this page is financial advice.",
    ],
    links: [["/stake", "Pool staking"], ["/burn", "Burn tracker"], ["/tokenomics", "Tokenomics"]],
  },
  "/burn": {
    h1: "HERO burn tracker",
    body: [
      "How much HERO has been burned, read straight from PulseChain. Burned HERO sits at an address nobody holds the key to, so it can never be spent.",
      "HERO’s own fee on PulseChain trades is split a few ways, and one part buys HERO from the market to burn it. More trading means more burned.",
      "A smaller supply doesn’t guarantee a higher price. You can check the total yourself on PulseScan.",
    ],
    links: [["/tokenomics", "Tokenomics"], ["/stake", "Pool staking"], ["/dex-analytics", "Every HERO and VETS pool"]],
  },
  "/nft-mint": {
    h1: "Mint a HERO Card",
    body: [
      "HERO Cards are collectible cards of troops, first responders and warriors from history. 1,500 can ever exist, on Base and PulseChain.",
      "You pick up to 20 and confirm in your wallet. Which cards you got stays hidden until the whole set is gone. Then a future block shuffles the order, so nobody can pick the rare ones.",
      "Today a card is art you own. Ideas for holder extras aren’t live. The page shows whether minting is open, and you should never buy or mint from a card contract it says is being replaced.",
    ],
    links: [["/ecosystem", "Ecosystem"], ["/start", "Start here"]],
  },
};

export function seoContentHtml(path) {
  const c = SEO_CONTENT[path];
  if (!c) return "";
  const paras = c.body.map((t) => `<p style="margin:0 0 10px 0">${t}</p>`).join("");
  const links = (c.links || [])
    .map(([href, label]) => `<a href="${href}" style="color:var(--teal,#43c0b6)">${label}</a>`)
    .join(" · ");
  return (
    `<section id="hero-seo-content" data-route="${path}" aria-label="About this page" style="background:var(--bg,#0a0a0c);color:var(--dim,#a7abb4);padding:36px 20px;font-family:Overpass,system-ui,sans-serif;font-size:16px;line-height:1.6;border-top:1px solid rgba(212,175,55,0.28)">` +
    `<div style="max-width:960px;margin:0 auto"><h2 style="color:var(--bone,#f4f1e8);font-size:22px;margin:0 0 10px 0">${c.h1}</h2>${paras}` +
    (links ? `<p style="margin:0">${links}</p>` : "") +
    `</div></section>\n`
  );
}

export function navHtml() {
  const links = NAV_LINKS.map(([href, label]) => `<a href="${href}">${label}</a>`).join(" · ");
  return (
    `<footer id="hero-seo-nav" style="background:var(--bg,#0a0a0c);color:var(--dim,#a7abb4);padding:24px max(20px,calc((100% - 960px) / 2));font-family:Overpass,system-ui,sans-serif;font-size:15px;line-height:2;border-top:1px solid rgba(212,175,55,0.28)">` +
    `<nav aria-label="Site"><p style="margin:0 0 8px 0;color:var(--gold-type,#f5c842);font-weight:700">HERO Dapp</p>${links}</nav>` +
    `<p style="margin:12px 0 0 0"><a href="https://vicfoundation.com/">VIC Foundation</a></p>` +
    `</footer>\n` +
    `<noscript><nav aria-label="Site">${NAV_LINKS.map(([href, label]) => `<a href="${href}">${label}</a>`).join(" · ")}</nav></noscript>\n`
  );
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function applyHead(shell, { path, title, description, robots, index, seo }) {
  // A route kept out of the sitemap must also carry noindex; otherwise it inherits
  // the shell's "index, follow" (e.g. /dao/proposals/create).
  if (index === false && !robots) robots = "noindex, follow";
  const canon = canonicalFor(path);
  let html = shell;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${description}" />`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${canon}" />`
  );
  if (robots) {
    html = html.replace(
      /<meta name="robots" content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${robots}" />`
    );
  }
  html = html.replace(
    /<meta property="og:url" content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${canon}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${title}" />`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${description}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${title}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${description}" />`
  );
  // Route-specific static summary for indexable public feature pages (soft-404 fix).
  // seo:false suppresses it (404 page). Placed before the footer, outside #root.
  const seoBlock = seo === false ? "" : seoContentHtml(path);
  const footer = seoBlock + navHtml();
  if (!html.includes('id="hero-seo-nav"')) {
    html = html.replace(/<\/body>/i, `    ${footer}  </body>`);
  } else if (seoBlock && !html.includes('id="hero-seo-content"')) {
    // The built Vite shell already carries the footer nav: insert the summary before it.
    const i = html.indexOf('<footer id="hero-seo-nav"');
    html = i >= 0 ? html.slice(0, i) + seoBlock + "    " + html.slice(i) : html.replace(/<\/body>/i, `    ${seoBlock}  </body>`);
  }
  return html;
}

export function sitemapXml(routes, lastmod) {
  const items = routes
    .filter((r) => r.index && r.path !== "/login")
    .map((r) => {
      const loc = canonicalFor(r.path);
      return `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod><changefreq>${r.changefreq}</changefreq><priority>${r.priority}</priority></url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}

export function robotsTxt() {
  return `# herobase.io robots.txt
# HERO Dapp — Built for Veterans, by Veterans
# Single consistent rule set. GPTBot, ClaudeBot and Google-Extended are allowed
# (answer-engine visibility). Training crawlers remain disallowed.

User-agent: *
Allow: /
Disallow: /api/
Disallow: /login

User-agent: GPTBot
Allow: /
Disallow: /api/
Disallow: /login

User-agent: ClaudeBot
Allow: /
Disallow: /api/
Disallow: /login

User-agent: Google-Extended
Allow: /
Disallow: /api/
Disallow: /login

User-agent: PerplexityBot
Allow: /
Disallow: /api/
Disallow: /login

User-agent: OAI-SearchBot
Allow: /
Disallow: /api/
Disallow: /login

User-agent: ChatGPT-User
Allow: /
Disallow: /api/
Disallow: /login

User-agent: Amazonbot
Disallow: /

User-agent: Applebot-Extended
Disallow: /

User-agent: Bytespider
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: meta-externalagent
Disallow: /

Sitemap: https://herobase.io/sitemap.xml
`;
}

/** The page security headers, copied from the one file that defines them so the two can't drift. */
export function nginxSecurityHeaders() {
  const conf = readFileSync(fileURLToPath(new URL("../nginx/herobase-cache-headers.conf", import.meta.url)), "utf8");
  const home = conf.match(/location = \/ \{([\s\S]*?)\n\}/)?.[1] ?? "";
  const lines = home.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("add_header ") && !/^add_header (Cache-Control|Pragma|Expires) /.test(l));
  if (!lines.some((l) => l.startsWith("add_header Content-Security-Policy "))) throw new Error("no security headers found in herobase-cache-headers.conf");
  return lines.map((l) => `    ${l}`).join("\n");
}

export function nginxSnippet() {
  const headers = nginxSecurityHeaders();
  const redirLines = REDIRECTS.flatMap(({ from, to }) => {
    const dest = to.startsWith("http") ? to : to;
    return [`    ${from} ${dest};`, `    ${from}/ ${dest};`];
  }).join("\n");

  const trimPaths = REAL_ROUTES.filter((r) => r.path !== "/")
    .map((r) => r.path.replace(/^\//, ""))
    .map(escapeRe)
    .join("|");

  return `# herobase.io SPA allowlist + redirects + real 404s.
# Include from both the :80 and :443 herobase.io server blocks.
# Map file (http context): conf.d/herobase-seo-map.conf is generated next to this
# snippet, or the map below can be copied into conf.d.
#
# Do not fall back to /index.html for unknown paths.

error_page 404 /404.html;

if ($hero_seo_redirect != "") {
    return 301 $hero_seo_redirect$is_args$args;
}

rewrite ^/(${trimPaths})/$ /$1 permanent;

# nginx serves the pages below from disk, so Node's security headers never reach them.
# They are set per page location, not per server, because the WordPress pages in the
# same server block need their own policy. Same values as herobase-cache-headers.conf,
# which can't be included as well: both files define "location /".
location = /404.html {
    default_type text/html;
${headers}
}

location = /404 {
    return 404;
}

location = /404/ {
    return 404;
}

# Dynamic DAO proposal pages share a generic prerendered shell.
location ~ ^/dao/proposals/[A-Za-z0-9_-]+/?$ {
    try_files $uri $uri/index.html /dao/proposals/detail/index.html =404;
${headers}
}

# Proxy backend API, auth, OAuth, and tRPC routes to hero-dapp-server :3000.
location = /api {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location ^~ /api/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location = /trpc {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location ^~ /trpc/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

# Known route prerenders live at <route>/index.html. Unknown paths 404.
# Static assets are served first when the file exists.
location / {
    try_files $uri $uri/index.html =404;
${headers}
}
`;
}

export function nginxMap() {
  const lines = REDIRECTS.flatMap(({ from, to }) => [
    `    ${from} ${to};`,
    `    ${from}/ ${to};`,
  ]).join("\n");
  return `# http-context map for herobase.io SEO redirects.
# Install as /etc/nginx/conf.d/herobase-seo-map.conf
map $uri $hero_seo_redirect {
    default "";
${lines}
}
`;
}

export function notFoundHtml(shell) {
  return applyHead(shell, {
    path: "/404",
    title: "Page not found | HERO Dapp",
    description: "This page does not exist on herobase.io.",
    robots: "noindex, follow",
    seo: false,
  }).replace(
    /<link rel="canonical" href="https:\/\/herobase\.io\/404"\s*\/?>/i,
    ""
  );
}

function parseArgs(argv) {
  const out = { shell: "", outDir: "", nginxOut: "", lastmod: new Date().toISOString().slice(0, 10) };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--shell") out.shell = argv[++i];
    else if (argv[i] === "--out") out.outDir = argv[++i];
    else if (argv[i] === "--lastmod") out.lastmod = argv[++i];
    else if (argv[i] === "--nginx-out") out.nginxOut = argv[++i];
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.shell || !args.outDir) {
    console.error("usage: node prerender-seo-routes.mjs --shell <index.html> --out <dir> [--lastmod YYYY-MM-DD]");
    process.exit(2);
  }
  const shellPath = resolve(args.shell);
  const outDir = resolve(args.outDir);
  const shell = readFileSync(shellPath, "utf8");
  mkdirSync(outDir, { recursive: true });

  // Homepage shell (also used as /index.html)
  const home = REAL_ROUTES.find((r) => r.path === "/");
  writeFileSync(join(outDir, "index.html"), applyHead(shell, home));

  for (const route of REAL_ROUTES) {
    if (route.path === "/") continue;
    const dir = join(outDir, route.path.replace(/^\//, ""));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), applyHead(shell, route));
  }

  // Generic proposal detail shell (not in sitemap)
  const detailDir = join(outDir, "dao/proposals/detail");
  mkdirSync(detailDir, { recursive: true });
  writeFileSync(
    join(detailDir, "index.html"),
    applyHead(shell, {
      path: "/dao/proposals",
      title: "DAO Proposal | HERO Dapp",
      description: "A HERO DAO proposal.",
      robots: "noindex, follow",
      seo: false,
    })
  );

  writeFileSync(join(outDir, "404.html"), notFoundHtml(shell));
  writeFileSync(join(outDir, "sitemap.xml"), sitemapXml(REAL_ROUTES, args.lastmod));
  writeFileSync(join(outDir, "robots.txt"), robotsTxt());

  // Deploy snippets go next to the docroot, never inside it: anything under
  // dist/public is served by nginx (try_files $uri) and would expose server config.
  const nginxDir = args.nginxOut ? resolve(args.nginxOut) : resolve(outDir, "..", "nginx");
  if (nginxDir === outDir || nginxDir.startsWith(outDir + sep)) {
    console.error(`refusing to write nginx snippets inside the public docroot: ${nginxDir}`);
    process.exit(2);
  }
  mkdirSync(nginxDir, { recursive: true });
  writeFileSync(join(nginxDir, "herobase-spa-allowlist.conf"), nginxSnippet());
  writeFileSync(join(nginxDir, "herobase-seo-map.conf"), nginxMap());

  const indexable = REAL_ROUTES.filter((r) => r.index).length;
  console.log(`prerendered ${REAL_ROUTES.length} routes, ${indexable} sitemap entries, lastmod=${args.lastmod}, out=${outDir}`);
}

const isDirect = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) main();
