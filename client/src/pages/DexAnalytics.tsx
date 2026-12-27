/** Every HERO and VETS pool on both networks. Sort it, filter it, open the chart. */
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { pct, usd } from "@/mission/format";
import { chainName } from "@/mission/Holdings";
import { usePoolRows, yearOfFees, type PoolRow } from "@/mission/pools";
import { Choice, Fresh, Move, Out } from "@/mission/ui";

const COLUMNS = {
  liquidity: { label: "In the pool", of: (r: PoolRow) => r.liquidity },
  volume: { label: "Traded in 24 hours", of: (r: PoolRow) => r.volume },
  fees: { label: "Fees, a year at this pace", of: (r: PoolRow) => yearOfFees(r.volume, r.liquidity) ?? -1 },
  change: { label: "Price today", of: (r: PoolRow) => r.change ?? 0 },
} as const;
type Column = keyof typeof COLUMNS;

export default function DexAnalytics() {
  const { rows, missing, loading, busy, at, refresh } = usePoolRows();
  const [net, setNet] = useState<"all" | "369" | "8453">("all");
  const [by, setBy] = useState<Column>("liquidity");
  const [down, setDown] = useState(true);

  const shown = rows.filter((r) => net === "all" || String(r.chainId) === net).sort((a, b) => (COLUMNS[by].of(b) - COLUMNS[by].of(a)) * (down ? 1 : -1));
  const sum = (of: (r: PoolRow) => number) => shown.reduce((s, r) => s + of(r), 0);
  const deepest = [...shown].sort((a, b) => b.liquidity - a.liquidity)[0];
  const sort = (c: Column) => {
    setDown(c === by ? !down : true);
    setBy(c);
  };

  return (
    <div className="mcp">
      <header>
        <div>
          <h1>DEX analytics</h1>
          <p>Where HERO and VETS trade, how deep each pool is, and how busy it was today.</p>
        </div>
        <Fresh at={at} onRefresh={refresh} busy={busy} what="Read" />
      </header>
      {loading ? <section className="pane"><p className="dim">Reading the pools…</p></section> : rows.length === 0 ? (
        <section className="pane empty">
          <h2>The price feed isn’t answering</h2>
          <p>No pool figures came back for either network. Your tokens aren’t affected.</p>
          <button type="button" className="act" onClick={refresh}>Try again</button>
        </section>
      ) : (
        <>
          <div className="kpis">
            <section className="pane kpi"><span className="dim">In all pools</span><b className="num">{usd(sum((r) => r.liquidity))}</b><span className="dim">{shown.length} pools</span></section>
            <section className="pane kpi"><span className="dim">Traded in 24 hours</span><b className="num">{usd(sum((r) => r.volume))}</b><span className="dim">{sum((r) => r.liquidity) > 0 ? `${pct((sum((r) => r.volume) / sum((r) => r.liquidity)) * 100)} of what’s in the pools` : ""}</span></section>
            {deepest && <section className="pane kpi"><span className="dim">Deepest pool</span><b>{deepest.name}</b><span className="dim">{usd(deepest.liquidity)} on {deepest.dex}</span></section>}
          </div>
          <section className="pane">
            <div className="split-h">
              <h2>Pools</h2>
              <Choice label="Network" value={net} onChange={setNet} options={[["all", "Both"], ["369", "PulseChain"], ["8453", "Base"]]} />
            </div>
            {missing.length > 0 && <p className="warned">Nothing came back for {missing.map(chainName).join(" and ")}, so those pools are missing.</p>}
            <table>
              <thead>
                <tr>
                  <th scope="col">Pool</th>
                  {(Object.keys(COLUMNS) as Column[]).map((c) => (
                    <th key={c} scope="col" className={c === "fees" || c === "change" ? "hide" : undefined} aria-sort={by === c ? (down ? "descending" : "ascending") : undefined}>
                      <button type="button" className="sort" onClick={() => sort(c)}>
                        {COLUMNS[c].label}
                        {by === c && (down ? <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const fees = yearOfFees(r.volume, r.liquidity);
                  return (
                    <tr key={r.address}>
                      <td><Out href={r.url}>{r.name}</Out><small>{r.dex}, {chainName(r.chainId)}</small></td>
                      <td>{usd(r.liquidity)}</td>
                      <td>{usd(r.volume)}</td>
                      <td className="hide">{fees === null ? "Empty" : pct(fees * 100)}</td>
                      <td className="hide"><Move value={r.change} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="hint pt-3">Figures come from DexScreener. A pool with little in it moves a lot on small trades. Fees assume 0.3% a trade and that every day looks like the last 24 hours.</p>
          </section>
        </>
      )}
    </div>
  );
}
