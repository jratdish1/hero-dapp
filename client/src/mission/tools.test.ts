import { describe, expect, it } from "vitest";
import { stakeValue, type PoolStake } from "./lp";
import { POOLS } from "./amm";
import { firstBuy, lastBuy, reminders, RHYTHMS } from "./plan";
import { priceGap, toPoolRows, yearOfFees } from "./pools";
import { stakeRate } from "./stakeRate";

describe("what staking pays", () => {
  const live = { daiPerSecond: 0.00001, daiScheduled: 50, heroStaked: 5_000_000, heroUsd: 0.0001 };
  it("turns the contract's rate into dollars per dollar, using HERO's price", () => {
    const r = stakeRate(live);
    expect(r.daiPerHero).toBeCloseTo(315.36 / 5_000_000, 12);
    expect(r.yearly).toBeCloseTo(315.36 / 500, 10);
  });
  it("pays nothing once the reward period is over, whatever the rate still says", () => {
    expect(stakeRate({ ...live, daiScheduled: 0 })).toEqual({ daiPerHero: 0, yearly: 0 });
  });
  it("gives no percentage without a price", () => {
    expect(stakeRate({ ...live, heroUsd: undefined }).yearly).toBeNull();
  });
});

describe("pools", () => {
  it("lists a HERO/VETS pool once, though both feeds send it", () => {
    const pair = { pairAddress: "0xAB", dexId: "pulsex", baseToken: { symbol: "HERO" }, quoteToken: { symbol: "VETS" }, liquidity: { usd: 700 }, volume24h: 10 };
    const rows = toPoolRows([pair, { ...pair, pairAddress: "0xab" }], [{ pairAddress: "0xcd", baseSymbol: "HERO", quoteSymbol: "WETH", liquidity: 3000, volume24h: 4, priceChange24h: 0 }]);
    expect(rows.map((r) => [r.chainId, r.name])).toEqual([[8453, "HERO / WETH"], [369, "HERO / VETS"]]);
  });
  it("works out the price gap the standard way", () => {
    expect(priceGap(1)).toBe(0);
    expect(priceGap(2)).toBeCloseTo(-0.0572, 4);
    expect(priceGap(4)).toBeCloseTo(-0.2, 10);
    expect(priceGap(0.25)).toBeCloseTo(priceGap(4), 10);
  });
  it("doesn't divide by an empty pool", () => {
    expect(yearOfFees(100, 0)).toBeNull();
    expect(yearOfFees(1000, 109_500)).toBeCloseTo(0.01, 10);
  });
  it("won't value a position when one side has no price", () => {
    const s: PoolStake = { pool: POOLS[0], share: 0.01, amountA: 100, amountB: 2000 };
    expect(stakeValue(s, { "369:HERO": { usd: 0.0001 } })).toBeNull();
    expect(stakeValue(s, { "369:HERO": { usd: 0.0001 }, "369:PLS": { usd: 0.000005 } })).toBeCloseTo(0.02, 10);
  });
});

describe("repeat buys", () => {
  const now = new Date(2026, 11, 30, 14, 5);
  it("starts tomorrow at nine, and keeps monthly plans off days some months don't have", () => {
    expect(firstBuy(now, "week")).toEqual(new Date(2026, 11, 31, 9));
    expect(firstBuy(now, "month")).toEqual(new Date(2027, 0, 1, 9));
  });
  it("counts the first buy when finding the last", () => {
    const start = new Date(2027, 0, 1, 9);
    expect(lastBuy(start, "day", 1)).toEqual(start);
    expect(lastBuy(start, "week", 4)).toEqual(new Date(2027, 0, 22, 9));
    expect(lastBuy(start, "fortnight", 3)).toEqual(new Date(2027, 0, 29, 9));
    expect(lastBuy(start, "month", 12)).toEqual(new Date(2027, 11, 1, 9));
  });
  it("writes a calendar file other apps accept", () => {
    const ics = reminders({ start: new Date(2027, 0, 1, 9), every: "fortnight", count: 12, title: "Buy HERO; with 1,000 PLS", notes: "Check the fees first: ".repeat(6), url: "https://herobase.io/swap", now });
    const lines = ics.split("\r\n");
    expect(lines).toContain("DTSTART:20270101T090000");
    expect(lines).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=12");
    expect(lines).toContain("SUMMARY:Buy HERO\\; with 1\\,000 PLS");
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(75);
    expect(ics.replace(/\r\n /g, "")).toContain(`DESCRIPTION:${"Check the fees first: ".repeat(6)}`);
    expect(lines.filter((l) => l.startsWith("BEGIN:"))).toHaveLength(lines.filter((l) => l.startsWith("END:")).length);
  });
  it("sends the server a real number of seconds for every rhythm", () => {
    expect(Object.values(RHYTHMS).map((r) => r.seconds)).toEqual([86_400, 604_800, 1_209_600, 2_592_000]);
  });
});
