/** Wallet tools: your address, a safety check before you send, and the bridges. Sending itself happens in your wallet app. */
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { isAddress } from "viem";
import { WalletButton } from "@/components/WalletButton";
import { getChainClient } from "@/hooks/useWalletBalances";
import { CHAINS, type SupportedChainId } from "@/lib/config";
import { validateSendRequest } from "@/lib/heroWalletValidation";
import { isBlockedContract } from "@/lib/securityContainment";
import { copyTextToClipboard } from "@/lib/walletSecurity";
import { groupDigits, qty, usd } from "@/mission/format";
import { Go } from "@/mission/Go";
import { chainName, HoldingsTable } from "@/mission/Holdings";
import { AmountField, Choice, Fresh, Out } from "@/mission/ui";
import { useWallet } from "@/mission/wallet";

const BRIDGES = [
  ["PulseChain Bridge", "Between Ethereum and PulseChain", "https://bridge.pulsechain.com"],
  // Base retired its own bridge site. Its docs send people here instead.
  ["Superbridge", "Between Ethereum and Base", "https://superbridge.app/?fromChainId=1&toChainId=8453"],
] as const;

function MyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!(await copyTextToClipboard(address))) return void toast.error("Your browser blocked the copy. Select the address and copy it by hand.");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2_000);
  };
  return (
    <section className="pane">
      <h2>Receive</h2>
      <p>Give people this address. It’s the same one on PulseChain and Base.</p>
      <p className="py-4"><code className="!text-lg select-all">{address}</code></p>
      <button type="button" className="act" onClick={copy}>{copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}{copied ? "Copied" : "Copy my address"}</button>
      <p className="hint pt-3">Compare the first and last six characters after you paste. Some malware swaps addresses on the clipboard.</p>
    </section>
  );
}

type Finding = { tone: "stop" | "care" | "ok"; text: string };

/** Everything we can tell about a transfer before it's made. Reads only. */
async function inspect(to: string, amount: string, token: string, chainId: SupportedChainId, own: string, balances: { symbol: string; chain: string; balance: string }[]): Promise<Finding[]> {
  const sound = validateSendRequest({ sendTo: to, sendAmount: amount, sendToken: token, sendChain: String(chainId), balances });
  if ("error" in sound) {
    const say: Record<string, string> = {
      "Invalid recipient address": "That isn’t a full wallet address. It should start with 0x and have 40 characters after it.",
      "Invalid amount": "Enter an amount above zero.",
      "Amount exceeds balance": `That’s more ${token} than you have on ${chainName(chainId)}.`,
    };
    return [{ tone: "stop", text: say[sound.error] ?? `You don’t have any ${token} on ${chainName(chainId)}.` }];
  }
  if (isBlockedContract(to)) return [{ tone: "stop", text: "Don’t send to this address. It’s on HERO’s do-not-fund list after the security incident." }];
  const chain = CHAINS[chainId];
  const known = Object.values(CHAINS).flatMap((c) => [c.heroCA, c.stakingCA]).some((a) => a.toLowerCase() === to.toLowerCase());
  if (known) return [{ tone: "stop", text: "That’s a HERO contract, not a person. Tokens sent straight to it can’t be recovered." }];
  const out: Finding[] = [];
  if (to.toLowerCase() === own.toLowerCase()) out.push({ tone: "care", text: "That’s your own address." });
  const code = await getChainClient(chainId)!.getCode({ address: to as `0x${string}` }).catch(() => null);
  if (code === null) out.push({ tone: "care", text: `${chainName(chainId)} didn’t answer, so we couldn’t check whether this is a wallet or a contract.` });
  // EIP-7702: an ordinary wallet that lets a contract act for it. Fine for smart wallets, and how drained wallets are swept.
  else if (code?.startsWith("0xef0100")) out.push({ tone: "care", text: "This wallet lets a contract act for it. Some smart wallets do that. So do hijacked ones that get emptied. Ask the owner before you send." });
  else if (code && code !== "0x") out.push({ tone: "care", text: `There’s a contract at this address on ${chainName(chainId)}. Send only if you know it takes ${token}.` });
  const left = Number(sound.tokenBalance.balance) - Number(amount);
  if (token === chain.nativeSymbol && left <= 0) out.push({ tone: "care", text: `That’s all your ${token}. Keep a little back, because network fees are paid in it.` });
  if (out.length === 0) out.push({ tone: "ok", text: "Nothing wrong that we can see." });
  return out;
}

