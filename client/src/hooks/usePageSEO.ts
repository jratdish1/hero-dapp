import { useEffect } from "react";
import { useLocation } from "wouter";

interface PageSEO {
  title: string;
  description: string;
  robots: string;
}

type SeoDocument = Pick<Document, "title" | "querySelector"> &
  Partial<Pick<Document, "getElementById">>;

/**
 * Route metadata mirrors scripts/prerender-seo-routes.mjs REAL_ROUTES so that a
 * client-side (wouter) navigation leaves the same <title>, description, canonical
 * and robots directive that a direct load of the prerendered route serves.
 * redteam-p1-routes.test.ts asserts the two tables stay identical.
 */
export const ROUTE_SEO: Record<string, PageSEO> = {
  "/": { title: "HERO Dapp - PulseChain DEX Aggregator", description: "Trade $HERO and $VETS on PulseChain and BASE. DEX aggregator with gasless swaps, DCA orders, limit orders, portfolio tracking, and LP staking.", robots: "index, follow" },
  "/swap": { title: "Swap | HERO Dapp", description: "See what buying HERO costs at any size, fees and price impact included, before you trade on PulseChain or Base.", robots: "noindex, nofollow" },
  "/wallet": { title: "Wallet | HERO Dapp", description: "Copy your address, check one before you send to it, and find the official PulseChain and Base bridges.", robots: "noindex, follow" },
  "/portfolio": { title: "Portfolio | HERO Dapp", description: "Paste a wallet address to see its HERO, VETS and coins on PulseChain and Base. No connection needed.", robots: "noindex, follow" },
  "/dashboard": { title: "Dashboard | HERO Dapp", description: "Your holdings, HERO and VETS prices, and the pools behind them, on one screen.", robots: "noindex, follow" },
  "/dca": { title: "DCA Orders | HERO Dapp", description: "Plan regular buys of HERO or VETS and add reminders to your calendar. You make each buy yourself.", robots: "noindex, follow" },
  "/limits": { title: "Limit Orders | HERO Dapp", description: "Name your price for a HERO trade on PulseChain and see how the order gets filled.", robots: "noindex, follow" },
  "/approvals": { title: "Token Approvals | HERO Dapp", description: "See which contracts can spend the tokens in your wallet on PulseChain and Base.", robots: "noindex, follow" },
  "/bootcamp": { title: "Boot Camp | HERO Dapp", description: "HERO Boot Camp: learn and participate in the HERO ecosystem programs.", robots: "index, follow" },
  "/stake": { title: "Stake HERO | HERO Dapp", description: "HERO pools on PulseChain and Base: what they earned lately, and what happens when the price moves.", robots: "index, follow" },
  "/stake/base": { title: "Stake on Base | HERO Dapp", description: "HERO pools on Base: what they earned lately, and what happens when the price moves.", robots: "index, follow" },
  "/stake/dai": { title: "Stake HERO to DAI | HERO Dapp", description: "Stake HERO and get paid in DAI. See what it pays, how the lock works, and how to leave without a penalty.", robots: "index, follow" },
  "/media": { title: "Media | HERO Dapp", description: "News, videos and media from the HERO ecosystem and VIC Foundation.", robots: "index, follow" },
  "/ai": { title: "AI Assistant | HERO Dapp", description: "Ask about HERO, liquidity pools and common scams. An AI writes the answers, so check anything that costs you money.", robots: "noindex, follow" },
  "/tokenomics": { title: "Tokenomics | HERO Dapp", description: "HERO tokenomics: supply, utility and how the token supports the VIC Foundation mission.", robots: "index, follow" },
  "/nft": { title: "NFT Collection | HERO Dapp", description: "HERO Cards: troops, first responders and warriors from history, drawn as collectible cards.", robots: "noindex, nofollow" },
  "/ecosystem": { title: "Ecosystem | HERO Dapp", description: "Discover projects and partners in the HERO and VIC Foundation ecosystem.", robots: "index, follow" },
  "/community": { title: "Community | HERO Dapp", description: "Community updates, posts and resources from HERO and the VIC Foundation.", robots: "index, follow" },
  "/community-hub": { title: "Community Hub | HERO Dapp", description: "The HERO Community Hub for galleries, events and member highlights.", robots: "index, follow" },
  "/dao": { title: "DAO | HERO Dapp", description: "HERO DAO overview: governance, proposals, delegates and treasury.", robots: "index, follow" },
  "/dao/proposals": { title: "DAO Proposals | HERO Dapp", description: "Read ideas from the HERO community and see how people voted. Votes guide the team and don’t move money.", robots: "index, follow" },
  "/dao/proposals/create": { title: "Create a Proposal | HERO Dapp", description: "Put an idea in front of the HERO community.", robots: "noindex, follow" },
  "/dao/treasury": { title: "DAO Treasury | HERO Dapp", description: "Where to see the VIC Foundation’s own books, and what a community vote can and can’t do.", robots: "index, follow" },
  "/dao/delegates": { title: "DAO Delegates | HERO Dapp", description: "Past HERO DAO delegates, kept as a public record. Delegating is switched off.", robots: "index, follow" },
  "/bots": { title: "ABLE Bots | HERO Dapp", description: "Learn about ABLE bots in the HERO ecosystem.", robots: "index, follow" },
  "/start": { title: "Start Here | HERO Dapp", description: "Get started with the HERO Dapp: a short onboarding for veterans and new users.", robots: "index, follow" },
  "/explainer": { title: "Explainer | HERO Dapp", description: "Watch the HERO Dapp explainer and learn how the ecosystem works.", robots: "index, follow" },
  "/directory": { title: "Ecosystem Directory | HERO Dapp", description: "Directory of HERO and VIC Foundation ecosystem projects.", robots: "index, follow" },
  "/dex-analytics": { title: "DEX Analytics | HERO Dapp", description: "Where HERO and VETS trade on PulseChain and Base, how deep each pool is, and how busy it was today.", robots: "index, follow" },
  "/burn": { title: "Buy and Burn | HERO Dapp", description: "How much HERO has been burned for good, read straight from PulseChain.", robots: "index, follow" },
  "/nft-mint": { title: "NFT Mint | HERO Dapp", description: "How minting a HERO Card works, and whether minting is open.", robots: "index, follow" },
  "/dao-proposals": { title: "Vote | HERO Dapp", description: "What the HERO community is deciding right now.", robots: "noindex, follow" },
  "/giveaways": { title: "Giveaways | HERO Dapp", description: "Current HERO community giveaways.", robots: "index, follow" },
  "/holder-rewards": { title: "Holder Rewards | HERO Dapp", description: "HERO holder rewards and benefits.", robots: "index, follow" },
  "/spin": { title: "Spin Wheel | HERO Dapp", description: "One free HERO spin a day. See your chances before you play.", robots: "noindex, follow" },
  "/beta-disclaimer": { title: "Beta Disclaimer | HERO Dapp", description: "Beta software disclaimer for the HERO Dapp.", robots: "index, follow" },
  "/disclaimer": { title: "Disclaimer | HERO Dapp", description: "Software disclaimer for the HERO Dapp.", robots: "index, follow" },
  "/login": { title: "Login | HERO Dapp", description: "Sign-in for the site’s operator.", robots: "noindex, follow" },
};

