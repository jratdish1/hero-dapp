import { useEffect } from "react";
import { useLocation } from "wouter";

interface PageSEO {
  title: string;
  description: string;
}

type SeoDocument = Pick<Document, "title" | "querySelector">;

const PAGE_SEO_MAP: Record<string, PageSEO> = {
  "/": {
    title: "HERO Dapp — PulseChain & BASE DApp | Trade $HERO & $VETS",
    description: "HERO and VETS on PulseChain and Base. See what a trade really costs, plan repeat buys, place limit orders and check any wallet. Built for veterans, by veterans.",
  },
  "/swap": {
    title: "Swap to HERO: see the real cost first",
    description: "See what buying HERO costs at any size, fees and price impact included, then finish on PulseX, Aerodrome or Uniswap.",
  },
  "/dashboard": {
    title: "Dashboard: HERO and VETS prices, live",
    description: "Your holdings, HERO and VETS prices, and the pools behind them, on one screen.",
  },
  "/portfolio": {
    title: "Portfolio: see inside any wallet",
    description: "Paste a wallet address to see its HERO, VETS and coins on PulseChain and Base. No connection needed.",
  },
  "/dca": {
    title: "Repeat buys: plan your DCA into HERO",
    description: "Plan regular buys of HERO or VETS, see what they’d get you, and add reminders to your calendar. You make each buy yourself.",
  },
  "/limits": {
    title: "Limit orders on PulseChain: HERO",
    description: "Name your price and let SquirrelSwap’s keepers fill the order if the market gets there. PulseChain only.",
  },
  "/approvals": {
    title: "Approvals: who can spend your tokens?",
    description: "See which contracts your wallet has approved on PulseChain and Base, and close the ones you don’t trust.",
  },
  "/stake": {
    title: "Pool staking: HERO pools and farms",
    description: "HERO pools on PulseChain and Base, what they earned lately, and what happens when the price moves.",
  },
  "/stake/base": {
    title: "Pool staking on Base: HERO",
    description: "HERO pools on Base, what they earned lately, and what happens when the price moves.",
  },
  "/stake/dai": {
    title: "Stake HERO, earn DAI",
    description: "Stake HERO and get paid in DAI. New stakes are paused for security. Existing stakers can leave without a penalty.",
  },
  "/tokenomics": {
    title: "Tokenomics — $HERO & $VETS Token Economics | HERO Dapp",
    description: "Closed-loop flywheel: farm, stake, earn stablecoins, buy HERO. Explore the HERO and VETS token economics, supply, and distribution.",
  },
  "/nft": {
    title: "HERO Cards: collectible cards of real heroes",
    description: "Troops, first responders and warriors from history, drawn as collectible cards. 1,500 can ever exist. Minting is paused.",
  },
  "/media": {
    title: "Media Hub — Press, Influencers & Coverage | HERO Dapp",
    description: "Influencer mentions, guest posts, and press coverage of the HERO ecosystem. Stay updated with the latest HERO media.",
  },
  "/ai": {
    title: "Ask about HERO: AI assistant",
    description: "Ask about HERO, liquidity pools and common scams. An AI writes the answers, so check anything that costs you money.",
  },
  "/ecosystem": {
    title: "Ecosystem — HERO Partners & Integrations | HERO Dapp",
    description: "Explore the HERO ecosystem: partner protocols, integrations, and the growing network of veteran-focused DeFi projects.",
  },
  "/community": {
    title: "Community — Blog & Updates | HERO Dapp",
    description: "Latest news, updates, and community posts from the HERO ecosystem. Stay connected with the veteran crypto community.",
  },
  "/dao": {
    title: "DAO Dashboard — HERO Governance | HERO Dapp",
    description: "Participate in HERO DAO governance. Vote on proposals, delegate voting power, and shape the future of the HERO ecosystem.",
  },
  "/dao/proposals": {
    title: "Proposals: HERO community votes",
    description: "Read and vote on ideas from the HERO community. Votes guide the team and don’t move money.",
  },
  "/dao/treasury": {
    title: "Treasury: follow the money",
    description: "Where to see the VIC Foundation’s own books, and what a vote here can and can’t do.",
  },
  "/dao/delegates": {
    title: "Delegates: the old record",
    description: "Past delegate records, kept so the history stays public. Delegating is switched off.",
  },
  "/bots": {
    title: "ABLE Bots — Automated Trading on PulseChain | HERO Dapp",
    description: "ABLE automated trading bots for PulseChain. Arbitrage and market-making bots supporting the HERO ecosystem.",
  },
  "/start": {
    title: "Get Started — Onboarding Guide | HERO Dapp",
    description: "New to HERO Dapp? Follow our step-by-step onboarding guide to start trading on PulseChain and BASE.",
  },
  "/explainer": {
    title: "Explainer — How HERO Dapp Works | HERO Dapp",
    description: "Learn how HERO Dapp works. Video explainer covering the DEX aggregator, staking, DCA, limit orders, and the veteran mission.",
  },
  "/wallet": {
    title: "Wallet tools: check before you send",
    description: "Copy your address, catch a bad one before you send, and find the official PulseChain and Base bridges.",
  },
  "/dex-analytics": {
    title: "DEX analytics: every HERO and VETS pool",
    description: "Where HERO and VETS trade on PulseChain and Base, how deep each pool is, and how busy it was today.",
  },
  "/burn": {
    title: "Burn tracker: HERO gone for good",
    description: "How much HERO has been destroyed, read straight from PulseChain.",
  },
  "/nft-mint": {
    title: "Mint a HERO Card",
    description: "Minting is paused while the card contracts are replaced.",
  },
  "/spin": {
    title: "Daily spin: HERO",
    description: "One free spin a day. See your chances before you play.",
  },
  "/dao-proposals": {
    title: "Open votes: HERO community",
    description: "What the HERO community is deciding right now.",
  },
  "/dao/proposals/create": {
    title: "Suggest something: HERO community",
    description: "Put an idea in front of the HERO community and let people vote on it.",
  },
};

/**
 * Applies route metadata to a supplied document. Passing the document makes
 * navigation behavior deterministic and directly testable without a browser.
 */
export function applyPageSEO(
  location: string,
  targetDocument: SeoDocument = document,
): void {
  const seo = PAGE_SEO_MAP[location];
  if (!seo) return;

  const routeUrl = "https://herobase.io" + (location === "/" ? "" : location);
  targetDocument.title = seo.title;

  const setAttribute = (selector: string, name: string, value: string) => {
    targetDocument.querySelector(selector)?.setAttribute(name, value);
  };

  setAttribute("meta[name=description]", "content", seo.description);
  setAttribute('meta[property="og:title"]', "content", seo.title);
  setAttribute('meta[property="og:description"]', "content", seo.description);
  setAttribute('meta[property="og:url"]', "content", routeUrl);
  setAttribute('meta[name="twitter:title"]', "content", seo.title);
  setAttribute('meta[name="twitter:description"]', "content", seo.description);
  setAttribute(
    "link[rel=canonical]",
    "href",
    "https://herobase.io" + (location === "/" ? "/" : location),
  );
}

export function usePageSEO() {
  const [location] = useLocation();

  useEffect(() => {
    applyPageSEO(location);
  }, [location]);
}

export default usePageSEO;
