/** Live prices and pool reserves for Mission Control. Missing data stays missing: nothing here falls back to $0. */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatUnits, parseAbi } from "viem";
import { getChainClient } from "@/hooks/useWalletBalances";
import { useBasePairs, useMarketOverview, usePriceTicker } from "@/hooks/usePrices";
import { getHeroAddress, getTokenAddress, type SupportedChainId } from "@/lib/config";
import { WPLS_TOKEN } from "@shared/tokens";
import { POOLS, type Pool, type Sym } from "./amm";

export interface Price {
  usd: number;
  /** Percent change over 24 hours, when the feed has it. */
  change?: number;
  /** Real points only: 24h ago, 6h ago, 1h ago, now. */
  trail?: number[];
}

export type PriceBook = Partial<Record<`${SupportedChainId}:${string}`, Price>>;

const positive = (v: unknown): number | undefined => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

type Feed = { priceUsd: string; priceChange24h?: number; priceChange6h?: number; priceChange1h?: number } | null | undefined;

export function toPrice(p: Feed): Price | undefined {
  const usd = positive(p?.priceUsd);
  if (!p || usd === undefined) return undefined;
  const then = (c?: number) => usd / (1 + (c ?? 0) / 100);
  return { usd, change: p.priceChange24h, trail: [then(p.priceChange24h), then(p.priceChange6h), then(p.priceChange1h), usd] };
}

export function usePriceBook() {
  const overview = useMarketOverview();
  const base = usePriceTicker("base");
  const book = useMemo<PriceBook>(() => {
    const m = overview.data;
    const eth = toPrice(m?.ethPrice) ?? (positive(base.data?.eth?.price) ? { usd: Number(base.data?.eth?.price), change: base.data?.eth?.change24h } : undefined);
    const baseHero = positive(base.data?.hero?.price);
    const out: PriceBook = {
      "369:HERO": toPrice(m?.heroPrice),
      "369:VETS": toPrice(m?.vetsPrice),
      "369:PLS": toPrice(m?.plsPrice),
      "8453:ETH": eth,
      "8453:WETH": eth,
      "8453:HERO": baseHero ? { usd: baseHero, change: base.data?.hero?.change24h } : undefined,
      "8453:USDC": { usd: 1 },
    };
    return out;
  }, [overview.data, base.data]);
  return {
    book,
    market: overview.data ?? null,
    updatedAt: overview.data?.lastUpdated,
    isLoading: overview.isLoading,
    isError: overview.isError || (!overview.isLoading && !toPrice(overview.data?.heroPrice)),
    refetch: () => {
      void overview.refetch();
      void base.refetch();
    },
  };
}

const PAIR_ABI = parseAbi([
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  // Uniswap V2 packs these smaller, Aerodrome doesn't. Both arrive as three full words.
  "function getReserves() view returns (uint256, uint256, uint256)",
]);

/** HERO keeps part of every trade in the pools its owner has listed. Buys pay the pool's own rate. */
const HERO_FEE_ABI = parseAbi([
  "function isPair(address) view returns (bool)",
  "function isFeeExempt(address) view returns (bool)",
  "function getTotalFee(address) view returns (uint256)",
  "function baseSellFee() view returns (uint256)",
  "function minSellFee() view returns (uint256)",
  "function feeDecayTime() view returns (uint256)",
]);
const BPS = 10_000;

export interface SellFee {
  /** 0.12 means 12%, for HERO that just arrived in a wallet. */
  first: number;
  /** What it falls to after `days`. */
  last: number;
  days: number;
}

/** What selling HERO costs on this network, before pool fees. Read from the token contract. */
export async function readSellFee(chainId: SupportedChainId): Promise<SellFee> {
  const client = getChainClient(chainId);
  const address = getHeroAddress(chainId);
  if (!client || !address) throw new Error("HERO isn't set up on this network");
  const [first, last, decay] = await client.multicall({
    allowFailure: false,
    contracts: (["baseSellFee", "minSellFee", "feeDecayTime"] as const).map((functionName) => ({ address, abi: HERO_FEE_ABI, functionName }) as const),
  });
  return { first: Number(first) / BPS, last: Number(last) / BPS, days: Math.round(Number(decay) / 86_400) };
}

