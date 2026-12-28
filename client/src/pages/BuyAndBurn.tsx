/** Burn tracker: HERO that can never come back, read from PulseChain. */
import { useBuyAndBurn } from "@/hooks/usePrices";
import { getExplorerTokenUrl } from "@/lib/external-links";
import { getHeroAddress } from "@/lib/config";
import { pct, qty, usd, whole } from "@/mission/format";
import { Go } from "@/mission/Go";
import { Fresh, Meter, Out } from "@/mission/ui";

const BURN = "0x000000000000000000000000000000000000dEaD";

export default function BuyAndBurn() {
  const { data, isLoading, isFetching, refetch } = useBuyAndBurn();
  // The server answers with zeros when it can't reach PulseChain. HERO has been burned, so zero means unread.
  const read = data && data.totalBurned > 0 ? data : null;
  const price = Number(read?.heroPrice ?? 0);
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Burn tracker</h1>
          <p>HERO on PulseChain sent to an address nobody holds the key to.</p>
        </div>
        <Fresh at={read?.lastUpdated} onRefresh={() => void refetch()} busy={isFetching} what="Read" />
      </header>
      {isLoading ? <section className="pane"><p className="dim">Reading the burn address…</p></section> : !read ? (
        <section className="pane empty">
          <h2>PulseChain didn’t answer</h2>
          <p>We couldn’t read the burn address just now, so there’s no number to show. You can look at it directly on PulseScan.</p>
          <p className="flex flex-wrap gap-2">
            <button type="button" className="act" onClick={() => void refetch()}>Try again</button>
            <Out className="act ghost" href={`${getExplorerTokenUrl(369, getHeroAddress(369)!)}?a=${BURN}`}>Open PulseScan</Out>
          </p>
        </section>
      ) : (
        <>
          <section className="pane key">
            <span className="dim">Gone for good</span>
            <p className="total num">{whole(read.totalBurned)}</p>
            <p>HERO burned. That’s {pct(read.burnPercentage, 2)} of all the HERO ever made{price > 0 ? `, worth ${usd(read.totalBurnedUsd)} at today’s price` : ""}.</p>
            <Meter className="mt-5 !h-7" tone="gold" percent={read.burnPercentage} label={`${pct(read.burnPercentage, 2)} of the supply is burned`} />
            <p className="hint pt-2">The whole bar is the original {qty(read.totalSupply)}.</p>
          </section>
          <div className="two even">
            <section className="pane">
              <h2>What’s left</h2>
              <dl className="facts !py-0">
                <div><dt>Made at launch</dt><dd>{whole(read.totalSupply)}</dd></div>
                <div><dt>Burned</dt><dd>{whole(read.totalBurned)}</dd></div>
                <div><dt>Still out there</dt><dd>{whole(read.circulatingSupply)}</dd></div>
              </dl>
              <p className="hint pt-3">“Still out there” includes HERO in pools, contracts and wallets. <Go href="/tokenomics">See where it all sits</Go></p>
            </section>
            <section className="pane">
              <h2>How HERO gets burned</h2>
              <p>HERO’s own fee on PulseChain trades is split a few ways, and one part buys HERO from the market to burn it. More trading means more burned. A smaller supply doesn’t guarantee a higher price.</p>
              <p className="pt-4"><Out className="act ghost" href={`${getExplorerTokenUrl(369, getHeroAddress(369)!)}?a=${BURN}`}>Check it on PulseScan</Out></p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
