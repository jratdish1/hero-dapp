import { describe, expect, it } from "vitest";
import { gradeImpact, POOL_FEE, quoteSwap, type Pool } from "./amm";
import { isUnlimited, sortApprovals, SPENDERS, type Approval } from "./approvals";
import { floorAmount, groupDigits, plainAmount, qty, toNumber, usd } from "./format";
import { stripes } from "./Holdings";
import { SUPPLY, SUPPLY_TOTAL, TOOLS } from "./landingContent";
import { toPrice } from "./market";
import { rankFor } from "./ranks";
import { looseAmount, toWorth, type Holding } from "./wallet";

/** Reserves read from PulseX on December 26, 2026. */
const pool = (id: string, a: Pool["a"], b: Pool["b"], reserveA: number, reserveB: number, chainId: Pool["chainId"] = 369): Pool => ({ id, chainId, dex: id, a, b, address: "0x0", reserveA, reserveB, heroFee: 0 });
const PULSE = [pool("hero-pls", "HERO", "PLS", 14_884_339, 268_293_341), pool("vets-pls", "VETS", "PLS", 134_842, 68_595_481), pool("hero-vets", "HERO", "VETS", 3_835_673, 136_000)];

describe("swap estimates", () => {
  it("matches x * y = k worked out by hand", () => {
    const paid = 4_000_000 * (1 - POOL_FEE[369]);
    const byHand = 14_884_339 - (14_884_339 * 268_293_341) / (268_293_341 + paid);
    const q = quoteSwap(PULSE, "PLS", "HERO", 4_000_000)!;
    expect(q.route.map((p) => p.id)).toEqual(["hero-pls"]);
    expect(q.amountOut).toBeCloseTo(byHand, 3);
    expect(Math.round(q.amountOut)).toBe(218_027);
    expect(q.impact).toBeCloseTo(paid / (268_293_341 + paid), 10);
  });

  it("goes through the network coin when that pays more, and charges both fees", () => {
    const q = quoteSwap([PULSE[0], PULSE[1]], "VETS", "HERO", 100)!;
    expect(q.route.map((p) => p.id)).toEqual(["vets-pls", "hero-pls"]);
    expect(q.feeRate).toBeCloseTo(1 - (1 - 0.0029) ** 2, 12);
  });

  it("picks the pool that pays the most", () => {
    const thin = pool("thin", "HERO", "ETH", 1_000_000, 0.04, 8453);
    const deep = pool("deep", "HERO", "ETH", 29_000_000, 0.96, 8453);
    expect(quoteSwap([thin, deep], "ETH", "HERO", 0.05)!.route[0].id).toBe("deep");
  });

  it("gives no estimate instead of a wrong one", () => {
    expect(quoteSwap([], "PLS", "HERO", 1)).toBeNull();
    expect(quoteSwap(PULSE, "PLS", "HERO", 0)).toBeNull();
    expect(quoteSwap(PULSE, "HERO", "HERO", 1)).toBeNull();
    expect(quoteSwap([pool("empty", "HERO", "PLS", 0, 0)], "PLS", "HERO", 1)).toBeNull();
  });

  it("takes HERO's own fee off what arrives, and off nothing else", () => {
    const taxed = [{ ...PULSE[0], heroFee: 0.02 }];
    const free = quoteSwap([PULSE[0]], "PLS", "HERO", 4_000_000)!;
    const paid = quoteSwap(taxed, "PLS", "HERO", 4_000_000)!;
    expect(paid.amountOut).toBeCloseTo(free.amountOut * 0.98, 6);
    expect(paid.impact).toBeCloseTo(free.impact, 12);
    expect(paid.heroFee).toBe(0.02);
    // Selling: the seller's own rate depends on how long they held, so the pool's rate must not be used.
    expect(quoteSwap(taxed, "HERO", "PLS", 1000)!.heroFee).toBe(0);
  });

  it("prefers a pool HERO doesn't charge when that leaves you with more", () => {
    const deep = { ...pool("deep", "HERO", "ETH", 29_000_000, 0.96, 8453), heroFee: 0.06 };
    const free = pool("free", "HERO", "ETH", 28_500_000, 0.95, 8453);
    expect(quoteSwap([deep, free], "ETH", "HERO", 0.01)!.route[0].id).toBe("free");
  });

  it("says so when HERO's fee couldn't be read", () => {
    expect(quoteSwap([{ ...PULSE[0], heroFee: null }], "PLS", "HERO", 1)!.heroFee).toBeNull();
    // A pool whose fee couldn't be read doesn't win on a number that is probably too good.
    const known = { ...pool("known", "HERO", "ETH", 29_000_000, 0.96, 8453), heroFee: 0.06 };
    const unread = { ...pool("unread", "HERO", "ETH", 29_500_000, 0.96, 8453), heroFee: null };
    expect(quoteSwap([unread, known], "ETH", "HERO", 0.01)!.route[0].id).toBe("known");
  });

  it("grades impact at 1, 3 and 8 percent", () => {
    expect([0.009, 0.01, 0.03, 0.08].map((i) => gradeImpact(i).label)).toEqual(["Low", "Fair", "High", "Very high"]);
  });
});

