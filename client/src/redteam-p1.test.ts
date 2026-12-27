import { describe, expect, it, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  applyPageSEO,
  resolveRouteSEO,
  ROUTE_SEO,
  trackNavigation,
  trackSpaPageView,
} from "./hooks/usePageSEO";
import { isExplainerIntroPending, EXPLAINER_COMPLETED_KEY } from "./lib/introGate";
import { isJsonResponse } from "./lib/isJsonResponse";
import { isApiPath } from "../../server/_core/vite";
// @ts-expect-error -- build script without type declarations
import { REAL_ROUTES, APP_ONLY_NOINDEX, NAV_LINKS } from "../../scripts/prerender-seo-routes.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");

class El {
  attrs = new Map<string, string>();
  setAttribute(n: string, v: string) { this.attrs.set(n, v); }
  getAttribute(n: string) { return this.attrs.get(n) ?? null; }
}
function doc(robots = "index, follow") {
  const els = new Map<string, El>();
  for (const s of [
    "meta[name=description]", 'meta[name="robots"]', 'meta[property="og:title"]',
    'meta[property="og:description"]', 'meta[property="og:url"]',
    'meta[name="twitter:title"]', 'meta[name="twitter:description"]', "link[rel=canonical]",
  ]) els.set(s, new El());
  els.get('meta[name="robots"]')!.setAttribute("content", robots);
  const d = { title: "", querySelector: (s: string) => els.get(s) ?? null } as unknown as Document;
  return { d, els, robots: () => els.get('meta[name="robots"]')!.getAttribute("content") };
}

describe("P1-3 SPA route metadata matches direct-load prerender metadata", () => {
  it("client route table equals prerender REAL_ROUTES (title, description, robots)", () => {
    const routes = REAL_ROUTES as Array<{ path: string; title: string; description: string; index?: boolean; robots?: string }>;
    expect(Object.keys(ROUTE_SEO).sort()).toEqual(routes.map((r) => r.path).sort());
    for (const r of routes) {
      const robots = r.robots ?? (r.index === false ? "noindex, follow" : "index, follow");
      expect(ROUTE_SEO[r.path], r.path).toEqual({ title: r.title, description: r.description, robots });
    }
  });

  it("SPA navigation /media -> /wallet sets Wallet title and noindex, follow", () => {
    const { d, els, robots } = doc();
    applyPageSEO("/media", d);
    expect(d.title).toBe("Media | HERO Dapp");
    applyPageSEO("/wallet", d);
    expect(d.title).toBe("Wallet | HERO Dapp");
    expect(robots()).toBe("noindex, follow");
    expect(els.get("link[rel=canonical]")!.getAttribute("href")).toBe("https://herobase.io/wallet");
  });

  it.each(APP_ONLY_NOINDEX as string[])("app-only route %s is noindex after SPA navigation", (p) => {
    const { d, robots } = doc();
    applyPageSEO("/", d);
    applyPageSEO(p, d);
    expect(robots()).toBe("noindex, follow");
    expect(d.title).toBe(ROUTE_SEO[p].title);
  });

  it("returning to a public route restores index, follow", () => {
    const { d, robots } = doc();
    applyPageSEO("/wallet", d);
    expect(robots()).toBe("noindex, follow");
    applyPageSEO("/stake", d);
    expect(robots()).toBe("index, follow");
    expect(d.title).toBe("Stake HERO | HERO Dapp");
  });

  it("paused /swap and /nft stay noindex, nofollow; trailing slash and query are normalized", () => {
    expect(resolveRouteSEO("/swap").robots).toBe("noindex, nofollow");
    expect(resolveRouteSEO("/nft/").robots).toBe("noindex, nofollow");
    expect(resolveRouteSEO("/wallet/?x=1").title).toBe("Wallet | HERO Dapp");
  });

  it("proposal detail mirrors the detail shell; unknown routes are noindex", () => {
    const detail = resolveRouteSEO("/dao/proposals/1");
    expect(detail.title).toBe("DAO Proposal | HERO Dapp");
    expect(detail.robots).toBe("noindex, follow");
    expect(detail.canonical).toBe("https://herobase.io/dao/proposals");
    expect(resolveRouteSEO("/dao/proposals/create").title).toBe("Create a Proposal | HERO Dapp");
    const missing = resolveRouteSEO("/definitely-not-a-page");
    expect(missing.robots).toBe("noindex, follow");
    expect(missing.title).toBe("Page not found | HERO Dapp");
  });
});

