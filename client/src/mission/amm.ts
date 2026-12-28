/**
 * Swap estimates from real pool reserves. Read-only maths: nothing here signs,
 * approves or sends anything.
 *
 * Every pool listed is a constant-product pool (x * y = k), so price impact can
 * be worked out exactly from its two reserves.
 */
import { FARM_CONTRACTS_BASE, FARM_CONTRACTS_PLS } from "@shared/tokens";
import type { SupportedChainId } from "@/lib/config";

export type Sym = "HERO" | "VETS" | "PLS" | "ETH";

export interface PoolDef {
  id: string;
  chainId: SupportedChainId;
  dex: string;
  /** Sorted the way the pair contract sorts them: a is token0, b is token1. */
  a: Sym;
  b: Sym;
  address: `0x${string}`;
}

export interface Pool extends PoolDef {
  reserveA: number;
  reserveB: number;
  /**
   * HERO's own fee when it leaves this pool, 0.02 meaning 2%. The token contract keeps it, on top of the
   * pool fee. 0 when the contract doesn't charge this pool. null when it couldn't be read.
   */
  heroFee: number | null;
}

export interface Quote {
  amountOut: number;
  /** 0.07 means the trade itself moves the price 7% against you. Pool fees not included. */
  impact: number;
  /** Share of the input taken by pool fees across the whole route. */
  feeRate: number;
  /** Share of the HERO bought that the token contract keeps. null when it couldn't be read, so the estimate may be too high. */
  heroFee: number | null;
  route: Pool[];
}

/** HERO, VETS and wrapped coins all sort HERO < VETS < WPLS and HERO < WETH by address. */
export const POOLS: readonly PoolDef[] = [
  { id: "hero-pls", chainId: 369, dex: "PulseX", a: "HERO", b: "PLS", address: FARM_CONTRACTS_PLS.heroPLSLP as `0x${string}` },
  { id: "vets-pls", chainId: 369, dex: "PulseX", a: "VETS", b: "PLS", address: FARM_CONTRACTS_PLS.vetsWPLSLP as `0x${string}` },
  { id: "hero-vets", chainId: 369, dex: "PulseX", a: "HERO", b: "VETS", address: "0x3Bb750564dF56F9589aF250cb9d0C4BF9a1D0D53" },
  { id: "hero-eth-aero", chainId: 8453, dex: "Aerodrome", a: "HERO", b: "ETH", address: FARM_CONTRACTS_BASE.heroEthAerodrome as `0x${string}` },
  { id: "hero-eth-uni", chainId: 8453, dex: "Uniswap", a: "HERO", b: "ETH", address: FARM_CONTRACTS_BASE.heroEthPair as `0x${string}` },
];

export const POOL_FEE: Record<SupportedChainId, number> = { 369: 0.0029, 8453: 0.003 };
export const NATIVE: Record<SupportedChainId, Sym> = { 369: "PLS", 8453: "ETH" };

const has = (p: PoolDef, s: Sym) => p.a === s || p.b === s;

function hop(pool: Pool, from: Sym, amount: number) {
  const [x, y] = pool.a === from ? [pool.reserveA, pool.reserveB] : [pool.reserveB, pool.reserveA];
  const kept = amount * (1 - POOL_FEE[pool.chainId]);
  const sent = (y * kept) / (x + kept);
  const heroFee = from === "HERO" || !has(pool, "HERO") ? 0 : pool.heroFee;
  return { out: sent * (1 - (heroFee ?? 0)), impact: 1 - sent / kept / (y / x), heroFee, pool };
}

/** Most out first. An estimate whose HERO fee couldn't be read looks too good, so it only wins when there's nothing else. */
const best = (m: { heroFee: number | null }, n: { heroFee: number | null }, gap: number) => Number(m.heroFee === null) - Number(n.heroFee === null) || gap;

function bestHop(pools: Pool[], from: Sym, to: Sym, amount: number) {
  return pools
    .filter((p) => has(p, from) && has(p, to) && p.reserveA > 0 && p.reserveB > 0)
    .map((p) => hop(p, from, amount))
    .sort((m, n) => best(m, n, n.out - m.out))[0];
}

/** Best single route on one chain: straight through a pool, or through the chain's own coin. */
export function quoteSwap(pools: Pool[], from: Sym, to: Sym, amount: number): Quote | null {
  if (!(amount > 0) || from === to || pools.length === 0) return null;
  const chainId = pools[0].chainId;
  const fee = POOL_FEE[chainId];
  const options: Quote[] = [];

  const direct = bestHop(pools, from, to, amount);
  if (direct) options.push({ amountOut: direct.out, impact: direct.impact, feeRate: fee, heroFee: direct.heroFee, route: [direct.pool] });

  const mid = NATIVE[chainId];
  if (from !== mid && to !== mid) {
    const one = bestHop(pools, from, mid, amount);
    const two = one && bestHop(pools, mid, to, one.out);
    if (one && two) {
      options.push({
        amountOut: two.out,
        impact: 1 - (1 - one.impact) * (1 - two.impact),
        feeRate: 1 - (1 - fee) ** 2,
        heroFee: two.heroFee,
        route: [one.pool, two.pool],
      });
    }
  }
  return options.sort((m, n) => best(m, n, n.amountOut - m.amountOut))[0] ?? null;
}

export type Tone = "up" | "gold" | "warn" | "down";
export type ImpactGrade = { label: "Low" | "Fair" | "High" | "Very high"; tone: Tone };

export function gradeImpact(impact: number): ImpactGrade {
  if (impact < 0.01) return { label: "Low", tone: "up" };
  if (impact < 0.03) return { label: "Fair", tone: "gold" };
  if (impact < 0.08) return { label: "High", tone: "warn" };
  return { label: "Very high", tone: "down" };
}
