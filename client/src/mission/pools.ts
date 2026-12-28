/** Every HERO and VETS pool the price feed knows, on both networks, in one list. */
import { useMemo } from "react";
import { useBasePairs, useMarketOverview } from "@/hooks/usePrices";
import type { SupportedChainId } from "@/lib/config";
import { FARM_POOLS_BASE } from "@shared/tokens";

export interface PoolRow {
  chainId: SupportedChainId;
  address: string;
  name: string;
  dex: string;
  /** Dollars sitting in the pool. */
  liquidity: number;
  /** Dollars traded in the last 24 hours. */
  volume: number;
  change?: number;
  url: string;
}

const DEX: Record<string, string> = { pulsex: "PulseX", "9mm": "9mm", "9inch": "9inch", phux: "PHUX", aerodrome: "Aerodrome", uniswap: "Uniswap" };
const BASE_DEX = new Map<string, string>(FARM_POOLS_BASE.map((p) => [p.pairAddress.toLowerCase(), p.dex.replace(" V3", "")]));
export const chartUrl = (chainId: SupportedChainId, address: string) => `https://dexscreener.com/${chainId === 369 ? "pulsechain" : "base"}/${address}`;

type Pair = { pairAddress: string; dexId?: string; baseToken?: { symbol?: string }; quoteToken?: { symbol?: string }; liquidity?: { usd?: number }; volume24h?: number; priceChange24h?: number };
type BasePair = { pairAddress: string; baseSymbol: string; quoteSymbol: string; liquidity: number; volume24h: number; priceChange24h: number };

/** A HERO/VETS pool is in both PulseChain lists, so rows are matched by address. */
export function toPoolRows(pulse: readonly Pair[], base: readonly BasePair[]): PoolRow[] {
  const rows = new Map<string, PoolRow>();
  for (const p of pulse) {
    rows.set(p.pairAddress.toLowerCase(), {
      chainId: 369, address: p.pairAddress, name: `${p.baseToken?.symbol ?? "?"} / ${p.quoteToken?.symbol ?? "?"}`,
      dex: DEX[p.dexId ?? ""] ?? p.dexId ?? "Unnamed exchange", liquidity: p.liquidity?.usd ?? 0, volume: p.volume24h ?? 0, change: p.priceChange24h, url: chartUrl(369, p.pairAddress),
    });
  }
  for (const p of base) {
    rows.set(p.pairAddress.toLowerCase(), {
      chainId: 8453, address: p.pairAddress, name: `${p.baseSymbol} / ${p.quoteSymbol}`, dex: BASE_DEX.get(p.pairAddress.toLowerCase()) ?? "Base exchange",
      liquidity: p.liquidity, volume: p.volume24h, change: p.priceChange24h, url: chartUrl(8453, p.pairAddress),
    });
  }
  return [...rows.values()].sort((a, b) => b.liquidity - a.liquidity);
}

export function usePoolRows() {
  const pulse = useMarketOverview();
  const base = useBasePairs();
  const rows = useMemo(() => toPoolRows([...(pulse.data?.heroLpPairs ?? []), ...(pulse.data?.vetsLpPairs ?? [])], base.data ?? []), [pulse.data, base.data]);
  return {
    rows,
    /** Networks the feed sent nothing for. */
    missing: [...(!pulse.isLoading && !rows.some((r) => r.chainId === 369) ? [369 as const] : []), ...(!base.isLoading && !rows.some((r) => r.chainId === 8453) ? [8453 as const] : [])],
    loading: pulse.isLoading || base.isLoading,
    busy: pulse.isFetching || base.isFetching,
    at: pulse.data?.lastUpdated,
    refresh: () => {
      void pulse.refetch();
      void base.refetch();
    },
  };
}

/** Exchanges like PulseX and Uniswap V2 keep about 0.3% of every trade for whoever fills the pool. */
export const POOL_SHARE = 0.003;

/** What pool fees would pay in a year if every day traded like the last one. 0.12 means 12%. null when the pool is empty. */
export const yearOfFees = (volume: number, liquidity: number): number | null => (liquidity > 0 ? (volume * POOL_SHARE * 365) / liquidity : null);

/**
 * What a 50/50 pool position is worth next to simply holding both tokens, after one token's price is
 * multiplied by `ratio`. -0.057 means 5.7% less. Fees earned are not counted.
 */
export const priceGap = (ratio: number): number => (ratio > 0 ? (2 * Math.sqrt(ratio)) / (1 + ratio) - 1 : -1);
