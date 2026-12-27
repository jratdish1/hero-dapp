/**
 * HeroSwapWidget: see what buying HERO costs, review it, then finish on the DEX.
 *
 * The estimate comes from live pool reserves (mission/amm.ts). Nothing here
 * signs, approves or sends a transaction. A review lasts two minutes, is tied
 * to one network, and must be confirmed before the DEX link appears.
 */
import { useEffect, useState } from "react";
import { useAccount, useChainId } from "wagmi";
import { ExternalLink } from "lucide-react";
import { useNetwork } from "@/contexts/NetworkContext";
import { getHeroAddress } from "@/lib/config";
import {
  describeHeroSwapIntent,
  expectedWalletChainId,
  getIntentHandoffStatus,
  parseHeroSwapIntent,
  walletChainIdForIntentHandoff,
  type HeroSwapIntent,
} from "@/lib/swap-intent";
import { gradeImpact, NATIVE, quoteSwap } from "@/mission/amm";
import { floorAmount, groupDigits, pct, plainAmount, qty, shortAddress, toNumber, usd } from "@/mission/format";
import { usePools, usePriceBook, useSellFee } from "@/mission/market";
import { Meter } from "@/mission/ui";
import { looseAmount, useWallet } from "@/mission/wallet";
import { WalletButton } from "./WalletButton";

// ─── DEX Links (dynamic based on shared config) ─────────────────────────

export function buildDEXLinks() {
  const heroBase = getHeroAddress(8453);
  const heroPulse = getHeroAddress(369);

  return {
    base: {
      aerodrome: {
        name: "Aerodrome",
        url: `https://aerodrome.finance/swap?from=eth&to=${heroBase ?? ""}`,
        desc: "The biggest HERO pool on Base",
      },
      uniswap: {
        name: "Uniswap",
        url: `https://app.uniswap.org/swap?outputCurrency=${heroBase ?? ""}&chain=base`,
        desc: "The second HERO pool on Base",
      },
      jumper: {
        name: "Jumper (Li.Fi)",
        url: `https://jumper.exchange/?fromChain=8453&fromToken=0x0000000000000000000000000000000000000000&toChain=8453&toToken=${heroBase ?? ""}`,
        desc: "Buys from another network",
      },
    },
    pulsechain: {
      pulsex: {
        name: "PulseX",
        url: `https://app.pulsex.com/swap?outputCurrency=${heroPulse ?? ""}`,
        desc: "Where HERO’s PulseChain pools live",
      },
      switch: {
        name: "Switch.win",
        url: `https://switch.win/?network=pulsechain&to=${heroPulse ?? ""}`,
        desc: "Compares PulseChain exchanges",
      },
    },
  };
}

