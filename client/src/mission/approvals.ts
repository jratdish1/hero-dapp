/**
 * Reads real ERC-20 allowances for a wallet: which of the contracts we know
 * about can still spend which of the tokens we know about. Read-only.
 *
 * It is a spot check, not a full scan. A complete list needs an index of every
 * Approval event, which is what Revoke.cash has.
 */
import { erc20Abi, formatUnits } from "viem";
import { getChainClient } from "@/hooks/useWalletBalances";
import { getStakingAddress, type SupportedChainId } from "@/lib/config";
import { HERO_CARDS_ADDRESS_BASE, HERO_CARDS_ADDRESS_PULSECHAIN } from "@/lib/heroCards-config";
import { FARM_CONTRACTS_BASE, FARM_CONTRACTS_PLS, TOKEN_MAP } from "@shared/tokens";

export type Concern = "danger" | "review" | "normal";

export interface Spender {
  chainId: SupportedChainId;
  name: string;
  address: `0x${string}`;
  concern: Concern;
  why: string;
}

const EXCHANGE = "A public exchange contract. Normal if you traded there, but an unlimited approval is worth closing when you’re done.";
const HERO_OLD = "A HERO contract whose owner key hasn’t been re-verified since the security incident.";

export const SPENDERS: readonly Spender[] = [
  { chainId: 369, name: "Old HERO Cards contract", address: HERO_CARDS_ADDRESS_PULSECHAIN, concern: "danger", why: "An attacker holds this contract’s owner key. Revoke this now." },
  { chainId: 8453, name: "Old HERO Cards contract", address: HERO_CARDS_ADDRESS_BASE, concern: "danger", why: "An attacker holds this contract’s owner key. Revoke this now." },
  { chainId: 369, name: "HERO staking", address: getStakingAddress(369)!, concern: "review", why: HERO_OLD },
  { chainId: 8453, name: "HERO staking", address: getStakingAddress(8453)!, concern: "review", why: HERO_OLD },
  { chainId: 369, name: "HERO zapper", address: FARM_CONTRACTS_PLS.zapper, concern: "review", why: HERO_OLD },
  { chainId: 369, name: "HERO farm", address: FARM_CONTRACTS_PLS.masterChefV2, concern: "review", why: HERO_OLD },
  { chainId: 369, name: "PulseX V2 router", address: FARM_CONTRACTS_PLS.pulseXRouter, concern: "normal", why: EXCHANGE },
  { chainId: 369, name: "PulseX V1 router", address: "0x98bf93ebf5c380C0e6Ae8e192A7e2AE08edAcc02", concern: "normal", why: EXCHANGE },
  { chainId: 8453, name: "Aerodrome router", address: FARM_CONTRACTS_BASE.aerodromeRouter, concern: "normal", why: EXCHANGE },
  { chainId: 8453, name: "Uniswap V3 router", address: FARM_CONTRACTS_BASE.uniswapV3Router, concern: "normal", why: EXCHANGE },
  { chainId: 8453, name: "Uniswap Permit2", address: "0x000000000022D473030F116dDEE9F6B43aC78BA3", concern: "normal", why: EXCHANGE },
];

export interface Approval extends Spender {
  token: string;
  /** null means unlimited. */
  amount: number | null;
}

export interface ApprovalScan {
  found: Approval[];
  /** Networks where some reads failed, so "nothing found" isn't proven. */
  incomplete: SupportedChainId[];
  tokens: number;
  contracts: number;
}

/** Wallets write "unlimited" as the largest number they can, and spending shaves a little off it. */
export const isUnlimited = (raw: bigint): boolean => raw >= 2n ** 200n;

const rankOf: Record<Concern, number> = { danger: 0, review: 1, normal: 2 };

export function sortApprovals(list: Approval[]): Approval[] {
  return [...list].sort((a, b) => rankOf[a.concern] - rankOf[b.concern] || Number(b.amount === null) - Number(a.amount === null) || a.token.localeCompare(b.token));
}

export async function scanApprovals(owner: `0x${string}`): Promise<ApprovalScan> {
  const chains: SupportedChainId[] = [369, 8453];
  const parts = await Promise.all(
    chains.map(async (chainId) => {
      const tokens = TOKEN_MAP[chainId].filter((t) => !t.isNative);
      const spenders = SPENDERS.filter((s) => s.chainId === chainId);
      const pairs = tokens.flatMap((t) => spenders.map((s) => ({ t, s })));
      const none = { chainId, tokens: tokens.length, contracts: spenders.length, found: [] as Approval[], ok: false };
      const client = getChainClient(chainId);
      if (!client) return none;
      try {
        const read = await client.multicall({
          contracts: pairs.map(({ t, s }) => ({ address: t.address as `0x${string}`, abi: erc20Abi, functionName: "allowance", args: [owner, s.address] }) as const),
        });
        const found = pairs.flatMap(({ t, s }, i) => {
          const r = read[i];
          if (r?.status !== "success" || r.result === 0n) return [];
          return [{ ...s, token: t.symbol, amount: isUnlimited(r.result) ? null : Number(formatUnits(r.result, t.decimals)) }];
        });
        return { ...none, found, ok: read.every((r) => r.status === "success") };
      } catch {
        return none;
      }
    }),
  );
  return {
    found: sortApprovals(parts.flatMap((p) => p.found)),
    incomplete: parts.filter((p) => !p.ok).map((p) => p.chainId),
    tokens: parts.reduce((s, p) => s + p.tokens, 0),
    contracts: parts.reduce((s, p) => s + p.contracts, 0),
  };
}
