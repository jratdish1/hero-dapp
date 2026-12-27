/** Pool tokens held loose in a wallet, valued from the pool's own reserves. Read-only. Staked pool tokens aren't visible here. */
import { useQuery } from "@tanstack/react-query";
import { formatUnits, parseAbi } from "viem";
import { getChainClient } from "@/hooks/useWalletBalances";
import type { SupportedChainId } from "@/lib/config";
import { POOLS, type PoolDef } from "./amm";
import type { PriceBook } from "./market";

const LP_ABI = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function getReserves() view returns (uint256, uint256, uint256)",
]);

export interface PoolStake {
  pool: PoolDef;
  /** Share of the whole pool. 0.01 means 1%. */
  share: number;
  amountA: number;
  amountB: number;
}

export interface PoolStakes {
  found: PoolStake[];
  /** Pools that didn't answer. */
  unread: number;
}

export async function readPoolStakes(chainId: SupportedChainId, owner: `0x${string}`): Promise<PoolStakes> {
  const client = getChainClient(chainId);
  if (!client) throw new Error("No connection to this network");
  const defs = POOLS.filter((p) => p.chainId === chainId);
  const read = await client.multicall({
    contracts: defs.flatMap((p) => [
      { address: p.address, abi: LP_ABI, functionName: "balanceOf", args: [owner] } as const,
      { address: p.address, abi: LP_ABI, functionName: "totalSupply" } as const,
      { address: p.address, abi: LP_ABI, functionName: "getReserves" } as const,
    ]),
  });
  const out: PoolStakes = { found: [], unread: 0 };
  defs.forEach((pool, i) => {
    const [held, supply, reserves] = read.slice(i * 3, i * 3 + 3);
    if (held?.status !== "success" || supply?.status !== "success" || reserves?.status !== "success") return void out.unread++;
    const [mine, all] = [held.result as bigint, supply.result as bigint];
    if (mine === 0n || all === 0n) return;
    const share = Number(formatUnits(mine, 18)) / Number(formatUnits(all, 18));
    const [ra, rb] = reserves.result as unknown as readonly [bigint, bigint, bigint];
    out.found.push({ pool, share, amountA: Number(formatUnits(ra, 18)) * share, amountB: Number(formatUnits(rb, 18)) * share });
  });
  return out;
}

export function usePoolStakes(chainId: SupportedChainId, owner?: `0x${string}`) {
  return useQuery({ queryKey: ["mission-lp", chainId, owner], enabled: !!owner, staleTime: 30_000, queryFn: () => readPoolStakes(chainId, owner!) });
}

/** Dollar value of a position, or null when either side has no price. */
export function stakeValue(s: PoolStake, book: PriceBook): number | null {
  const a = book[`${s.pool.chainId}:${s.pool.a}`];
  const b = book[`${s.pool.chainId}:${s.pool.b}`];
  return a && b ? s.amountA * a.usd + s.amountB * b.usd : null;
}
