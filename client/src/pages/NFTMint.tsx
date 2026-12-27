/** Mint a HERO Card. The hook decides whether minting is allowed; while it's paused, nothing here can send a transaction. */
import { useCallback, useEffect, useState } from "react";
import { WalletButton } from "@/components/WalletButton";
import { useLanguage } from "@/contexts/LanguageContext";
import { MINT_PAUSED_DETAIL, MINT_PAUSED_MESSAGE } from "@/lib/securityContainment";
import { MintPhase, useHeroCards } from "@/lib/useHeroCards";
import { ART } from "@/mission/cards";
import { Go } from "@/mission/Go";
import { Meter, Out } from "@/mission/ui";

const PHASE: Record<MintPhase, string> = { [MintPhase.CLOSED]: "Not open yet", [MintPhase.WHITELIST]: "Open to the early list", [MintPhase.PUBLIC]: "Open to everyone" };

function reason(message = ""): string {
  if (message.includes("InsufficientPayment")) return "There isn’t enough in your wallet to cover this.";
  if (message.includes("ExceedsWalletLimit")) return "That would take you past 20 cards, the most one wallet can mint.";
  if (message.includes("ExceedsMaxSupply")) return "The last cards just went.";
  if (message.includes("MintClosed")) return "Minting is closed right now.";
  return message.slice(0, 120) || "The transaction didn’t go through.";
}

export default function NFTMint() {
  const {
    chainName, chainSupported, nativeSymbol,
    totalMinted, maxSupply, remaining, mintPhase, mintPrice, whitelistPrice,
    isConnected, userBalance, userMinted, maxMintable, canMint,
    mintPaused, mint, isMinting, isConfirming, mintSuccess, mintError, mintTxHash, mintTxExplorerUrl, refetchMinted,
  } = useHeroCards();
  const { t } = useLanguage();

  const [quantity, setQuantity] = useState(1);
  const [showSuccess, setShowSuccess] = useState(false);

  // Show success toast when mint confirms
  useEffect(() => {
    if (mintSuccess) {
      setShowSuccess(true);
      refetchMinted();
      const timer = setTimeout(() => setShowSuccess(false), 8000);
      return () => clearTimeout(timer);
    }
  }, [mintSuccess, refetchMinted]);

  const handleMint = useCallback(() => {
    if (mintPaused || !canMint) return;
    mint(quantity);
  }, [mintPaused, canMint, mint, quantity]);

  const currentPrice = mintPhase === MintPhase.WHITELIST ? whitelistPrice : mintPrice;
  const totalCost = (parseFloat(currentPrice) * quantity).toFixed(4);

  const waiting = isMinting ? "Confirm it in your wallet…" : isConfirming ? `Waiting for ${chainName} to confirm…` : null;
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Mint a HERO Card</h1>
          <p>One of 1,500, on Base or PulseChain. You find out which one after the whole set is gone.</p>
        </div>
        <Go href="/nft" className="act ghost">See the artwork</Go>
      </header>
      <div className="two">
        <section className="pane key">
          {mintPaused ? (
            <div data-testid="mint-paused-panel" role="alert" className="stack-s">
              <h2 className="!text-5xl">{t(MINT_PAUSED_MESSAGE)}</h2>
              <p>{t(MINT_PAUSED_DETAIL)}</p>
              <p className="warned">The card contracts on Base and PulseChain are being replaced. Don’t mint, buy or send money to the old ones, on this site or any other.</p>
              <button type="button" data-testid="mint-paused-button" className="act big mt-2" disabled aria-disabled="true">{t(MINT_PAUSED_MESSAGE)}</button>
            </div>
          ) : !isConnected ? (
            <div className="grid justify-items-start gap-4"><h2>Connect to mint</h2><p>We’ll show the price on your network before anything happens.</p><WalletButton /></div>
          ) : !chainSupported ? <p className="say2">Switch your wallet to Base or PulseChain to mint.</p> : (
            <div className="stack-s">
              <h2>How many?</h2>
              <div className="field">
                <div><label htmlFor="mint-n">Cards</label><span className="lab num">You’ve minted {userMinted} of 20</span></div>
                <div><input id="mint-n" type="number" min={1} max={Math.max(1, maxMintable)} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(maxMintable || 1, parseInt(e.target.value) || 1)))} /><span className="unit">HERO Cards</span></div>
              </div>
              <dl className="facts">
                <div><dt>Each</dt><dd>{currentPrice} {nativeSymbol}</dd></div>
                <div><dt>Total, plus the network fee</dt><dd>{totalCost} {nativeSymbol}</dd></div>
                <div><dt>Cards you hold</dt><dd>{userBalance}</dd></div>
              </dl>
              <button type="button" className="act big" onClick={handleMint} disabled={!canMint || isMinting || isConfirming}>
                {waiting ?? (mintPhase === MintPhase.CLOSED ? "Minting isn’t open yet" : remaining === 0 ? "All 1,500 are gone" : !canMint ? "You’ve reached the limit" : `Mint ${quantity} ${quantity === 1 ? "card" : "cards"}`)}
              </button>
              {mintError && <p role="alert" className="warned">{reason(mintError.message)}</p>}
              {showSuccess && mintTxHash && (
                <div role="status" className="good"><b>{quantity === 1 ? "Your card is" : `Your ${quantity} cards are`} minted.</b>{mintTxExplorerUrl && <Out href={mintTxExplorerUrl}>See the receipt</Out>}</div>
              )}
            </div>
          )}
        </section>
        <div className="stack">
          <section className="pane">
            <div className="split-h"><h2>The set so far</h2>{!mintPaused && <span className="tag">{PHASE[mintPhase]}</span>}</div>
            <p className="big-n">{totalMinted.toLocaleString("en-US")}</p>
            <p className="dim pb-3">minted of {maxSupply.toLocaleString("en-US")}, {remaining.toLocaleString("en-US")} left{mintPaused ? ", counted on the contract being replaced" : ""}</p>
            <Meter tone="gold" percent={(totalMinted / maxSupply) * 100} label={`${totalMinted} of ${maxSupply} minted`} />
          </section>
          <section className="pane">
            <h2>How it works</h2>
            <ol className="rows">
              <li><span>Mint<small>Pick up to 20 and confirm in your wallet.</small></span></li>
              <li><span>Wait for the set to sell out<small>The order is shuffled by a future block, so nobody can pick the rare ones.</small></span></li>
              <li><span>See what you got<small>The artwork on your card is revealed.</small></span></li>
            </ol>
          </section>
        </div>
      </div>
      <section className="pane">
        <h2>A few of the designs</h2>
        <div className="wall">
          {ART.filter((a) => a.shelf !== "world").slice(0, 4).map((a) => <figure key={a.src} className="card"><img className="aspect-square" src={a.src} alt={`${a.name}, ${a.say}`} loading="lazy" /><figcaption><b>{a.name}</b><small>{a.say}</small></figcaption></figure>)}
        </div>
      </section>
    </div>
  );
}
