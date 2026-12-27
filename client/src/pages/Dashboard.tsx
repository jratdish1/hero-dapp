/** Dashboard: what you hold, what the market is doing, and what a trade would really cost. Real data only. */
import { useMemo } from "react";
import { Link } from "wouter";
import { Go } from "@/mission/Go";
import { useNetwork } from "@/contexts/NetworkContext";
import { WalletButton } from "@/components/WalletButton";
import TreasuryDisplay from "@/components/TreasuryDisplay";
import { HERO_INCIDENT_MAINTENANCE } from "@/lib/incident-flags";
import { gradeImpact, NATIVE, POOL_FEE, quoteSwap, type Pool } from "@/mission/amm";
import { pct, qty, usd, whole } from "@/mission/format";
import { usePools, usePriceBook, useVolumes, type Price } from "@/mission/market";
import { Fresh, Move, Spark, Token } from "@/mission/ui";
import { useWallet } from "@/mission/wallet";
import { chainName, HoldingsTable, WalletRibbon } from "@/mission/Holdings";

function PriceCard({ symbol, price, per, unit }: { symbol: string; price?: Price; per: number; unit: string }) {
  return (
    <section className="pane kpi">
      <span>{symbol} price</span>
      <b className="num">{price ? usd(price.usd * per) : "Not available"}</b>
      <span className="flex flex-wrap gap-x-2.5">
        <span className="dim">{unit}</span>
        {price && <span><Move value={price.change} /> <span className="dim">today</span></span>}
      </span>
      {price?.trail && <Spark points={price.trail} label={`${symbol} price a day ago, six hours ago, an hour ago and now`} />}
    </section>
  );
}

/** What $100 of the network's own coin buys right now, from the pools themselves. */
function ImpactCard({ pools, native }: { pools?: Pool[]; native?: Price }) {
  const { chainId } = useNetwork();
  const q = pools?.length && native ? quoteSwap(pools, NATIVE[chainId], "HERO", 100 / native.usd) : null;
  const g = q && gradeImpact(q.impact);
  return (
    <section className="pane kpi">
      <span>Price impact of a $100 buy</span>
      <b className="num" data-tone={g?.tone}>{q && g ? `${g.label}, ${pct(q.impact * 100)}` : "Not available"}</b>
      <span className="dim">HERO pools are small. Trade in small bites.</span>
    </section>
  );
}

