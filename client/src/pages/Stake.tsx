/** Pool staking: the pools HERO trades in, what they earned lately, and what can go wrong. Read-only, with links out to the farms. */
import { useState } from "react";
import { useAccount } from "wagmi";
import { FARM_POOLS_PLS } from "@shared/tokens";
import { useNetwork } from "@/contexts/NetworkContext";
import type { SupportedChainId } from "@/lib/config";
import { pct, qty, usd } from "@/mission/format";
import { Go } from "@/mission/Go";
import { chainName } from "@/mission/Holdings";
import { stakeValue, usePoolStakes } from "@/mission/lp";
import { usePriceBook } from "@/mission/market";
import { chartUrl, priceGap, usePoolRows, yearOfFees } from "@/mission/pools";
import { Fresh, Out } from "@/mission/ui";

const FARMS = new Map(FARM_POOLS_PLS.map((f) => [f.lpToken.toLowerCase(), { name: f.farmName, url: f.farmUrl }]));

function Pools({ chainId }: { chainId: SupportedChainId }) {
  const { rows, missing, loading, busy, at, refresh } = usePoolRows();
  const here = rows.filter((r) => r.chainId === chainId);
  // Pools a partner farm pays extra on come first.
  const shown = [...here.filter((r) => FARMS.has(r.address.toLowerCase())), ...here.filter((r) => !FARMS.has(r.address.toLowerCase()))].slice(0, 8);
  return (
    <section className="pane">
      <div className="split-h">
        <h2>Pools on {chainName(chainId)}</h2>
        <Fresh at={at} onRefresh={refresh} busy={busy} what="Read" />
      </div>
      {loading ? <p className="dim">Reading the pools…</p> : missing.includes(chainId) ? <p className="warned">The price feed didn’t send any pools for {chainName(chainId)}. Try again in a minute.</p> : (
        <>
          <table>
            <thead>
              <tr>
                <th scope="col">Pool</th>
                <th scope="col">In the pool</th>
                <th scope="col" className="hide">Traded in 24 hours</th>
                <th scope="col">Fees, a year at this pace</th>
                <th scope="col">Open</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const farm = FARMS.get(r.address.toLowerCase());
                const fees = yearOfFees(r.volume, r.liquidity);
                return (
                  <tr key={r.address}>
                    <td><b>{r.name}</b><small>{r.dex}{farm ? `, extra rewards at ${farm.name}` : ""}</small></td>
                    <td>{usd(r.liquidity)}</td>
                    <td className="hide">{usd(r.volume)}</td>
                    <td>{fees === null ? "Empty" : pct(fees * 100)}</td>
                    <td><Out href={farm?.url ?? chartUrl(chainId, r.address)}>{farm ? farm.name : "Chart"}</Out></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="hint pt-3">Fees are worked out from the last 24 hours at 0.3% a trade, as if every day of the year traded the same. Real days won’t. Farms pay their own tokens on top, and their sites show today’s rate.</p>
        </>
      )}
    </section>
  );
}

function PriceGap() {
  const [move, setMove] = useState(100);
  const gap = priceGap(1 + move / 100);
  return (
    <section className="pane">
      <h2>What if the price moves?</h2>
      <p className="dim">A pool keeps rebalancing your two tokens. When one runs or sinks against the other, you end up behind someone who just held both. Traders call it impermanent loss.</p>
      <label htmlFor="gap" className="block pt-4 font-semibold">HERO goes {move >= 0 ? "up" : "down"} {Math.abs(move)}% against the other token</label>
      <input id="gap" type="range" min={-90} max={500} step={5} value={move} onChange={(e) => setMove(Number(e.target.value))} />
      <p className="say2" aria-live="polite">{Math.abs(gap) < 0.0005 ? "No difference." : `You’d have ${pct(Math.abs(gap) * 100)} less than if you’d just held.`}</p>
      <p className="hint pt-2">Before fees and farm rewards. Those have to beat this number for the pool to be worth it.</p>
    </section>
  );
}

function Mine({ chainId }: { chainId: SupportedChainId }) {
  const { address } = useAccount();
  const { book } = usePriceBook();
  const { data, isLoading, isError } = usePoolStakes(chainId, address);
  if (!address) return null;
  return (
    <section className="pane">
      <h2>Your pool tokens</h2>
      {isLoading ? <p className="dim">Looking in your wallet…</p> : isError || !data ? <p className="warned">{chainName(chainId)} didn’t answer. Try again in a minute.</p> : (
        <>
          {data.found.length === 0 ? <p>None loose in this wallet.</p> : (
            <ul className="rows">
              {data.found.map((s) => {
                const value = stakeValue(s, book);
                return (
                  <li key={s.pool.id}>
                    <span><b>{s.pool.a} / {s.pool.b}</b><small>{qty(s.amountA)} {s.pool.a} and {qty(s.amountB)} {s.pool.b}, {s.share < 0.0001 ? "under 0.01%" : pct(s.share * 100, 2)} of the {s.pool.dex} pool</small></span>
                    <b className="num">{value === null ? "No price" : usd(value)}</b>
                  </li>
                );
              })}
            </ul>
          )}
          {data.unread > 0 && <p className="warned pt-3">{data.unread === 1 ? "One pool" : `${data.unread} pools`} didn’t answer, so something may be missing.</p>}
          <p className="hint pt-3">This checks the main HERO and VETS pools. Tokens you’ve already put into a farm show on that farm’s site.</p>
        </>
      )}
    </section>
  );
}

export function PoolPage({ chainId }: { chainId: SupportedChainId }) {
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Pool staking</h1>
          <p>Add HERO and a second token to a pool, earn a cut of every trade, then stake the pool token at a farm for more.</p>
        </div>
        <Go href="/bootcamp" className="act ghost">Learn it step by step</Go>
      </header>
      <Pools chainId={chainId} />
      <div className="two even">
        <div className="stack">
          <PriceGap />
          <section className="pane">
            <h2>Before you use a farm</h2>
            <ul className="rows">
              <li><span>Farms are run by other teams<small>HERO doesn’t control Emit Farm, RhinoFi or TruFarms, and can’t get tokens back from them.</small></span></li>
              <li><span>Check the address in your wallet<small>Type it or use the links here. Copycat farm sites are common.</small></span></li>
              <li><span>Start small<small>Put in a little, take it out again, then decide.</small></span></li>
            </ul>
          </section>
        </div>
        <div className="stack">
          <Mine chainId={chainId} />
          <section className="pane key">
            <h2>Rather keep it simple?</h2>
            <p className="pb-4">Stake HERO on its own and get paid in DAI. One token, no price gap.</p>
            <Go href="/stake/dai" className="act">Stake HERO</Go>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function Stake() {
  const { chainId } = useNetwork();
  return <PoolPage chainId={chainId === 8453 ? 8453 : 369} />;
}