/** Direct loads of /dao/proposals/<id> are served the generic detail shell. */
export const PROPOSAL_DETAIL_SEO: PageSEO = {
  title: "DAO Proposal | HERO Dapp",
  description: "A HERO DAO proposal.",
  robots: "noindex, follow",
};
const PROPOSAL_DETAIL_CANONICAL = "https://herobase.io/dao/proposals";

/** Unknown client routes render the SPA not-found view: never index them. */
export const NOT_FOUND_SEO: PageSEO = {
  title: "Page not found | HERO Dapp",
  description: "This page does not exist on herobase.io.",
  robots: "noindex, follow",
};

export interface ResolvedRouteSEO extends PageSEO {
  canonical: string;
}

export function resolveRouteSEO(location: string): ResolvedRouteSEO {
  const path = normalizeRoutePath(location);
  const known = ROUTE_SEO[path];
  if (known) {
    return { ...known, canonical: "https://herobase.io" + (path === "/" ? "/" : path) };
  }
  if (/^\/dao\/proposals\/[^/]+$/.test(path) && path !== "/dao/proposals/create") {
    return { ...PROPOSAL_DETAIL_SEO, canonical: PROPOSAL_DETAIL_CANONICAL };
  }
  return { ...NOT_FOUND_SEO, canonical: "https://herobase.io" + path };
}