describe("P1-2 GA4 on DApp prerender shell", () => {
  it("client/index.html carries exactly one gtag loader and one /ga4.js init", () => {
    const html = read("client/index.html");
    expect(html.match(/googletagmanager\.com\/gtag\/js\?id=G-2LFXMC315P/g)?.length).toBe(1);
    expect(html.match(/src="\/ga4\.js"/g)?.length).toBe(1);
    expect(html).not.toMatch(/<script>(?![\s\S]*src)/);
  });

  it("ships the same /ga4.js init that is live (host guard + duplicate guard)", () => {
    expect(existsSync(resolve(ROOT, "client/public/ga4.js"))).toBe(true);
    const js = read("client/public/ga4.js");
    expect(js).toContain('window.gtag("config", "G-2LFXMC315P")');
    expect(js).toContain("window.__vetsGa4Init");
    expect(js).toContain('host !== "herobase.io"');
  });

  it("sends a GA4 page_view for SPA route changes when gtag is loaded", () => {
    const gtag = vi.fn();
    const win = { gtag, location: { href: "https://herobase.io/wallet" }, document: { title: "Wallet | HERO Dapp" } } as any;
    expect(trackSpaPageView("/wallet/", win)).toBe(true);
    expect(gtag).toHaveBeenCalledWith("event", "page_view", expect.objectContaining({ page_path: "/wallet", send_to: "G-2LFXMC315P" }));
    expect(trackSpaPageView("/wallet", { } as any)).toBe(false);
  });

  it("counts each move once, also from the landing page into the app and back", () => {
    const gtag = vi.fn();
    const win = { gtag } as any;
    // The landing page and the app mount separate copies of the hook, so nothing may live in the hook.
    expect(trackNavigation("/", win)).toBe(false);
    expect(trackNavigation("/dashboard", win)).toBe(true);
    expect(trackNavigation("/dashboard/", win)).toBe(false);
    expect(trackNavigation("/", win)).toBe(true);
    expect(gtag.mock.calls.map((c) => c[2].page_path)).toEqual(["/dashboard", "/"]);
  });
});

describe("P1-4 unknown API paths", () => {
  it("recognizes API and tRPC paths only", () => {
    for (const p of ["/api", "/api/health", "/api/wallet/gas?x=1", "/trpc", "/trpc/system.health"]) expect(isApiPath(p), p).toBe(true);
    for (const p of ["/", "/stake", "/apiary", "/trpcx", "/wallet"]) expect(isApiPath(p), p).toBe(false);
  });

  it("serveStatic answers unknown API paths with JSON 404 before the SPA fallback", () => {
    const src = read("server/_core/vite.ts");
    const guard = src.indexOf("res.status(404).json({ error: \"Not found\" })");
    const fallback = src.indexOf("res.sendFile(path.resolve(distPath, \"index.html\"))");
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(fallback);
  });

  it("HeroWallet only parses JSON responses", () => {
    const h = (t: string | null) => ({ get: () => t }) as unknown as Headers;
    expect(isJsonResponse({ ok: true, headers: h("application/json; charset=utf-8") })).toBe(true);
    expect(isJsonResponse({ ok: true, headers: h("text/html; charset=utf-8") })).toBe(false);
    expect(isJsonResponse({ ok: false, headers: h("application/json") })).toBe(false);
  });
});

describe("P1-1 beta disclaimer overlay yields to the explainer modal", () => {
  it("treats the explainer as pending until hero-dapp-intro-completed is set", () => {
    const g = globalThis as any;
    const prev = g.window;
    try {
      g.window = { localStorage: { getItem: () => null } };
      expect(isExplainerIntroPending()).toBe(true);
      g.window = { localStorage: { getItem: (k: string) => (k === EXPLAINER_COMPLETED_KEY ? "true" : null) } };
      expect(isExplainerIntroPending()).toBe(false);
      g.window = { get localStorage() { throw new Error("blocked"); } };
      expect(isExplainerIntroPending()).toBe(true);
    } finally {
      g.window = prev;
    }
  });

  it("IntroOverlay no longer shows itself immediately when mounted without videoSrc", () => {
    const src = read("client/src/components/IntroOverlay.tsx");
    expect(src).toContain("isExplainerIntroPending()");
    expect(src).not.toMatch(/if \(!getCookie\(COOKIE_NAME\)\) \{\s*setVisible\(true\)/);
  });
});

describe("P1-5 no visitor links to paused /swap or /nft", () => {
  it.each([
    "client/src/pages/Home.tsx",
    "client/src/components/AppLayout.tsx",
    "client/src/pages/Explainer.tsx",
    "client/src/pages/Tokenomics.tsx",
    "client/src/pages/SpinWheel.tsx",
    "client/src/pages/Onboarding.tsx",
    "client/src/pages/Subdomains.tsx",
    "client/index.html",
  ])("%s has no link to paused routes", (f) => {
    const src = read(f);
    expect(src).not.toMatch(/(href|link|url|path)\s*[:=]\s*\{?["']\/(swap|nft)["']/);
  });

  it("static SEO footer nav points at live routes", () => {
    const hrefs = (NAV_LINKS as string[][]).map(([h]) => h);
    expect(hrefs).not.toContain("/swap");
    expect(hrefs).not.toContain("/nft");
  });
});
