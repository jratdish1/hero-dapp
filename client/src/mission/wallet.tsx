/** One wallet read for the whole app: the top bar, Overview, Swap and Portfolio all show the same numbers. */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatUnits } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { useWalletBalances, type WalletBalances } from "@/hooks/useWalletBalances";
import { getStakingAddress, getTokens, type SupportedChainId } from "@/lib/config";
import { STAKING_ABI } from "@/lib/staking-abi";
import { usePriceBook, type PriceBook } from "./market";

export interface Holding {
  chainId: SupportedChainId;
  symbol: string;
  amount: number;
  /** null when we have the balance but no price for it. */
  usd: number | null;
  change?: number;
  /** In HERO's staking contract rather than loose in the wallet. */
  staked?: boolean;
}

export interface Stake {
  chainId: SupportedChainId;
  hero: number;
  /** DAI the contract says is owed. It only pays out what has been funded. */
  dai: number;
}

export interface Worth {
  total: number;
  changeUsd: number;
  changePct: number;
  /** False when tokens are held but none has a price. The total is then unknown, not zero. */
  known: boolean;
  /** Held tokens left out of the total because there is no price for them right now. */
  unpriced: Holding[];
}

export function toHoldings(chains: WalletBalances["chains"], book: PriceBook): Holding[] {
  const rows: Holding[] = [];
  for (const chainId of [369, 8453] as const) {
    const c = chains[chainId];
    if (!c || c.status !== "success") continue;
    for (const t of [c.nativeBalance, ...c.tokens]) {
      const amount = Number(t?.balance ?? 0);
      if (!t || !(amount > 0)) continue;
      const price = book[`${chainId}:${t.symbol}`];
      rows.push({ chainId, symbol: t.symbol, amount, usd: price ? amount * price.usd : null, change: price?.change });
    }
  }
  return byValue(rows);
}

const byValue = (rows: Holding[]) => rows.sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1));

export function stakesToHoldings(stakes: Stake[], book: PriceBook): Holding[] {
  return stakes
    .filter((s) => s.hero > 0)
    .map(({ chainId, hero }) => {
      const price = book[`${chainId}:HERO`];
      return { chainId, symbol: "HERO", amount: hero, usd: price ? hero * price.usd : null, change: price?.change, staked: true };
    });
}

const CHAINS_READ = [369, 8453] as const;

/** Staked HERO and rewards owed on both networks. `ok` is false when any of the four reads failed, `pending` until they're in. */
function useStakes(address?: `0x${string}`) {
  const { data, isFetched, refetch } = useReadContracts({
    contracts: address
      ? CHAINS_READ.flatMap((chainId) =>
          (["balanceOf", "earned"] as const).map((functionName) => ({
            address: getStakingAddress(chainId)!,
            abi: STAKING_ABI,
            functionName,
            args: [address] as const,
            chainId,
          })),
        )
      : [],
    query: { enabled: !!address, refetchInterval: 60_000 },
  });
  return useMemo(() => {
    const read = (i: number) => (data?.[i]?.status === "success" ? Number(formatUnits(data[i].result as bigint, 18)) : 0);
    const stakes: Stake[] = CHAINS_READ.map((chainId, i) => ({ chainId, hero: read(i * 2), dai: read(i * 2 + 1) }));
    return { stakes, reread: refetch, pending: !!address && !isFetched, ok: !address || !isFetched || (data?.length === 4 && data.every((d) => d.status === "success")) };
  }, [data, isFetched, address, refetch]);
}

export function toWorth(rows: Holding[]): Worth {
  let total = 0;
  let before = 0;
  for (const r of rows) {
    if (r.usd === null) continue;
    total += r.usd;
    before += r.usd / (1 + (r.change ?? 0) / 100);
  }
  return { total, changeUsd: total - before, changePct: before > 0 ? (total / before - 1) * 100 : 0, known: rows.length === 0 || rows.some((r) => r.usd !== null), unpriced: rows.filter((r) => r.usd === null) };
}

/** A network counts as read only when its coin and every listed token came back. */
export function incompleteChains(chains: WalletBalances["chains"]): SupportedChainId[] {
  return ([369, 8453] as const).filter((id) => {
    const c = chains[id];
    return !c || c.status === "error" || !c.nativeBalance || c.tokens.length < getTokens(id).filter((t) => !t.isNative).length;
  });
}

/** Loose tokens of one kind. null when the network didn't answer, so nobody is told they hold nothing. */
export function looseAmount(w: { holdings: Holding[]; failed: SupportedChainId[] }, chainId: SupportedChainId, symbol: string): number | null {
  const found = w.holdings.find((h) => h.chainId === chainId && h.symbol === symbol && !h.staked);
  return found ? found.amount : w.failed.includes(chainId) ? null : 0;
}

interface WalletView {
  address?: `0x${string}`;
  connected: boolean;
  /** True until the first full read for this address lands. */
  loading: boolean;
  /** Networks we could not read in full. Something is missing from the total, so the UI has to say so. */
  failed: SupportedChainId[];
  holdings: Holding[];
  stakes: Stake[];
  /** False when the staking contracts didn't answer, so staked HERO may be missing. */
  stakesRead: boolean;
  worth: Worth;
  readAt?: number;
  refresh: () => void;
}

const Ctx = createContext<WalletView | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const { address, isConnected } = useAccount();
  const { chains, fetchedAddress, isLoading, refetch } = useWalletBalances();
  const { book } = usePriceBook();
  const { stakes, ok: stakesRead, pending: stakesPending, reread: rereadStakes } = useStakes(isConnected ? address : undefined);
  // A refresh blanks the hook's state first. Keep the last finished read on screen until the new one lands.
  const last = useRef<{ address: string; chains: WalletBalances["chains"] } | null>(null);
  const [readAt, setReadAt] = useState<number>();
  const landed = isConnected && !!address && fetchedAddress === address && !isLoading && Object.keys(chains).length > 0;

  if (landed) last.current = { address, chains };
  if (!isConnected) last.current = null;
  const shown = landed ? chains : last.current && last.current.address === address ? last.current.chains : null;

  useEffect(() => {
    if (landed) setReadAt(Date.now());
  }, [landed, chains]);

  // HERO that leaves staking lands in the wallet, and the other way round. The staked side is read every
  // minute, the wallet only when asked, so a new staked amount means the wallet needs a fresh read too.
  const staked = address && stakesRead && !stakesPending ? stakes.map((s) => s.hero).join() : null;
  const lastStaked = useRef<{ address: string; staked: string } | null>(null);
  useEffect(() => {
    if (!address || staked === null) return;
    const before = lastStaked.current;
    lastStaked.current = { address, staked };
    if (before?.address === address && before.staked !== staked) void refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, staked]);

  const view = useMemo<WalletView>(() => {
    const holdings = shown ? byValue([...toHoldings(shown, book), ...stakesToHoldings(stakes, book)]) : [];
    return {
      address,
      connected: isConnected && !!address,
      // Staked HERO is part of the total, so no total before it's in.
      loading: isConnected && (!shown || stakesPending),
      failed: shown ? incompleteChains(shown) : [],
      holdings,
      stakes,
      stakesRead,
      worth: toWorth(holdings),
      readAt: shown ? readAt : undefined,
      refresh: () => {
        void refetch();
        void rereadStakes();
      },
    };
    // refetch is rebuilt every render by the hook; it only closes over the address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, book, address, isConnected, readAt, stakes, stakesRead, stakesPending, rereadStakes]);

  return <Ctx.Provider value={view}>{children}</Ctx.Provider>;
}

export function useWallet(): WalletView {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet must be used within WalletProvider");
  return v;
}
