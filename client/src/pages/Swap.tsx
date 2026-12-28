/** Swap: see the real cost of buying HERO, then finish on the exchange. */
import { ExternalLink } from "lucide-react";
import HeroSwapWidget, { buildDEXLinks } from "@/components/HeroSwapWidget";
import { useNetwork } from "@/contexts/NetworkContext";
import { getHeroAddress } from "@/lib/config";
import { gradeImpact, NATIVE, quoteSwap } from "@/mission/amm";
import { pct, usd } from "@/mission/format";
import { usePools, usePriceBook } from "@/mission/market";
import { Fresh, Meter } from "@/mission/ui";

const SIZES = [25, 100, 400] as const;

function SizeMatters() {
  const { chainId } = useNetwork();
  const pools = usePools(chainId);
  const { book } = usePriceBook();
  const native = NATIVE[chainId];
  const nativeUsd = book[`${chainId}:${native}`]?.usd;
  const heroUsd = book[`${chainId}:HERO`]?.usd;
  const rows = nativeUsd && heroUsd && pools.data ? SIZES.flatMap((dollars) => {
    const q = quoteSwap(pools.data, native, "HERO", dollars / nativeUsd);
    return q ? [{ dollars, back: q.amountOut * heroUsd, impact: q.impact }] : [];
  }) : [];
  return (
    <section className="pane">
      <h2>Why size matters here</h2>
      <p className="dim">The same buy of HERO, at three sizes. Smaller buys keep more of your money.</p>
      {rows.length === 0 ? (
        <p className="dim pt-4">{pools.isLoading ? "Reading the pools…" : "The pools or the price feed didn’t answer, so there’s nothing honest to show here yet."}</p>
      ) : (
        <div className="cmp">
          {rows.map((r) => (
            <div key={r.dollars}>
              <span>
                <b>${r.dollars}</b>
                <span className="num">you get {usd(r.back)} of HERO, {pct(r.impact * 100)} impact</span>
              </span>
              <Meter percent={(r.back / r.dollars) * 100} tone={gradeImpact(r.impact).tone} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function OtherWays() {
  const { isBase } = useNetwork();
  const dex = buildDEXLinks();
  const hero = getHeroAddress(369) ?? "";
  const list: { name: string; url: string; desc: string }[] = isBase
    ? Object.values(dex.base)
    : [
        ...Object.values(dex.pulsechain),
        { name: "SquirrelSwap", url: `https://app.squirrelswap.pro/#/widget?modes=swap,limit,dca&tokenOut=${hero}`, desc: "Swaps, limit orders and repeat buys" },
      ];
  return (
    <section className="pane">
      <h2>Other places to trade HERO</h2>
      <ul className="rows">
        {[...list, { name: "Liberty Swap", url: "https://libertyswap.finance/", desc: "Moves USDC between PulseChain and Base" }].map((d) => (
          <li key={d.name}>
            <span>{d.name}<small>{d.desc}</small></span>
            <a href={d.url} target="_blank" rel="noopener noreferrer" className="act ghost">Open <ExternalLink className="h-4 w-4" aria-hidden="true" /></a>
          </li>
        ))}
      </ul>
      <p className="hint pt-4">These are independent sites. HERO doesn’t run them and can’t undo a trade made on them.</p>
    </section>
  );
}

export default function Swap() {
  const { chainId } = useNetwork();
  const pools = usePools(chainId);
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Swap</h1>
          <p>See what it really costs before you sign.</p>
        </div>
        <Fresh at={pools.dataUpdatedAt || undefined} onRefresh={() => void pools.refetch()} busy={pools.isFetching} what="Pools read" />
      </header>
      <div className="two even">
        <HeroSwapWidget />
        <div className="stack">
          <SizeMatters />
          <OtherWays />
        </div>
      </div>
    </div>
  );
}
