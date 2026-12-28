/** Portfolio: your tokens, your rank, and a look inside any wallet by address. Read-only. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Trash2 } from "lucide-react";
import { Go } from "@/mission/Go";
import { isAddress } from "viem";
import { WalletButton } from "@/components/WalletButton";
import { fetchChainBalances, type WalletBalances } from "@/hooks/useWalletBalances";
import { qty, shortAddress, usd } from "@/mission/format";
import { chainName, HoldingsTable, WalletRibbon } from "@/mission/Holdings";
import { usePriceBook } from "@/mission/market";
import { rankFor } from "@/mission/ranks";
import { Fresh, Meter, Move } from "@/mission/ui";
import { incompleteChains, toHoldings, toWorth, useWallet, type Holding } from "@/mission/wallet";

const SAVED_KEY = "hero-portfolio-wallets";

function loadSaved(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "{}");
    if (!v || typeof v !== "object") return {};
    return Object.fromEntries(Object.entries(v).filter(([a, n]) => isAddress(a) && typeof n === "string")) as Record<string, string>;
  } catch {
    return {};
  }
}

function useAddress(address: string | null) {
  const { book } = usePriceBook();
  const q = useQuery({
    queryKey: ["mission-address", address?.toLowerCase()],
    enabled: !!address,
    staleTime: 30_000,
    queryFn: async () => {
      const [pulse, base] = await Promise.all([fetchChainBalances(369, address as `0x${string}`), fetchChainBalances(8453, address as `0x${string}`)]);
      const chains: WalletBalances["chains"] = {
        369: { chainId: 369, status: pulse.status, error: pulse.error, tokens: pulse.tokens, nativeBalance: pulse.native },
        8453: { chainId: 8453, status: base.status, error: base.error, tokens: base.tokens, nativeBalance: base.native },
      };
      return chains;
    },
  });
  const rows = q.data ? toHoldings(q.data, book) : [];
  return { ...q, rows, worth: toWorth(rows), failed: q.data ? incompleteChains(q.data) : [] };
}

function Explorers({ address }: { address: string }) {
  return (
    <p className="flex flex-wrap gap-2 pt-4">
      <a className="act ghost" href={`https://scan.pulsechain.com/address/${address}`} target="_blank" rel="noopener noreferrer">
        History on PulseScan <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
      <a className="act ghost" href={`https://basescan.org/address/${address}`} target="_blank" rel="noopener noreferrer">
        History on BaseScan <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    </p>
  );
}

function RankCard({ rows, partial }: { rows: Holding[]; partial: boolean }) {
  // Cards rank looks at HERO in the wallet, so staked HERO isn't counted here.
  const hero = rows.filter((r) => r.symbol === "HERO" && !r.staked).reduce((s, r) => s + r.amount, 0);
  const { rank, next } = rankFor(hero);
  const from = rank?.need ?? 0;
  return (
    <section className="pane key">
      <span className="dim">Your rank</span>
      <p className="rank">{rank?.name ?? "Recruit"}</p>
      {partial && <p className="warned">Not every network answered, so you may rank higher than this.</p>}
      <p>{qty(hero)} HERO in your wallets{next ? `. ${qty(next.need - hero)} more makes you a ${next.name}.` : ". That’s the top. Carry on."}</p>
      {next && (
        <Meter className="mt-3" tone="gold" percent={Math.max(2, ((hero - from) / (next.need - from)) * 100)} label={`Progress to ${next.name}`} />
      )}
      <p className="hint pt-3">Ranks belong to the HERO Cards collection. Minting is paused while its contracts are replaced.</p>
    </section>
  );
}

function Mine() {
  const w = useWallet();
  if (!w.connected || !w.address) {
    return (
      <section className="pane key empty">
        <h2 className="!text-5xl">Your portfolio starts here</h2>
        <p>Connect a wallet and this fills in on its own. Connecting only lets this page read your address. It can’t move anything. No wallet handy? Look one up by address below.</p>
        <WalletButton />
      </section>
    );
  }
  if (w.loading) return <section className="pane"><p className="dim">Reading your wallet on PulseChain and Base…</p></section>;
  return (
    <div className="two">
      <section className="pane">
        <div className="split-h !pb-0">
          <h2>Tokens</h2>
          <Fresh at={w.readAt} onRefresh={w.refresh} what="Read" />
        </div>
        {w.failed.length > 0 && <p className="warned">{w.failed.map(chainName).join(" and ")} didn’t answer in full, so something may be missing here.</p>}
        {!w.stakesRead && <p className="warned">The staking contracts didn’t answer, so staked HERO may be missing.</p>}
        {w.holdings.length === 0 ? <p className="dim">None of the tokens this page tracks. <Go href="/start">Learn how to get started</Go></p> : (
          <>
            <WalletRibbon rows={w.holdings} />
            <HoldingsTable rows={w.holdings} />
          </>
        )}
        <Explorers address={w.address} />
      </section>
      <RankCard rows={w.holdings} partial={w.failed.length > 0} />
    </div>
  );
}

function LookUp() {
  const [text, setText] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const [saved, setSaved] = useState(loadSaved);
  const [nick, setNick] = useState("");
  const found = useAddress(active);

  const open = (address: string) => {
    const a = address.trim();
    const ok = isAddress(a);
    setWrong(!ok);
    if (!ok) return;
    setText(a);
    setActive(a);
    setNick(saved[a] ?? "");
  };
  const store = (next: Record<string, string>) => {
    setSaved(next);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch {
      /* private browsing: the list lasts until the tab closes */
    }
  };

  return (
    <section className="pane">
      <h2>Look inside any wallet</h2>
      <p className="dim pb-4">Paste an address to see its HERO, VETS and coins. Nothing gets connected.</p>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); open(text); }}>
        <input className="text-in !w-auto min-w-0 flex-1 basis-72" value={text} onChange={(e) => { setText(e.target.value); setWrong(false); }} placeholder="0x…" aria-label="Wallet address" autoComplete="off" spellCheck={false} aria-invalid={wrong} aria-describedby={wrong ? "addr-wrong" : undefined} />
        <button type="submit" className="act">Look it up</button>
      </form>
      {wrong && <p id="addr-wrong" role="alert" className="warned pt-2">That isn’t a full wallet address. It should start with 0x and have 40 characters after it.</p>}
      {Object.keys(saved).length > 0 && (
        <ul className="rows pt-4">
          {Object.entries(saved).map(([a, name]) => (
            <li key={a}>
              <button type="button" className="min-h-11 text-left" onClick={() => open(a)}>
                <span className="text-[var(--teal)] underline underline-offset-4">{name || "Saved wallet"}</span>
                <small>{shortAddress(a)}</small>
              </button>
              <button type="button" className="grid h-11 w-11 place-items-center text-[var(--dim)] hover:text-[var(--bone)]" aria-label={`Forget ${name || shortAddress(a)}`} onClick={() => store(Object.fromEntries(Object.entries(saved).filter(([k]) => k !== a)))}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {active && (
        <div className="mt-5 border-t border-[var(--hair)] pt-5" aria-live="polite">
          <p className="dim">{saved[active] ? `${saved[active]}, ` : ""}<code>{active}</code></p>
          {found.isLoading ? <p className="pt-3">Reading both networks…</p> : found.isError ? <p className="warned pt-3">Neither network answered. Try again in a minute.</p> : (
            <>
              <p className="say2 num pt-2">{found.worth.known ? usd(found.worth.total) : "No prices right now"} {found.rows.length > 0 && found.worth.known && <span className="aside"><Move value={found.worth.changePct} /> <span className="dim">today</span></span>}</p>
              {found.failed.length > 0 && <p className="warned">{found.failed.map(chainName).join(" and ")} didn’t answer in full, so something may be missing here.</p>}
              {found.rows.length > 0 ? <><WalletRibbon rows={found.rows} /><HoldingsTable rows={found.rows} /></> : found.failed.length === 0 && <p className="dim">None of the tokens this page tracks.</p>}
              <p className="hint pt-3">Staked tokens and pool positions aren’t included here.</p>
              <form className="flex flex-wrap gap-2 pt-4" onSubmit={(e) => { e.preventDefault(); store({ ...saved, [active]: nick.trim().slice(0, 40) }); }}>
                <input className="text-in !w-auto min-w-0 flex-1 basis-52" value={nick} maxLength={40} onChange={(e) => setNick(e.target.value)} placeholder="Give it a name" aria-label="Name for this wallet" />
                <button type="submit" className="act ghost">{active in saved ? "Rename" : "Save this wallet"}</button>
              </form>
              <Explorers address={active} />
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default function Portfolio() {
  const { connected, loading, worth } = useWallet();
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Portfolio</h1>
          <p>{connected && !loading && worth.known ? `${usd(worth.total)} across PulseChain and Base` : "HERO, VETS and coins on PulseChain and Base."}</p>
        </div>
      </header>
      <Mine />
      <LookUp />
    </div>
  );
}