/**
 * Prerendered pages carry a static route summary (`#hero-seo-content`, with the
 * route it was written for in `data-route`) outside `#root`. Client-side (wouter)
 * navigation keeps that element, so after an in-app route change it would show the
 * landing route's summary under a different page. Remove it once the current
 * pathname no longer matches its `data-route` (trailing slashes ignored).
 */
export function normalizeRoutePath(path: string): string {
  const p = (path || "/").split(/[?#]/)[0];
  const trimmed = p.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

export function removeStaleSeoContent(
  location: string,
  targetDocument: SeoDocument = document,
): boolean {
  const el =
    typeof targetDocument.getElementById === "function"
      ? targetDocument.getElementById("hero-seo-content")
      : targetDocument.querySelector("#hero-seo-content");
  if (!el) return false;
  const route = el.getAttribute("data-route");
  if (route !== null && normalizeRoutePath(route) === normalizeRoutePath(location)) {
    return false;
  }
  el.remove();
  return true;
}

/**
 * Applies route metadata to a supplied document. Passing the document makes
 * navigation behavior deterministic and directly testable without a browser.
 * Every route is covered: known routes get their prerendered metadata, and
 * unknown routes get the not-found metadata with `noindex, follow`, so a
 * client-side navigation can never leave the previous route's title or an
 * `index, follow` robots directive behind (red-team P1-3).
 */
export function applyPageSEO(
  location: string,
  targetDocument: SeoDocument = document,
): void {
  const seo = resolveRouteSEO(location);

  targetDocument.title = seo.title;

  const setAttribute = (selector: string, name: string, value: string) => {
    targetDocument.querySelector(selector)?.setAttribute(name, value);
  };

  setAttribute("meta[name=description]", "content", seo.description);
  setAttribute('meta[name="robots"]', "content", seo.robots);
  setAttribute('meta[property="og:title"]', "content", seo.title);
  setAttribute('meta[property="og:description"]', "content", seo.description);
  setAttribute('meta[property="og:url"]', "content", seo.canonical);
  setAttribute('meta[name="twitter:title"]', "content", seo.title);
  setAttribute('meta[name="twitter:description"]', "content", seo.description);
  setAttribute("link[rel=canonical]", "href", seo.canonical);
}

export const GA4_MEASUREMENT_ID = "G-2LFXMC315P";

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void };

/**
 * GA4 records the landing page via `gtag("config")`. Client-side route changes
 * do not reload the document, so send a page_view for each later SPA route.
 * No-op until gtag has loaded (and on hosts where /ga4.js skips init).
 */
export function trackSpaPageView(
  location: string,
  win: GtagWindow | undefined = typeof window === "undefined" ? undefined : window,
): boolean {
  if (!win || typeof win.gtag !== "function") return false;
  const path = normalizeRoutePath(location);
  win.gtag("event", "page_view", {
    page_path: path,
    page_location: win.location ? `${win.location.origin}${win.location.pathname}` : undefined,
    page_title: win.document?.title,
    send_to: GA4_MEASUREMENT_ID,
  });
  return true;
}

/**
 * Kept outside the hook because the landing page and the app each mount it.
 * Going from one to the other is a page view too.
 */
let previousPath: string | null = null;

/** Records where the visitor is, and counts a page view when that changed. */
export function trackNavigation(location: string, win?: GtagWindow): boolean {
  const path = normalizeRoutePath(location);
  const moved = previousPath !== null && previousPath !== path;
  previousPath = path;
  return moved && trackSpaPageView(location, win);
}

export function usePageSEO() {
  const [location] = useLocation();

  useEffect(() => {
    applyPageSEO(location);
    removeStaleSeoContent(location);
    trackNavigation(location);
  }, [location]);
}

export default usePageSEO;