export default function HeroSwapWidget() {
  const chainId = useChainId();
  const { isConnected, chainId: connectorChainId } = useAccount();
  const { isBase, isUnsupportedChain, switchNetwork } = useNetwork();
  // useChainId() stays on the last configured chain when the wallet moves to
  // a network outside the wagmi config. Handoff must use the connector chain.
  const intentWalletChainId = walletChainIdForIntentHandoff(
    isConnected,
    chainId,
    isUnsupportedChain,
    connectorChainId,
  );
  const [activeChain, setActiveChain] = useState<"base" | "pulsechain">(isBase ? "base" : "pulsechain");
  const [amount, setAmount] = useState("");
  const [intentText, setIntentText] = useState("");
  const [intentReview, setIntentReview] = useState<HeroSwapIntent | null>(null);
  const [intentConfirmed, setIntentConfirmed] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);

  // The network switch in the top bar is the one source of truth. NetworkContext
  // already follows the wallet when one is connected.
  useEffect(() => {
    setActiveChain(isBase ? "base" : "pulsechain");
  }, [isBase]);

  // A chain change invalidates and removes the old review so route labels can never
  // describe a different chain from the intent that was reviewed.
  useEffect(() => {
    if (!intentReview || activeChain === intentReview.chain) return;
    setIntentReview(null);
    setIntentConfirmed(false);
    setIntentError("Chain changed after review. Review the intent again before continuing.");
  }, [activeChain, intentReview]);

  const targetChainId = activeChain === "base" ? 8453 : 369;
  const native = NATIVE[targetChainId];
  const pools = usePools(targetChainId);
  const { book } = usePriceBook();
  const sellFee = useSellFee(targetChainId).data;
  // HERO only charges trades in the pools its owner has listed, so name those and no others.
  const charged = Array.from(new Set((pools.data ?? []).filter((p) => p.heroFee).map((p) => p.dex)));
  const wallet = useWallet();
  const typed = toNumber(amount);
  const quote = pools.data ? quoteSwap(pools.data, native, "HERO", typed) : null;
  const nativeUsd = book[`${targetChainId}:${native}`]?.usd;
  const heroUsd = book[`${targetChainId}:HERO`]?.usd;
  const balance = looseAmount(wallet, targetChainId, native);
  const held = balance ?? 0;
  const tooMuch = wallet.connected && !wallet.loading && balance !== null && typed > held;

  const links = buildDEXLinks();
  // Hand off to the exchange whose pool gave the best estimate.
  const primaryIntentDex = activeChain === "pulsechain" ? links.pulsechain.pulsex : quote?.route[0]?.dex === "Uniswap" ? links.base.uniswap : links.base.aerodrome;
  const heroAddress = getHeroAddress(targetChainId) ?? "";
  const intentReviewMatchesChain = intentReview?.chain === activeChain;

  const resetIntentReview = () => {
    setIntentReview(null);
    setIntentConfirmed(false);
    setIntentError(null);
  };


  const handoffBlockMessage = (status: ReturnType<typeof getIntentHandoffStatus>) => {
    if (status === "expired") return "Intent review expired. Review it again before continuing.";
    if (status === "chain-changed") return "Chain changed after review. Review the intent again before continuing.";
    if (status === "wallet-chain-mismatch") {
      return "Connected wallet is on a different chain than this intent. Switch wallet network to match, then review again.";
    }
    return "Explicit confirmation is required before the intent handoff.";
  };

  const handleIntentTextChange = (value: string) => {
    setIntentText(value);
    if (intentReview || intentConfirmed) resetIntentReview();
  };

  const handleAmountChange = (value: string) => {
    setAmount(groupDigits(value));
    if (intentReview || intentConfirmed || intentError) resetIntentReview();
  };

  const handleReviewIntent = (text: string) => {
    const parsed = parseHeroSwapIntent(text, activeChain);
    if ("error" in parsed) {
      setIntentReview(null);
      setIntentConfirmed(false);
      setIntentError(parsed.error);
      return;
    }

    if (
      intentWalletChainId != null
      && intentWalletChainId !== expectedWalletChainId(parsed.chain)
    ) {
      const observedChain = intentWalletChainId > 0 ? intentWalletChainId : "unsupported";
      setIntentReview(null);
      setIntentConfirmed(false);
      setIntentError(
        `Connected wallet chainId ${observedChain} does not match intent chain ${parsed.chain}. Switch network, then review again.`,
      );
      return;
    }

    // Without a wallet the top bar is only a preview, so keep it on the reviewed network.
    if (!isConnected) void switchNetwork(expectedWalletChainId(parsed.chain) as 369 | 8453);
    setActiveChain(parsed.chain);
    setAmount(groupDigits(parsed.amountIn));
    setIntentReview(parsed);
    setIntentConfirmed(false);
    setIntentError(null);
  };

  const handleConfirmIntent = () => {
    if (!intentReview) return;
    const status = getIntentHandoffStatus(intentReview, activeChain, false, Date.now(), intentWalletChainId);
    if (status === "expired") {
      setIntentConfirmed(false);
      setIntentError("Intent review expired. Review it again before continuing.");
      return;
    }
    if (status === "chain-changed" || status === "wallet-chain-mismatch") {
      setIntentReview(null);
      setIntentConfirmed(false);
      setIntentError(handoffBlockMessage(status));
      return;
    }

    setIntentConfirmed(true);
    setIntentError(null);
  };

  const guardIntentHandoff = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!intentReview) {
      event.preventDefault();
      return;
    }
    const status = getIntentHandoffStatus(intentReview, activeChain, intentConfirmed, Date.now(), intentWalletChainId);
    if (status === "ready") return;

    event.preventDefault();
    if (status === "chain-changed" || status === "wallet-chain-mismatch") setIntentReview(null);
    setIntentConfirmed(false);
    setIntentError(handoffBlockMessage(status));
  };

  const grade = quote && gradeImpact(quote.impact);
  const paid = nativeUsd ? typed * nativeUsd : undefined;
  const got = quote && heroUsd ? quote.amountOut * heroUsd : undefined;
  const cost = paid !== undefined && got !== undefined ? Math.max(0, paid - got) : undefined;
  const chainLabel = activeChain === "base" ? "BASE" : "PulseChain";

  return (
    <section className="pane key">
      <h2>Buy HERO</h2>
      <div className="field">
        <div>
          <label htmlFor="swap-pay">You pay</label>
          <span className="lab num">{!wallet.connected ? "No wallet connected" : wallet.loading ? "Reading balance…" : balance === null ? "Balance couldn’t be read" : `Balance ${qty(held)}`}</span>
        </div>
        <div>
          <input id="swap-pay" inputMode="decimal" autoComplete="off" placeholder="0" value={amount} onChange={(e) => handleAmountChange(e.target.value)} />
          <span className="unit">{native}</span>
        </div>
        <span className="lab num">{paid !== undefined && typed > 0 ? usd(paid) : "\u00a0"}</span>
        {wallet.connected && (
          <div className="quick">
            {[25, 50, 75, 100].map((p) => (
              // Max leaves 2% behind, because the network fee is paid in the same coin.
              <button key={p} type="button" disabled={held <= 0} onClick={() => handleAmountChange(floorAmount(held * (p === 100 ? 0.98 : p / 100)))}>
                {p === 100 ? "Max" : `${p}%`}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="field mt-2.5">
        <div>
          <span className="lab">You get, about</span>
        </div>
        <div>
          <output htmlFor="swap-pay" className="num">{quote ? qty(quote.amountOut) : "0"}</output>
          <span className="unit">HERO</span>
        </div>
        <span className="lab num">{got !== undefined ? `Worth ${usd(got)}` : "\u00a0"}</span>
      </div>

      {quote && grade ? (
        <>
          <div className="gauge">
            <b>
              <span>Price impact</span>
              <span data-tone={grade.tone}>{grade.label}, {pct(quote.impact * 100, 2)}</span>
            </b>
            <Meter percent={4 + quote.impact * 480} tone={grade.tone} />
            <p>
              {quote.impact < 0.01 ? "The pool can handle this size." : "This buy pushes the price against you."}
              {cost !== undefined && quote.impact >= 0.01 ? ` Fees included, it costs about ${usd(cost)}.` : ""}
              {quote.impact >= 0.03 ? " Splitting it into smaller buys over time costs less." : ""}
            </p>
          </div>
          <dl className="facts">
            <div><dt>Best pool right now</dt><dd>{quote.route.map((p) => p.dex).filter((d, i, l) => l.indexOf(d) === i).join(", ")}{quote.route.length > 1 ? `, through ${native}` : ""}</dd></div>
            <div><dt>Pool fee</dt><dd>{pct(quote.feeRate * 100, 2)}{paid !== undefined ? `, about ${usd(paid * quote.feeRate)}` : ""}</dd></div>
            <div><dt>HERO’s own fee</dt><dd>{quote.heroFee === null ? "Couldn’t be read" : quote.heroFee === 0 ? "None on this pool" : `${pct(quote.heroFee * 100, 2)}${got !== undefined ? `, about ${usd((got / (1 - quote.heroFee)) * quote.heroFee)}` : ""}`}</dd></div>
          </dl>
          {quote.heroFee === null && <p className="warned pb-4">HERO charges its own fee on trades and it couldn’t be read just now, so you’ll probably get less than this.</p>}
          {sellFee && sellFee.first > 0 && charged.length > 0 && (
            <p className="hint pb-4">
              Selling on {charged.join(" or ")} costs a HERO fee too: {sellFee.first === sellFee.last ? pct(sellFee.first * 100, 0) : `${pct(sellFee.first * 100, 0)} on the day a wallet first gets HERO, falling to ${pct(sellFee.last * 100, 0)} over ${sellFee.days} days`}. Half of these fees goes to the donation wallet.
            </p>
          )}
        </>
      ) : (
        <p className="hint py-4">
          {pools.isError || (pools.data && pools.data.length === 0) ? "The pools aren’t answering, so there’s no estimate right now. You can still check the price on the exchange." : "Enter an amount to see the real cost before you go anywhere."}
        </p>
      )}

      {intentError && (
        <p role="alert" className="note warned mb-3">{intentError}</p>
      )}

      {intentReview && intentReviewMatchesChain ? (
        <div className="note !border-[rgba(226,181,60,.55)]" data-testid="swap-intent-review">
          <p className="say2">{describeHeroSwapIntent({ ...intentReview, amountIn: groupDigits(intentReview.amountIn) })}</p>
          {!intentConfirmed ? (
            <>
              <p className="hint">Next stop is {primaryIntentDex.name}, where you set your slippage and sign. This review is good for two minutes, and nothing has been sent.</p>
              <button type="button" onClick={handleConfirmIntent} className="act big mt-2" data-testid="swap-intent-confirm">
                Looks right
              </button>
              <button type="button" onClick={resetIntentReview} className="act ghost">Change it</button>
            </>
          ) : (
            <>
              <p className="hint">
                {primaryIntentDex.name} opens in a new tab with HERO picked. The amount doesn’t carry over, so type in{" "}
                <b className="text-[var(--bone)]">{groupDigits(intentReview.amountIn)} {intentReview.fromToken}</b> and check it there before you sign.
              </p>
              <a href={primaryIntentDex.url} target="_blank" rel="noopener noreferrer" onClick={guardIntentHandoff} className="act big mt-2" data-testid="swap-intent-handoff">
                Open {primaryIntentDex.name} <ExternalLink className="h-5 w-5" aria-hidden="true" />
              </a>
            </>
          )}
        </div>
      ) : (
        <button
          type="button"
          className="act big"
          disabled={!plainAmount(amount) || tooMuch}
          onClick={() => handleReviewIntent(`swap ${plainAmount(amount)} ${native} to HERO on ${chainLabel}`)}
        >
          {tooMuch ? `Not enough ${native}` : plainAmount(amount) ? "Review this buy" : "Enter an amount"}
        </button>
      )}

      {!wallet.connected && (
        <p className="hint flex flex-wrap items-center gap-3 pt-4">
          Connect a wallet to fill in your balance. <WalletButton />
        </p>
      )}

      <details className="pt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-[var(--teal)] underline underline-offset-4">Type it as a sentence instead</summary>
        <div className="flex flex-wrap gap-2 pt-2">
          <input
            value={intentText}
            onChange={(event) => handleIntentTextChange(event.target.value)}
            placeholder={activeChain === "base" ? "swap 0.01 ETH to HERO on BASE" : "swap 100000 PLS to HERO on PulseChain"}
            aria-label="HERO swap intent"
            className="text-in !w-auto min-w-0 flex-1 basis-64"
          />
          <button type="button" onClick={() => handleReviewIntent(intentText)} className="act ghost">Review intent</button>
        </div>
      </details>
      <p className="hint pt-3">
        Real HERO on {activeChain === "base" ? "Base" : "PulseChain"} is <code>{shortAddress(heroAddress)}</code>. If the exchange shows a different address, stop.
      </p>
    </section>
  );
}