function BeforeYouSend({ address }: { address: string }) {
  const { holdings } = useWallet();
  const mine = holdings.filter((h) => !h.staked);
  const [net, setNet] = useState<"369" | "8453">("369");
  const chainId = Number(net) as SupportedChainId;
  const here = mine.filter((h) => h.chainId === chainId);
  const [picked, setPicked] = useState("");
  const token = here.find((h) => h.symbol === picked)?.symbol ?? here[0]?.symbol ?? "HERO";
  const held = here.find((h) => h.symbol === token);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Finding[] | null>(null);
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setFound(null);
  };
  const check = async () => {
    setBusy(true);
    const balances = mine.map((h) => ({ symbol: h.symbol, chain: String(h.chainId), balance: String(h.amount) }));
    setFound(await inspect(to.trim(), amount, token, chainId, address, balances));
    setBusy(false);
  };
  const clear = found?.every((f) => f.tone !== "stop");
  return (
    <section className="pane key">
      <h2>Check before you send</h2>
      <p className="dim pb-4">A transfer can’t be undone. Put the details in here first, then make it in your wallet app.</p>
      <form className="stack-s" onSubmit={(e) => { e.preventDefault(); void check(); }}>
        <Choice label="Network" value={net} onChange={(v) => { setNet(v); setFound(null); }} options={[["369", "PulseChain"], ["8453", "Base"]]} />
        {here.length > 1 && <Choice label="Token" value={token} onChange={edit(setPicked)} options={here.map((h) => [h.symbol, h.symbol] as const)} />}
        <AmountField id="send-amount" label="Amount" unit={token} value={amount} onChange={edit(setAmount)} note={held ? `Balance ${qty(held.amount)}` : `None on ${chainName(chainId)}`} under={held?.usd ? usd((held.usd / held.amount) * (Number(amount) || 0)) : undefined} />
        <div className="form"><div>
          <label htmlFor="send-to">Their address</label>
          <input id="send-to" className="text-in" value={to} onChange={(e) => edit(setTo)(e.target.value)} placeholder="0x…" autoComplete="off" spellCheck={false} aria-invalid={to !== "" && !isAddress(to.trim())} />
        </div></div>
        <button type="submit" className="act big" disabled={busy || !to || !amount}>{busy ? "Checking…" : "Check this transfer"}</button>
      </form>
      {found && (
        <div role="status" className={`mt-4 ${clear && found.every((f) => f.tone === "ok") ? "good" : "note"}`}>
          {found.map((f) => <p key={f.text} className={f.tone === "ok" ? "font-semibold" : "warned"}>{f.text}</p>)}
          {clear && <p>Now open your wallet app, choose {chainName(chainId)}, and send {groupDigits(amount)} {token} there.{token === "HERO" ? " HERO charges no fee of its own between two wallets." : ""}</p>}
        </div>
      )}
    </section>
  );
}

function Bridges() {
  return (
    <section className="pane">
      <h2>Move between networks</h2>
      <ul className="rows">
        {BRIDGES.map(([name, say, url]) => <li key={url}><span>{name}<small>{say}</small></span><Out href={url}>Open</Out></li>)}
      </ul>
      <p className="hint pt-3">HERO on PulseChain and HERO on Base are two separate tokens. A bridge won’t turn one into the other.</p>
    </section>
  );
}

function Safety() {
  return (
    <section className="pane">
      <h2>Keep it safe</h2>
      <ul className="rows">
        <li><span>Who can spend your tokens?<small>See what you’ve approved in the past.</small></span><Go href="/approvals">Check approvals</Go></li>
        <li><span>Your 12 or 24 words<small>Nobody from HERO will ever ask for them. Anyone who does is stealing.</small></span></li>
      </ul>
    </section>
  );
}

export default function HeroWallet() {
  const w = useWallet();
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Wallet tools</h1>
          <p>Your address, a safety check for transfers, and the bridges between networks.</p>
        </div>
      </header>
      {!w.connected || !w.address ? (
        <>
          <section className="pane key empty">
            <h2 className="!text-5xl">Which wallet is yours?</h2>
            <p>Connect your wallet to access full features: your address ready to copy, your tokens, and a check that catches bad addresses before you send. Connecting can’t move anything.</p>
            <WalletButton />
          </section>
          <div className="two even"><Bridges /><Safety /></div>
        </>
      ) : (
        <div className="two">
          <div className="stack">
            <BeforeYouSend address={w.address} />
            <Bridges />
            <Safety />
          </div>
          <div className="stack">
            <MyAddress address={w.address} />
            <section className="pane">
              <div className="split-h">
                <h2>In this wallet</h2>
                <Fresh at={w.readAt} onRefresh={w.refresh} busy={w.loading} what="Read" />
              </div>
              {w.loading ? <p className="dim">Reading both networks…</p> : w.holdings.length === 0 ? <p className="dim">None of the tokens this page tracks.</p> : <HoldingsTable rows={w.holdings} />}
              {w.failed.length > 0 && <p className="warned pt-3">{w.failed.map(chainName).join(" and ")} didn’t answer in full, so something may be missing.</p>}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
