/** Limit orders, placed through SquirrelSwap's own order form. PulseChain only. */
import { useNetwork } from "@/contexts/NetworkContext";
import { getHeroAddress } from "@/lib/config";
import { Go } from "@/mission/Go";
import { Out } from "@/mission/ui";

const APP = "https://app.squirrelswap.pro";
const FORM = `${APP}/#/widget?${new URLSearchParams({
  modes: "limit", accentColor: "e2b53c", bgColor: "transparent", cardColor: "111318", borderColor: "2a2d35", textColor: "f4f1e8", tokenOut: getHeroAddress(369)!,
})}`;

export default function LimitOrders() {
  const { isPulseChain, switchNetwork, isSwitching, networkSwitchError } = useNetwork();
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Limit orders</h1>
          <p>Name your price. If the market gets there, SquirrelSwap’s keepers fill the order for you.</p>
        </div>
        <Out href={`${APP}/#/?mode=limit`} className="act ghost">Open it on SquirrelSwap</Out>
      </header>
      {!isPulseChain ? (
        <section className="pane key empty">
          <h2 className="!text-5xl">Limit orders are PulseChain only</h2>
          <p>SquirrelSwap, the exchange that runs them, doesn’t cover Base. Switch networks to place one, or buy at today’s price on Base instead.</p>
          <p className="flex flex-wrap gap-2">
            <button type="button" className="act" disabled={isSwitching} onClick={() => void switchNetwork(369)}>{isSwitching ? "Check your wallet…" : "Switch to PulseChain"}</button>
            <Go href="/swap" className="act ghost">Buy on Base</Go>
          </p>
          {networkSwitchError && <p role="alert" className="warned">{networkSwitchError}</p>}
        </section>
      ) : (
        <div className="two">
          <section className="pane key !p-2">
            <iframe src={FORM} width="100%" height="700" className="block w-full rounded border-0" allow="clipboard-write" referrerPolicy="strict-origin-when-cross-origin" title="SquirrelSwap limit order form" />
          </section>
          <div className="stack">
            <section className="pane">
              <h2>How it works</h2>
              <ol className="rows">
                <li><span>Pick the pair and your price<small>A buy goes below today’s price. A sell goes above it.</small></span></li>
                <li><span>Approve and place it in your wallet<small>Read what the wallet shows you before you confirm. You’re dealing with SquirrelSwap’s contract, not HERO’s.</small></span></li>
                <li><span>Wait, or cancel<small>Orders can sit for a long time or never fill. Cancel on SquirrelSwap whenever you like.</small></span></li>
              </ol>
            </section>
            <section className="pane">
              <h2>Good to know</h2>
              <p>HERO’s own trading fee still applies when the order fills, so aim your price with that in mind. The form is SquirrelSwap’s, and so is the support for it.</p>
              <p className="pt-3"><Out href={`${APP}/#/docs`}>SquirrelSwap’s guide</Out></p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