export function useSellFee(chainId: SupportedChainId) {
  return useQuery({ queryKey: ["mission-sell-fee", chainId], queryFn: () => readSellFee(chainId), staleTime: 300_000 });
}

function tokenAddress(chainId: SupportedChainId, s: Sym): string | undefined {
  if (s === "HERO") return getHeroAddress(chainId);
  if (s === "PLS") return WPLS_TOKEN.address;
  if (s === "ETH") return getTokenAddress(8453, "WETH");
  return getTokenAddress(chainId, s);
}

/** Reads reserves and drops any pool whose tokens aren't the ones we expect. */
export async function readPools(chainId: SupportedChainId): Promise<Pool[]> {
  const client = getChainClient(chainId);
  if (!client) return [];
  const defs = POOLS.filter((p) => p.chainId === chainId);
  const hero = getHeroAddress(chainId)!;
  const [read, fees] = await Promise.all([
    client.multicall({
      contracts: defs.flatMap((p) => [
        { address: p.address, abi: PAIR_ABI, functionName: "token0" } as const,
        { address: p.address, abi: PAIR_ABI, functionName: "token1" } as const,
        { address: p.address, abi: PAIR_ABI, functionName: "getReserves" } as const,
      ]),
    }),
    client.multicall({
      contracts: defs.flatMap((p) => [
        { address: hero, abi: HERO_FEE_ABI, functionName: "isPair", args: [p.address] } as const,
        { address: hero, abi: HERO_FEE_ABI, functionName: "isFeeExempt", args: [p.address] } as const,
        { address: hero, abi: HERO_FEE_ABI, functionName: "getTotalFee", args: [p.address] } as const,
      ]),
    }).catch(() => []),
  ]);
  return defs.flatMap((def, i) => {
    const [t0, t1, r] = [read[i * 3], read[i * 3 + 1], read[i * 3 + 2]];
    if (t0?.status !== "success" || t1?.status !== "success" || r?.status !== "success") return [];
    const same = (got: unknown, want?: string) => typeof got === "string" && !!want && got.toLowerCase() === want.toLowerCase();
    if (!same(t0.result, tokenAddress(chainId, def.a)) || !same(t1.result, tokenAddress(chainId, def.b))) return [];
    const [ra, rb] = r.result as unknown as readonly [bigint, bigint, bigint];
    const [listed, exempt, rate] = [fees[i * 3], fees[i * 3 + 1], fees[i * 3 + 2]];
    const known = listed?.status === "success" && exempt?.status === "success" && rate?.status === "success";
    const heroFee = known ? (listed.result && !exempt.result ? Number(rate.result) / BPS : 0) : null;
    return [{ ...def, reserveA: Number(formatUnits(ra, 18)), reserveB: Number(formatUnits(rb, 18)), heroFee }];
  });
}

export function usePools(chainId: SupportedChainId) {
  return useQuery({
    queryKey: ["mission-pools", chainId],
    queryFn: () => readPools(chainId),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

/** 24-hour volume by pair address, from the price feed. */
export function useVolumes(): Record<string, number> {
  const overview = useMarketOverview();
  const base = useBasePairs();
  return useMemo(() => {
    const out: Record<string, number> = {};
    for (const p of [...(overview.data?.heroLpPairs ?? []), ...(overview.data?.vetsLpPairs ?? [])]) out[p.pairAddress.toLowerCase()] = p.volume24h;
    for (const p of base.data ?? []) out[p.pairAddress.toLowerCase()] = p.volume24h;
    return out;
  }, [overview.data, base.data]);
}
