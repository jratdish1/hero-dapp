import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  REAL_ROUTES,
  REDIRECTS,
  applyHead,
  canonicalFor,
  nginxSnippet,
  robotsTxt,
  sitemapXml,
  APP_ONLY_NOINDEX,
  SEO_CONTENT,
} from "./prerender-seo-routes.mjs";

const script = fileURLToPath(new URL("./prerender-seo-routes.mjs", import.meta.url));

describe("prerender-seo-routes", () => {
  it("gives each route a unique self canonical", () => {
    const seen = new Set();
    const shell =
      '<title>X</title><meta name="description" content="d" /><link rel="canonical" href="https://herobase.io/" /><body></body>';
    for (const route of REAL_ROUTES) {
      const canon = canonicalFor(route.path);
      assert.equal(canon.startsWith("https://herobase.io"), true);
      assert.equal(seen.has(canon), false);
      seen.add(canon);
      const html = applyHead(shell, route);
      assert.match(html, new RegExp(`<title>${route.title.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}</title>`));
      assert.match(html, new RegExp(`rel="canonical" href="${canon}"`));
      assert.match(html, /id="hero-seo-nav"/);
      assert.match(html, /href="\/bootcamp"/);
    }
  });

  it("sitemap has lastmod, includes /bootcamp, and omits aliases and /login", () => {
    const xml = sitemapXml(REAL_ROUTES, "2026-11-16");
    assert.match(xml, /<lastmod>2026-11-16<\/lastmod>/);
    assert.match(xml, /<loc>https:\/\/herobase.io\/bootcamp<\/loc>/);
    assert.equal(xml.includes("<loc>https://herobase.io/farm</loc>"), false);
    assert.equal(xml.includes("<loc>https://herobase.io/swap</loc>"), false);
    assert.equal(xml.includes("<loc>https://herobase.io/nft</loc>"), false);
    assert.equal(xml.includes("<loc>https://herobase.io/login</loc>"), false);
    assert.equal((xml.match(/<url>/g) || []).length, REAL_ROUTES.filter((r) => r.index).length);
  });

  it("robots.txt allows GPTBot, ClaudeBot and Google-Extended without a conflicting Disallow: /", () => {
    const txt = robotsTxt();
    for (const bot of ["GPTBot", "ClaudeBot", "Google-Extended"]) {
      assert.match(txt, new RegExp(`User-agent: ${bot}\\nAllow: /`));
      const block = txt.split("User-agent: " + bot)[1].split("User-agent:")[0];
      assert.equal(block.includes("Disallow: /\n"), false);
    }
  });

  it("nginx snippet 404s unknown paths, proxies /api and /trpc, and 301s /farm", () => {
    const conf = nginxSnippet();
    assert.match(conf, /try_files \$uri \$uri\/index.html =404;/);
    assert.equal(conf.includes("try_files $uri $uri/ /index.html"), false);
    assert.match(conf, /error_page 404 \/404.html;/);
    assert.match(conf, /location = \/api \{[\s\S]*?proxy_pass http:\/\/127\.0\.0\.1:3000;/);
    assert.match(conf, /location \^~ \/api\/ \{[\s\S]*?proxy_pass http:\/\/127\.0\.0\.1:3000;/);
    assert.match(conf, /location = \/trpc \{[\s\S]*?proxy_pass http:\/\/127\.0\.0\.1:3000;/);
    assert.match(conf, /location \^~ \/trpc\/ \{[\s\S]*?proxy_pass http:\/\/127\.0\.0\.1:3000;/);
    const farm = REDIRECTS.find((r) => r.from === "/farm");
    assert.equal(farm.to, "/bootcamp");
  });

  it("CLI writes per-route HTML, sitemap, robots, 404 and nginx snippets", () => {
    let dir;
    try {
      dir = mkdtempSync(join(tmpdir(), "hero-seo-"));
      const shell = join(dir, "shell.html");
      const out = join(dir, "out");
      writeFileSync(
        shell,
        '<!doctype html><html><head><title>HERO Dapp - PulseChain DEX Aggregator</title><meta name="description" content="d" /><link rel="canonical" href="https://herobase.io/" /><meta name="robots" content="index, follow" /></head><body><div id="root"></div></body></html>'
      );
      const r = spawnSync(process.execPath, [script, "--shell", shell, "--out", out, "--lastmod", "2026-11-16"], {
        encoding: "utf8",
      });
      assert.equal(r.status, 0, r.stderr);
      const dash = readFileSync(join(out, "dashboard/index.html"), "utf8");
      assert.match(dash, /<title>Dashboard \| HERO Dapp<\/title>/);
      assert.match(dash, /rel="canonical" href="https:\/\/herobase.io\/dashboard"/);
      assert.match(readFileSync(join(out, "sitemap.xml"), "utf8"), /<lastmod>2026-11-16<\/lastmod>/);
      assert.match(readFileSync(join(out, "robots.txt"), "utf8"), /User-agent: GPTBot\nAllow: \//);
      assert.match(readFileSync(join(out, "404.html"), "utf8"), /Page not found/);
      assert.match(readFileSync(join(dir, "nginx/herobase-spa-allowlist.conf"), "utf8"), /=404;/);
      assert.equal(existsSync(join(out, "nginx")), false, "nginx config must not land in the public docroot");
      assert.match(readFileSync(join(out, "dao/proposals/create/index.html"), "utf8"), /<meta name="robots" content="noindex, follow" \/>/);
      const bad = spawnSync(process.execPath, [script, "--shell", shell, "--out", out, "--nginx-out", join(out, "nginx")], { encoding: "utf8" });
      assert.equal(bad.status, 2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("every non-indexed route gets a noindex robots meta", () => {
    const shell = '<meta name="robots" content="index, follow" /><body></body>';
    for (const route of REAL_ROUTES.filter((r) => !r.index)) {
      assert.match(applyHead(shell, route), /content="noindex,/, route.path);
    }
  });

  it("soft-404 fix: the 9 app-only/wallet-gated/legacy routes are noindex and out of the sitemap", () => {
    assert.equal(APP_ONLY_NOINDEX.length, 9);
    const xml = sitemapXml(REAL_ROUTES, "2026-12-16");
    const shell = '<meta name="robots" content="index, follow" /><body></body>';
    for (const path of APP_ONLY_NOINDEX) {
      const route = REAL_ROUTES.find((r) => r.path === path);
      assert.ok(route, path);
      assert.equal(route.index, false, path);
      assert.match(applyHead(shell, route), /<meta name="robots" content="noindex, follow" \/>/, path);
      assert.equal(xml.includes(`<loc>https://herobase.io${path}</loc>`), false, path);
      assert.equal(SEO_CONTENT[path], undefined, path);
    }
    assert.equal((xml.match(/<url>/g) || []).length, 25);
  });

  it("soft-404 fix: the 9 public feature pages stay indexable and carry a static summary outside #root", () => {
    const xml = sitemapXml(REAL_ROUTES, "2026-12-16");
    const shell =
      '<meta name="robots" content="index, follow" /><body><div id="root"></div><footer id="hero-seo-nav"></footer></body>';
    const paths = Object.keys(SEO_CONTENT);
    assert.equal(paths.length, 9);
    for (const path of paths) {
      const route = REAL_ROUTES.find((r) => r.path === path);
      assert.equal(route.index, true, path);
      assert.ok(xml.includes(`<loc>https://herobase.io${path}</loc>`), path);
      const html = applyHead(shell, route);
      assert.match(html, /<meta name="robots" content="index, follow" \/>/, path);
      assert.equal((html.match(/id="hero-seo-content"/g) || []).length, 1, path);
      assert.ok(html.includes(`<h2 style="color:var(--bone,#f4f1e8);font-size:22px;margin:0 0 10px 0">${SEO_CONTENT[path].h1}</h2>`), path);
      // outside #root and before the footer nav
      assert.ok(html.indexOf('id="root"') < html.indexOf('id="hero-seo-content"'), path);
      assert.ok(html.indexOf('id="hero-seo-content"') < html.indexOf('id="hero-seo-nav"'), path);
      const text = html.slice(html.indexOf('id="hero-seo-content"'), html.indexOf("</section>")).replace(/<[^>]+>/g, " ");
      assert.ok(text.replace(/\s+/g, " ").trim().length > 300, `${path} summary too thin`);
      // idempotent: applying twice does not duplicate the section
      assert.equal((applyHead(html, route).match(/id="hero-seo-content"/g) || []).length, 1, path);
    }
  });

  it("soft-404 fix: CLI output keeps 404, proposal detail, homepage and noindex shells free of the summary", () => {
    let dir;
    try {
      dir = mkdtempSync(join(tmpdir(), "hero-seo-soft404-"));
      const shell = join(dir, "shell.html");
      const out = join(dir, "out");
      writeFileSync(
        shell,
        '<!doctype html><html><head><title>HERO Dapp - PulseChain DEX Aggregator</title><meta name="description" content="d" /><link rel="canonical" href="https://herobase.io/" /><meta name="robots" content="index, follow" /></head><body><div id="root"></div><footer id="hero-seo-nav"></footer></body></html>'
      );
      const r = spawnSync(process.execPath, [script, "--shell", shell, "--out", out, "--lastmod", "2026-12-16"], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      for (const f of ["index.html", "404.html", "dao/proposals/detail/index.html", "wallet/index.html", "spin/index.html", "dao-proposals/index.html"]) {
        assert.equal(readFileSync(join(out, f), "utf8").includes('id="hero-seo-content"'), false, f);
      }
      for (const f of ["wallet/index.html", "dashboard/index.html", "ai/index.html", "dao-proposals/index.html", "spin/index.html"]) {
        assert.match(readFileSync(join(out, f), "utf8"), /<meta name="robots" content="noindex, follow" \/>/, f);
      }
      assert.match(readFileSync(join(out, "stake/index.html"), "utf8"), /id="hero-seo-content" data-route="\/stake"/);
      assert.equal((readFileSync(join(out, "sitemap.xml"), "utf8").match(/<url>/g) || []).length, 25);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("soft-404 fix: every related link in SEO_CONTENT targets an indexable route or an external https URL", () => {
    const indexable = new Set(REAL_ROUTES.filter((r) => r.index).map((r) => r.path));
    let checked = 0;
    for (const [path, content] of Object.entries(SEO_CONTENT)) {
      for (const [href] of content.links || []) {
        checked++;
        if (/^https:\/\//.test(href)) continue;
        assert.ok(href.startsWith("/"), `${path}: unexpected link ${href}`);
        const route = REAL_ROUTES.find((r) => r.path === href);
        assert.ok(route, `${path}: link ${href} is not a known route`);
        assert.equal(route.index, true, `${path}: link ${href} targets a noindex route`);
        assert.ok(indexable.has(href), `${path}: ${href}`);
      }
    }
    assert.ok(checked > 0);
  });

  it("soft-404 fix: summary heading is an h2, never a second h1", () => {
    const shell = '<meta name="robots" content="index, follow" /><body><div id="root"></div><footer id="hero-seo-nav"></footer></body>';
    for (const path of Object.keys(SEO_CONTENT)) {
      const html = applyHead(shell, REAL_ROUTES.find((r) => r.path === path));
      const section = html.slice(html.indexOf('id="hero-seo-content"'), html.indexOf("</section>"));
      assert.equal(/<h1[\s>]/.test(section), false, path);
      assert.match(section, /<h2[\s>]/, path);
    }
  });
});

// Regression for Bugbot #148 r4957363721 / r4957363727 (fixed in 0c2f10e1):
// the allowlist must proxy /api and /trpc by itself, the incident snippets must not
// redefine those locations (duplicate location breaks `nginx -t` when both are
// included), and every incident location that sets its own add_header must
// re-declare the anti-framing / HSTS headers it would otherwise lose.
describe("nginx incident snippets", () => {
  const nginxFile = (name) =>
    readFileSync(fileURLToPath(new URL(`../nginx/${name}`, import.meta.url)), "utf8");
  const locations = (conf) => {
    const out = [];
    const re = /location\s+([^{]+)\{([\s\S]*?)\n\}/g;
    let m;
    while ((m = re.exec(conf))) out.push({ match: m[1].trim(), body: m[2] });
    return out;
  };

  it("committed allowlist proxies /api and /trpc without the incident snippet", () => {
    const conf = nginxFile("herobase-spa-allowlist.conf");
    for (const loc of ["= /api", "^~ /api/", "= /trpc", "^~ /trpc/"]) {
      const hit = locations(conf).find((l) => l.match === loc);
      assert.ok(hit, `missing location ${loc}`);
      assert.match(hit.body, /proxy_pass http:\/\/127\.0\.0\.1:3000;/);
    }
  });

  it("prerendered pages get the page security headers, and nothing else in the server block does", () => {
    const conf = nginxFile("herobase-spa-allowlist.conf");
    const home = nginxFile("herobase-cache-headers.conf").split("location = / {")[1].split("\n}")[0];
    const pages = locations(conf).filter((l) => /try_files|text\/html/.test(l.body));
    assert.equal(pages.length, 3);
    for (const name of ["X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Strict-Transport-Security", "Permissions-Policy", "Content-Security-Policy"]) {
      const line = home.match(new RegExp(`add_header ${name} "[^"]+" always;`))?.[0];
      assert.ok(line, `herobase-cache-headers.conf has no ${name}`);
      for (const { match, body } of pages) assert.ok(body.includes(line), `${match} is missing ${name}`);
    }
    // At server level these would reach the WordPress pages too, and block their inline styles.
    assert.doesNotMatch(conf, /^add_header/m);
  });

  it("committed allowlist is what the script generates", () => {
    assert.equal(nginxFile("herobase-spa-allowlist.conf"), nginxSnippet());
  });

  it("incident snippets do not duplicate the allowlist API locations", () => {
    for (const name of ["herobase-incident.conf", "wallet-incident.conf"]) {
      const matches = locations(nginxFile(name)).map((l) => l.match);
      for (const loc of ["= /api", "^~ /api/", "= /trpc", "^~ /trpc/"]) {
        assert.equal(matches.includes(loc), false, `${name} redefines ${loc}`);
      }
    }
  });

  it("incident locations with add_header keep anti-framing and HSTS headers", () => {
    for (const name of ["herobase-incident.conf", "wallet-incident.conf"]) {
      const locs = locations(nginxFile(name)).filter((l) => /add_header/.test(l.body));
      assert.ok(locs.length >= 2, `${name}: expected 403 + maintenance locations`);
      for (const { match, body } of locs) {
        assert.match(body, /add_header X-Frame-Options "DENY" always;/, `${name} ${match}`);
        assert.match(body, /add_header X-Content-Type-Options "nosniff" always;/, `${name} ${match}`);
        assert.match(body, /add_header Strict-Transport-Security "max-age=\d+[^"]*" always;/, `${name} ${match}`);
        assert.match(body, /Content-Security-Policy "[^"]*frame-ancestors 'none'/, `${name} ${match}`);
      }
    }
  });
});
