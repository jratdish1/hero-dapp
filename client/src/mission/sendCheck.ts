/** Checks a transfer before it's made. The transfer itself happens in the person's wallet app. */
import { getChainClient } from "@/hooks/useWalletBalances";
import { CHAINS, type SupportedChainId } from "@/lib/config";
import { validateSendRequest } from "@/lib/heroWalletValidation";
import { isBlockedContract } from "@/lib/securityContainment";
import { chainName } from "./Holdings";

export type Finding = { tone: "stop" | "care" | "ok"; text: string };

/** Everything we can tell about a transfer before it's made. Reads only. `held` is null when the balance couldn't be read. */
export async function inspect(to: string, amount: string, token: string, chainId: SupportedChainId, own: string, held: number | null): Promise<Finding[]> {
  // Where it's going comes first. A wrong amount can be fixed, a wrong address can't.
  const known = Object.values(CHAINS).flatMap((c) => [c.heroCA, c.stakingCA]).some((a) => a.toLowerCase() === to.toLowerCase());
  if (isBlockedContract(to)) return [{ tone: "stop", text: "Don’t send to this address. It’s on HERO’s do-not-fund list after the security incident." }];
  if (known) return [{ tone: "stop", text: "That’s a HERO contract, not a person. Tokens sent straight to it can’t be recovered." }];
  const sound = validateSendRequest({ sendTo: to, sendAmount: amount, sendToken: token, sendChain: String(chainId), balances: [{ symbol: token, chain: String(chainId), balance: held === null ? amount : String(held) }] });
  if ("error" in sound) {
    const say: Record<string, string> = {
      "Invalid recipient address": "That isn’t a full wallet address. It should start with 0x and have 40 characters after it.",
      "Invalid amount": "Enter an amount above zero.",
      "Amount exceeds balance": `That’s more ${token} than you have on ${chainName(chainId)}.`,
    };
    return [{ tone: "stop", text: say[sound.error] ?? `You don’t have any ${token} on ${chainName(chainId)}.` }];
  }
  const chain = CHAINS[chainId];
  const out: Finding[] = [];
  if (held === null) out.push({ tone: "care", text: `${chainName(chainId)} didn’t answer, so we couldn’t check that you have this much ${token}.` });
  if (to.toLowerCase() === own.toLowerCase()) out.push({ tone: "care", text: "That’s your own address." });
  const code = await getChainClient(chainId)!.getCode({ address: to as `0x${string}` }).catch(() => null);
  if (code === null) out.push({ tone: "care", text: `${chainName(chainId)} didn’t answer, so we couldn’t check whether this is a wallet or a contract.` });
  // EIP-7702: an ordinary wallet that lets a contract act for it. Fine for smart wallets, and how drained wallets are swept.
  else if (code?.startsWith("0xef0100")) out.push({ tone: "care", text: "This wallet lets a contract act for it. Some smart wallets do that. So do hijacked ones that get emptied. Ask the owner before you send." });
  else if (code && code !== "0x") out.push({ tone: "care", text: `There’s a contract at this address on ${chainName(chainId)}. Send only if you know it takes ${token}.` });
  if (held !== null && token === chain.nativeSymbol && held - Number(amount) <= 0) out.push({ tone: "care", text: `That’s all your ${token}. Keep a little back, because network fees are paid in it.` });
  if (out.length === 0) out.push({ tone: "ok", text: "Nothing wrong that we can see." });
  return out;
}