function PoolTable({ pools, loading, failed }: { pools?: Pool[]; loading: boolean; failed: boolean }) {
  const { chainId } = useNetwork();
  const { book } = usePriceBook();
  const volumes = useVolumes();
  if (loading) return <p className="dim">Reading the pools…</p>;
  if (failed || !pools?.length) return <p className="dim">The {chainName(chainId)} pools didn’t answer. They’ll be tried again in 30 seconds.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Pool</th>
          <th scope="col">In the pool</th>
          <th scope="col">24h volume</th>
          <th scope="col" className="hide">Fees per year</th>
        </tr>
      </thead>
      <tbody>
        {pools.map((p) => {
          const side = book[`${chainId}:${p.b}`]?.usd;
          const tvl = side ? p.reserveB * side * 2 : undefined;
          const vol = volumes[p.address.toLowerCase()];
          return (
            <tr key={p.id}>
              <td><Token symbol={p.a} name={`${p.a} / ${p.b}`} sub={p.dex} /></td>
              <td>{tvl === undefined ? "No price" : usd(tvl)}</td>
              <td>{vol === undefined ? "No data" : usd(vol)}</td>
              <td className="hide">{tvl && vol !== undefined ? pct(((vol * POOL_FEE[chainId] * 365) / tvl) * 100) : "No data"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function MyWallet() {
  const w = useWallet();
  if (!w.connected) {
    return (
      <section className="pane key empty">
        <h2 className="!text-5xl">See everything you hold in one place</h2>
        <p>Connect a wallet to see your HERO, VETS and coins on PulseChain and Base, with one total in dollars. Connecting only lets this page read your address. It can’t move anything.</p>
        <WalletButton />
        <Go href="/start">Never had a wallet? Start here</Go>
      </section>
    );
  }
  if (w.loading) return <section className="pane"><p className="dim">Reading your wallet on PulseChain and Base…</p></section>;
  const { worth, holdings, stakes } = w;
  const owed = stakes.reduce((s, x) => s + x.dai, 0);
  return (
    <section className="pane">
      <div className="split-h !pb-0">
        <span className="dim">Everything you hold</span>
        <Fresh at={w.readAt} onRefresh={w.refresh} what="Read" />
      </div>
      <div className="total num">{worth.known ? usd(worth.total) : "No prices"}</div>
      {holdings.length > 0 && worth.known && (
        <p>
          <Move value={worth.changePct} /> <span className="dim">today, {worth.changeUsd < 0 ? "down" : "up"} {usd(Math.abs(worth.changeUsd))}</span>
        </p>
      )}
      {w.failed.length > 0 && <p className="warned pt-2">{w.failed.map(chainName).join(" and ")} didn’t answer in full, so something may be missing from this total.</p>}
      {!w.stakesRead && <p className="warned pt-2">The staking contracts didn’t answer, so staked HERO may be missing.</p>}
      {!worth.known && <p className="warned pt-2">Your tokens are still there. The price feed isn’t answering, so there’s no dollar total right now.</p>}
      {worth.known && worth.unpriced.length > 0 && <p className="hint pt-2">Not counted, because there’s no price for it right now: {worth.unpriced.map((r) => `${qty(r.amount)} ${r.symbol}`).join(", ")}.</p>}
      {holdings.length > 0 ? (
        <>
          <WalletRibbon rows={holdings} />
          <HoldingsTable rows={holdings} />
        </>
      ) : (
        <p className="pt-3">This wallet holds none of the tokens this page tracks. <Go href="/start">Learn how to get started</Go></p>
      )}
      {owed > 0 && (
        <p className="pt-4">
          The staking contracts show {usd(owed)} in DAI owed to you. They can only pay what’s been funded. <Link href="/stake/dai">Go to staking</Link>
        </p>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { chainId, isPulseChain } = useNetwork();
  const prices = usePriceBook();
  const pools = usePools(chainId);
  const { book, market } = prices;
  const native = book[`${chainId}:${NATIVE[chainId]}`];
  const second = isPulseChain ? { symbol: "VETS", price: book["369:VETS"], per: 1000, unit: "per 1,000 VETS" } : { symbol: "ETH", price: book["8453:ETH"], per: 1, unit: "per ETH" };
  const flow = useMemo(() => {
    const t = market?.heroPrice?.txns24h;
    return t ? { ...t, volume: market?.heroPrice?.volume24h ?? 0 } : null;
  }, [market]);

  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Dashboard</h1>
          <p>{prices.isError ? "The price feed isn’t answering right now, so dollar values may be missing." : "Your wallet and the HERO market, side by side."}</p>
        </div>
        <Fresh at={prices.updatedAt} onRefresh={() => { prices.refetch(); void pools.refetch(); }} busy={prices.isLoading} what="Prices updated" />
      </header>
      <div className="two">
        <div className="stack">
          <MyWallet />
          <section className="pane">
            <h2>Where HERO trades on {chainName(chainId)}</h2>
            <PoolTable pools={pools.data} loading={pools.isLoading} failed={pools.isError} />
            <p className="hint pt-4">“Fees per year” is what the last 24 hours of trading would pay the pool’s owners if every day looked the same. It won’t.</p>
          </section>
        </div>
        <div className="stack">
          <div className="kpis">
            <PriceCard symbol="HERO" price={book[`${chainId}:HERO`]} per={1e6} unit="per million HERO" />
            <PriceCard {...second} />
            <ImpactCard pools={pools.data} native={native} />
            {isPulseChain && flow && (
              <section className="pane kpi">
                <span>HERO trades today</span>
                <b className="num">{whole(flow.buys + flow.sells)}</b>
                <span className="dim">{flow.buys} buys and {flow.sells} sells, {usd(flow.volume)} in the biggest pool</span>
              </section>
            )}
          </div>
          <section className="pane key">
            <h2>{HERO_INCIDENT_MAINTENANCE ? "Worth doing today" : "Trade HERO"}</h2>
            <p className="dim">{HERO_INCIDENT_MAINTENANCE ? "Trading is paused, so it’s a good time to see which contracts can still spend your tokens." : "See what a swap really costs before you sign anything."}</p>
            <Link href={HERO_INCIDENT_MAINTENANCE ? "/approvals" : "/swap"} className="act big mt-4">{HERO_INCIDENT_MAINTENANCE ? "Check my approvals" : "Open Swap"}</Link>
          </section>
          <TreasuryDisplay />
        </div>
      </div>
    </div>
  );
}