describe("wallet totals", () => {
  const row = (symbol: string, usdValue: number | null, change?: number): Holding => ({ chainId: 369, symbol, amount: 1, usd: usdValue, change });

  it("adds up what has a price and names what doesn't", () => {
    const w = toWorth([row("HERO", 110, 10), row("PLS", 90, -10), row("VETS", null)]);
    expect(w.total).toBe(200);
    expect(w.changeUsd).toBeCloseTo(0, 10);
    expect(w.unpriced.map((r) => r.symbol)).toEqual(["VETS"]);
  });

  it("doesn't divide by zero on an empty wallet", () => {
    expect(toWorth([])).toEqual({ total: 0, changeUsd: 0, changePct: 0, known: true, unpriced: [] });
  });

  it("says the total is unknown, not zero, when no price loads", () => {
    expect(toWorth([row("HERO", null), row("PLS", null)]).known).toBe(false);
    expect(toWorth([row("HERO", 5), row("PLS", null)]).known).toBe(true);
  });

  it("never calls an unread balance zero", () => {
    const pls: Holding = { chainId: 369, symbol: "PLS", amount: 7, usd: null };
    const staked: Holding = { chainId: 369, symbol: "HERO", amount: 9, usd: null, staked: true };
    expect(looseAmount({ holdings: [pls], failed: [369] }, 369, "PLS")).toBe(7);
    expect(looseAmount({ holdings: [], failed: [369] }, 369, "PLS")).toBeNull();
    expect(looseAmount({ holdings: [staked], failed: [8453] }, 369, "HERO")).toBe(0);
  });

  it("never turns a missing price into zero dollars", () => {
    expect(toPrice(null)).toBeUndefined();
    expect(toPrice({ priceUsd: "0" })).toBeUndefined();
    expect(toPrice({ priceUsd: "oops" })).toBeUndefined();
    expect(toPrice({ priceUsd: "2", priceChange24h: 100 })).toMatchObject({ usd: 2, trail: [1, 2, 2, 2] });
  });

  it("draws the ribbon to scale, fills it exactly and keeps crumbs visible", () => {
    const s = stripes([500, 499.99, 0.01]);
    expect(s.reduce((t, x) => t + x.w, 0)).toBeCloseTo(1000, 6);
    expect(s[0].w).toBeCloseTo(s[1].w, 1);
    expect(s[2].w).toBeGreaterThan(3.9);
    expect(s[1].x).toBeCloseTo(s[0].w, 9);
  });
});

describe("typed amounts", () => {
  it("keeps what you type and hands parsers a plain number", () => {
    expect(groupDigits("1250000.50")).toBe("1,250,000.50");
    expect(groupDigits("1.2.3")).toBe("1.2");
    expect(groupDigits("abc")).toBe("");
    expect(plainAmount("1,250.5")).toBe("1250.5");
    expect(plainAmount("0")).toBe("");
    expect(plainAmount("1e5")).toBe("");
    expect(toNumber("")).toBe(0);
  });

  it("never fills in more than the wallet holds", () => {
    for (const v of [0.031, 9_212_000.77, 0.0000004, 1.9999999]) expect(toNumber(floorAmount(v))).toBeLessThanOrEqual(v);
    expect(floorAmount(0)).toBe("");
  });

  it("reads small and large numbers the way people say them", () => {
    expect([usd(1234.5), usd(2_500_000), qty(1_250_000), qty(0)]).toEqual(["$1,234.50", "$2.50M", "1.25M", "0"]);
  });
});

describe("approvals", () => {
  const a = (concern: Approval["concern"], amount: number | null, token = "HERO"): Approval => ({ ...SPENDERS[0], concern, amount, token });

  it("puts the compromised contracts first, then unlimited ones", () => {
    const sorted = sortApprovals([a("normal", null), a("review", 5), a("danger", 1), a("review", null)]);
    expect(sorted.map((x) => [x.concern, x.amount])).toEqual([["danger", 1], ["review", null], ["review", 5], ["normal", null]]);
  });

  it("marks both old HERO Cards contracts as danger", () => {
    expect(SPENDERS.filter((s) => s.concern === "danger").map((s) => s.chainId).sort()).toEqual([369, 8453]);
  });

  it("knows unlimited when it sees it", () => {
    expect(isUnlimited(2n ** 256n - 1n)).toBe(true);
    expect(isUnlimited(5000n * 10n ** 18n)).toBe(false);
  });
});

describe("landing page facts", () => {
  it("accounts for every one of the 100 million HERO", () => {
    expect(SUPPLY.reduce((s, p) => s + p.amount, 0)).toBe(SUPPLY_TOTAL);
    const pools = SUPPLY.find((p) => p.key === "pools")!;
    // Each row is rounded to a whole HERO, so eight rows can differ from the total by a few.
    expect(Math.abs(pools.rows.reduce((s, r) => s + r[1], 0) - pools.amount)).toBeLessThanOrEqual(8);
  });

  it("lists each tool once", () => {
    expect(new Set(TOOLS.map((t) => t.name)).size).toBe(TOOLS.length);
  });

  it("ranks by the same ladder as the NFT page", () => {
    expect(rankFor(999).rank).toBeNull();
    expect(rankFor(50_000).rank?.name).toBe("Sergeant");
    expect(rankFor(5_000_000).next).toBeNull();
  });
});
